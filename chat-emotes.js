// Runs inside the Twitch tab (injected via chrome.scripting.executeScript).
// Must be fully self-contained: it is serialized.
//
// setEmotes(map) turns emote rendering on in the open PopBox chat;
// setEmotes(null) turns it off and restores the original chat text.
//
// The PiP window and its chat iframe share the www.twitch.tv origin with this
// tab, so we can watch the chat DOM directly and swap emote codes for images.
export function setEmotes(emotes) {
  const state = (window.__ttvPopBox ??= {});
  const pip = documentPictureInPicture.window;
  const frame = pip?.document.querySelector('#chat iframe');
  const btn = pip?.document.getElementById('emotes-toggle');
  if (btn) {
    btn.textContent = emotes ? 'Emotes: On' : 'Emotes: Off';
    btn.setAttribute('aria-pressed', String(Boolean(emotes)));
  }
  // Tip about the optional emotes: shown while they're off, until the user
  // dismisses it. Turning emotes on also retires it for good.
  const tip = pip?.document.getElementById('tip');
  if (tip) {
    const KEY = 'ttv-popbox';
    let prefs = {};
    try { prefs = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
    if (emotes && !prefs.tipDismissed) {
      try { localStorage.setItem(KEY, JSON.stringify({ ...prefs, tipDismissed: true })); } catch {}
    }
    tip.hidden = Boolean(emotes) || Boolean(prefs.tipDismissed);
  }
  if (!frame) return 'no PopBox chat';

  state.emoteMap = emotes ? new Map(Object.entries(emotes)) : null;

  const TEXT = '[data-a-target="chat-message-text"], .text-fragment';
  const DONE = 'ttvpbDone';
  const HEIGHT = 28;

  const teardown = (doc) => {
    state.emoteObserver?.disconnect();
    state.emoteObserver = null;
    if (!doc?.documentElement?.dataset.ttvpb) return;
    for (const el of doc.querySelectorAll('.ttvpb-line')) el.remove();
    for (const el of doc.querySelectorAll('[data-ttvpb-done]')) {
      el.style.display = '';
      delete el.dataset[DONE];
    }
    doc.getElementById('ttvpb-style')?.remove();
    delete doc.documentElement.dataset.ttvpb;
  };

  const makeImg = (doc, code, e) => {
    const img = doc.createElement('img');
    img.className = 'ttvpb-emote';
    img.src = e.u;
    img.srcset = `${e.u} 1x, ${e.u2} 2x`;
    img.alt = code;
    img.title = `${code} (${e.p})`;
    img.decoding = 'async';
    if (e.r) img.style.width = `${Math.round(HEIGHT * e.r)}px`; // avoids reflow when it loads
    return img;
  };

  const render = (el, map) => {
    el.dataset[DONE] = '1';
    const parts = el.textContent.split(/(\s+)/);
    if (!parts.some((w) => map.has(w))) return;

    const doc = el.ownerDocument;
    const out = doc.createElement('span');
    out.className = 'ttvpb-line';
    let lastEmote = null; // previous emote node, for stacking zero-width emotes
    let buf = '';
    const flush = () => { if (buf) { out.append(buf); buf = ''; } };

    for (const w of parts) {
      const e = map.get(w);
      if (!e) {
        buf += w;
        if (w.trim()) lastEmote = null;
        continue;
      }
      if (e.z && lastEmote) {
        let stack = lastEmote;
        if (!stack.classList.contains('ttvpb-stack')) {
          stack = doc.createElement('span');
          stack.className = 'ttvpb-stack';
          lastEmote.replaceWith(stack);
          stack.append(lastEmote);
        }
        stack.append(makeImg(doc, w, e));
        lastEmote = stack;
        buf = buf.replace(/\s+$/, ''); // the space before a zero-width emote is not rendered
        continue;
      }
      flush();
      lastEmote = makeImg(doc, w, e);
      out.append(lastEmote);
    }
    flush();

    // Leave Twitch's own (React-managed) node in place, just hidden, so React
    // can still update or remove it safely.
    el.style.display = 'none';
    el.after(out);
  };

  const scan = (root, map) => {
    if (root.nodeType !== 1) return;
    if (root.matches(TEXT) && !root.dataset[DONE]) render(root, map);
    for (const el of root.querySelectorAll(TEXT)) if (!el.dataset[DONE]) render(el, map);
  };

  const hook = () => {
    const map = state.emoteMap;
    const doc = frame.contentDocument;
    if (!map?.size || !doc?.body || !doc.location.href.startsWith('https://')) return;
    if (doc.documentElement.dataset.ttvpb) return;
    doc.documentElement.dataset.ttvpb = '1';

    const style = doc.createElement('style');
    style.id = 'ttvpb-style';
    style.textContent = `
      .ttvpb-emote { height: ${HEIGHT}px; vertical-align: middle; margin: -5px 0; }
      .ttvpb-stack { position: relative; display: inline-grid; vertical-align: middle; margin: -5px 0; }
      .ttvpb-stack > .ttvpb-emote { grid-area: 1 / 1; margin: 0; justify-self: center; align-self: center; }
    `;
    doc.head.append(style);

    scan(doc.body, map);
    state.emoteObserver = new MutationObserver((records) => {
      for (const r of records) for (const n of r.addedNodes) scan(n, map);
    });
    state.emoteObserver.observe(doc.body, { childList: true, subtree: true });
  };

  // Always start from a clean slate (also handles switching off, or a new map).
  teardown(frame.contentDocument);

  if (!frame.dataset.ttvpbHooked) {
    frame.dataset.ttvpbHooked = '1';
    // Re-hooks if the chat reloads; reads the current map from shared state.
    frame.addEventListener('load', () => {
      state.emoteObserver?.disconnect();
      state.emoteObserver = null;
      state.rehook?.();
    });
  }
  state.rehook = hook;

  if (!state.emoteMap) return 'off';
  hook();
  return 'ok';
}
