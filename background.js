import { openPopBox } from './pip.js';
import { setEmotes } from './chat-emotes.js';
import { fetchEmotes, EMOTE_ORIGINS } from './emotes.js';

// Twitch paths that look like /<name> but are not channels.
const RESERVED = new Set([
  'directory', 'downloads', 'drops', 'friends', 'inventory', 'jobs', 'login',
  'moderator', 'p', 'popout', 'prime', 'search', 'settings', 'signup', 'store',
  'subscriptions', 'turbo', 'videos', 'wallet',
]);

function channelFromUrl(url) {
  try {
    const { hostname, pathname } = new URL(url);
    if (hostname !== 'www.twitch.tv') return null;
    const match = pathname.match(/^\/([a-zA-Z0-9_]{1,25})\/?$/);
    if (!match || RESERVED.has(match[1].toLowerCase())) return null;
    return match[1];
  } catch {
    return null;
  }
}

async function flashError(tabId, title) {
  await chrome.action.setBadgeBackgroundColor({ tabId, color: '#e91916' });
  await chrome.action.setBadgeText({ tabId, text: '!' });
  await chrome.action.setTitle({ tabId, title });
  setTimeout(() => {
    chrome.action.setBadgeText({ tabId, text: '' }).catch(() => {});
    chrome.action.setTitle({ tabId, title: '' }).catch(() => {});
  }, 3000);
}

// --- Emote setting -----------------------------------------------------------
// Emotes are off by default. Turning them on needs the optional host
// permissions, which Chrome only lets us request from an extension page.

const hasEmotePermission = () => chrome.permissions.contains({ origins: EMOTE_ORIGINS });

async function emotesEnabled() {
  const { emotes } = await chrome.storage.local.get('emotes');
  return emotes === true && (await hasEmotePermission());
}

// The open PopBox (one at a time), kept in session storage so it survives
// the service worker going idle.
const getOpen = async () => (await chrome.storage.session.get('popbox')).popbox ?? null;
const setOpen = (popbox) => chrome.storage.session.set({ popbox });

async function applyEmotes(tabId, channel) {
  let emotes = null;
  if (await emotesEnabled()) {
    emotes = await fetchEmotes(channel).catch((err) => {
      console.warn('[PopBox] emotes unavailable:', err.message);
      return {};
    });
  }
  await chrome.scripting.executeScript({
    target: { tabId },
    func: setEmotes,
    args: [emotes],
  }).catch((err) => console.warn('[PopBox] could not update emotes:', err.message));
}

async function refreshOpenPopBox() {
  const open = await getOpen();
  if (open) await applyEmotes(open.tabId, open.channel);
}

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && 'emotes' in changes) refreshOpenPopBox();
});
chrome.permissions.onRemoved.addListener(refreshOpenPopBox);

chrome.runtime.onMessage.addListener((msg, sender) => {
  if (msg?.type === 'popbox:closed') {
    getOpen().then((open) => { if (open?.tabId === sender.tab?.id) setOpen(null); });
  } else if (msg?.type === 'popbox:toggle-emotes') {
    (async () => {
      if (await emotesEnabled()) await chrome.storage.local.set({ emotes: false });
      else if (await hasEmotePermission()) await chrome.storage.local.set({ emotes: true });
      else await chrome.runtime.openOptionsPage(); // asks for permission there
    })();
  }
});

// --- Toolbar click -----------------------------------------------------------

chrome.action.onClicked.addListener(async (tab) => {
  const channel = tab?.url && channelFromUrl(tab.url);
  if (!channel) {
    await flashError(tab.id, 'Open a Twitch channel page first (e.g. twitch.tv/shroud)');
    return;
  }

  // IMPORTANT: executeScript must be called before any `await` in this
  // handler. Chrome only passes the click's user activation on to the
  // injected script while the handler is still running synchronously, and
  // documentPictureInPicture.requestWindow() refuses to open without it.
  // Injected only when clicked (activeTab), so nothing runs on Twitch otherwise.
  const opening = chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: openPopBox,
    args: [channel],
  });

  // Meanwhile, check the emote setting and start fetching if it's on.
  const emotesPromise = emotesEnabled().then((on) => (on ? fetchEmotes(channel) : null));
  emotesPromise.catch(() => {}); // handled in applyEmotes

  const [{ result } = {}] = await opening;
  if (result && result !== 'ok') {
    await flashError(tab.id, `PopBox failed: ${result}`);
    return;
  }

  await setOpen({ tabId: tab.id, channel });
  // Sets the Emotes button label, and shows emotes if they're on.
  const emotes = await emotesPromise.catch(() => ({}));
  await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: setEmotes,
    args: [emotes],
  }).catch((err) => console.warn('[PopBox] could not update emotes:', err.message));
});
