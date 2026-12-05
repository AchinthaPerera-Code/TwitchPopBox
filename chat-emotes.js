// Runs inside the Twitch tab (injected via chrome.scripting.executeScript) after
// the PopBox is open. Must be fully self-contained: it is serialized.
//
// The PiP window and its chat iframe share the www.twitch.tv origin with this
// tab, so we can watch the chat DOM directly and swap emote codes for images.
export function attachEmotes(emotes) {
  const pip = documentPictureInPicture.window;
  const frame = pip?.document.querySelector('#chat iframe');
  if (!frame) return 'no PopBox chat';

  const map = new Map(Object.entries(emotes));
  if (!map.size) return 'no emotes';

  const TEXT = '[data-a-target="chat-message-text"], .text-fragment';
  const DONE = 'ttvpbDone';
  const HEIGHT = 28;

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

  const render = (el) => {
    el.dataset[DONE] = '1';
    const text = el.textContent;
    const parts = text.split(/(\s+)/);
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

  const scan = (root) => {
    if (root.nodeType !== 1) return;
    if (root.matches(TEXT) && !root.dataset[DONE]) render(root);
    for (const el of root.querySelectorAll(TEXT)) if (!el.dataset[DONE]) render(el);
  };

  const hook = () => {
    const doc = frame.contentDocument;
    if (!doc?.body || !doc.location.href.startsWith('https://')) return;
    if (doc.documentElement.dataset.ttvpb) return;
    doc.documentElement.dataset.ttvpb = '1';

    const style = doc.createElement('style');
    style.textContent = `
      .ttvpb-emote { height: ${HEIGHT}px; vertical-align: middle; margin: -5px 0; }
      .ttvpb-stack { position: relative; display: inline-grid; vertical-align: middle; margin: -5px 0; }
      .ttvpb-stack > .ttvpb-emote { grid-area: 1 / 1; margin: 0; justify-self: center; align-self: center; }
    `;
    doc.head.append(style);

    scan(doc.body);
    new MutationObserver((records) => {
      for (const r of records) for (const n of r.addedNodes) scan(n);
    }).observe(doc.body, { childList: true, subtree: true });
  };

  frame.addEventListener('load', hook); // also re-hooks if chat reloads
  hook();
  return 'ok';
}
