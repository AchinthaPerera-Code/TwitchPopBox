import { openPopBox } from './pip.js';
import { attachEmotes } from './chat-emotes.js';
import { fetchEmotes } from './emotes.js';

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

chrome.action.onClicked.addListener(async (tab) => {
  const channel = tab?.url && channelFromUrl(tab.url);
  if (!channel) {
    await flashError(tab.id, 'Open a Twitch channel page first (e.g. twitch.tv/shroud)');
    return;
  }

  // Start fetching 7TV/BTTV/FFZ emotes right away, but don't wait for them:
  // the PiP window must open while the click's user activation is still fresh.
  const emotesPromise = fetchEmotes(channel).catch((err) => {
    console.warn('[PopBox] emotes unavailable:', err.message);
    return null;
  });

  // Injected only when clicked (activeTab), so nothing runs on Twitch otherwise.
  const [{ result } = {}] = await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: openPopBox,
    args: [channel],
  });
  if (result && result !== 'ok') {
    await flashError(tab.id, `PopBox failed: ${result}`);
    return;
  }

  const emotes = await emotesPromise;
  if (emotes && Object.keys(emotes).length) {
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: attachEmotes,
      args: [emotes],
    }).catch((err) => console.warn('[PopBox] could not attach emotes:', err.message));
  }
});
