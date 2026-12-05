import { EMOTE_ORIGINS } from './emotes.js';

const box = document.getElementById('emotes');
const status = document.getElementById('status');

async function load() {
  const { emotes } = await chrome.storage.local.get('emotes');
  const granted = await chrome.permissions.contains({ origins: EMOTE_ORIGINS });
  box.checked = emotes === true && granted;
}

box.addEventListener('change', async () => {
  status.textContent = '';
  if (!box.checked) {
    await chrome.storage.local.set({ emotes: false });
    status.textContent = 'Emotes turned off.';
    return;
  }
  // Must run directly from the click (user gesture) for Chrome to show the prompt.
  const granted = await chrome.permissions.request({ origins: EMOTE_ORIGINS });
  if (!granted) {
    box.checked = false;
    status.textContent = 'Permission not granted, so emotes stay off.';
    return;
  }
  await chrome.storage.local.set({ emotes: true });
  status.textContent = 'Emotes turned on. An open PopBox updates automatically.';
});

load();
