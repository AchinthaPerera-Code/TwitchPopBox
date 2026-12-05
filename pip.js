// Runs inside the Twitch tab (injected via chrome.scripting.executeScript).
// Must be fully self-contained: it is serialized and cannot use outer scope.
export async function openPopBox(channel, emotesOn = false) {
  if (!('documentPictureInPicture' in window)) return 'Document Picture-in-Picture is not supported';

  // Preferences live in twitch.tv's localStorage under a namespaced key.
  const KEY = 'ttv-popbox';
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
  const save = (patch) => { try { localStorage.setItem(KEY, JSON.stringify({ ...load(), ...patch })); } catch {} };

  const prefs = load();
  let layout = prefs.layout === 'v' ? 'v' : 'h'; // h = side-by-side, v = chat below stream
  const split = { h: prefs.splitH ?? 70, v: prefs.splitV ?? 68 }; // stream share, in %

  // State shared across clicks (this script's world persists in the tab).
  const state = (window.__ttvPopBox ??= { current: null, pausedByUs: false });

  // Re-clicking replaces any open PopBox instead of stacking windows.
  // Detach first so the old window's close handler doesn't resume the tab.
  state.current = null;
  documentPictureInPicture.window?.close();

  let pip;
  try {
    pip = await documentPictureInPicture.requestWindow(
      layout === 'v' ? { width: 480, height: 720 } : { width: 900, height: 540 },
    );
  } catch (err) {
    return err.message;
  }
  state.current = pip;

  // Pause the tab's own player while PopBox is open, so the stream isn't
  // downloaded and decoded twice. Uses Twitch's play/pause button so its
  // player stays in sync (and rejoins the live edge on resume).
  const tabVideo = () => document.querySelector('video');
  const setTabPlaying = (play) => {
    const v = tabVideo();
    if (!v || v.paused !== play) return; // already in the wanted state
    const btn = document.querySelector('[data-a-target="player-play-pause-button"]');
    if (btn) btn.click();
    else if (play) v.play().catch(() => {});
    else v.pause();
  };
  const tabPath = location.pathname;
  if (tabVideo() && !tabVideo().paused) {
    setTabPlaying(false);
    state.pausedByUs = true;
  }
  pip.addEventListener('pagehide', () => {
    if (state.current !== pip) return; // replaced by a newer PopBox
    state.current = null;
    // Only resume what we paused, and only if the tab is still on that channel.
    if (state.pausedByUs && location.pathname === tabPath) setTabPlaying(true);
    state.pausedByUs = false;
    chrome.runtime.sendMessage({ type: 'popbox:closed' }).catch(() => {});
  });

  const doc = pip.document;
  const ch = encodeURIComponent(channel);
  doc.title = `${channel} · PopBox`;

  // Layout is CSS grid driven by a data attribute + one custom property.
  // Window resizes run no JS; only dragging the divider does.
  const style = doc.createElement('style');
  style.textContent = `
    :root { color-scheme: dark; }
    html, body { margin: 0; height: 100%; background: #000; overflow: hidden; }
    #app { display: grid; height: 100dvh; --split: 70%; }
    #app[data-layout=h] { grid-template-columns: var(--split) 6px minmax(0, 1fr); }
    #app[data-layout=v] { grid-template-rows: var(--split) 6px minmax(0, 1fr); }
    .pane { position: relative; min-width: 0; min-height: 0; contain: strict; }
    iframe { border: 0; width: 100%; height: 100%; display: block; }
    #app.dragging iframe { pointer-events: none; } /* keep pointer events while dragging */

    #divider { background: #9147ff; touch-action: none; outline: none; }
    #divider:hover, #divider:focus-visible, #app.dragging #divider { background: #bf94ff; }
    #app[data-layout=h] #divider { cursor: col-resize; }
    #app[data-layout=v] #divider { cursor: row-resize; }

    #bar {
      position: fixed; top: 8px; right: 8px; z-index: 1;
      display: flex; gap: 6px;
      opacity: 0; transition: opacity .15s;
    }
    body:hover #bar, #bar:focus-within { opacity: 1; }
    #bar button {
      font: 600 13px/1 system-ui, sans-serif;
      color: #fff; background: #9147ff;
      border: 0; border-radius: 4px; padding: 6px 10px;
      cursor: pointer; opacity: .9;
    }
    #bar button:hover { opacity: 1; }
    #pane-toggle { display: none; }

    /* Side-by-side in a narrow window: show one pane at a time. */
    @media (max-width: 519px) {
      #app[data-layout=h] { grid-template-columns: 1fr; }
      #app[data-layout=h] #divider { display: none; }
      #app[data-layout=h] ~ #bar #pane-toggle { display: block; }
      #app[data-layout=h]:not(.show-chat) #chat,
      #app[data-layout=h].show-chat #video { display: none; }
    }
  `;
  doc.head.append(style);

  doc.body.innerHTML = `
    <div id="app">
      <div class="pane" id="video">
        <iframe
          src="https://player.twitch.tv/?channel=${ch}&parent=www.twitch.tv&muted=true&player=popout&quality=auto"
          allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>
      </div>
      <div id="divider" role="separator" tabindex="0" aria-label="Resize stream and chat"
           title="Drag to resize · double-click to reset"></div>
      <div class="pane" id="chat">
        <iframe src="https://www.twitch.tv/popout/${ch}/chat?popout="></iframe>
      </div>
    </div>
    <div id="bar">
      <button id="pane-toggle" type="button">Show Chat</button>
      <button id="emotes-toggle" type="button" aria-pressed="${emotesOn}"
              title="7TV, BTTV and FFZ emotes in chat">Emotes: ${emotesOn ? 'On' : 'Off'}</button>
      <button id="layout-toggle" type="button"></button>
    </div>`;

  const $ = (id) => doc.getElementById(id);
  const app = $('app');
  const divider = $('divider');
  const layoutBtn = $('layout-toggle');
  const paneBtn = $('pane-toggle');

  const clamp = (n) => Math.min(88, Math.max(15, n));
  const applySplit = () => {
    app.style.setProperty('--split', `${split[layout]}%`);
    divider.setAttribute('aria-valuenow', Math.round(split[layout]));
  };
  const applyLayout = () => {
    app.dataset.layout = layout;
    divider.setAttribute('aria-orientation', layout === 'h' ? 'vertical' : 'horizontal');
    layoutBtn.textContent = layout === 'h' ? '⬍ Chat below' : '⬌ Chat beside';
    layoutBtn.title = layout === 'h' ? 'Switch to vertical layout' : 'Switch to horizontal layout';
    applySplit();
  };
  applyLayout();

  layoutBtn.addEventListener('click', () => {
    layout = layout === 'h' ? 'v' : 'h';
    applyLayout();
    save({ layout });
  });

  // The extension handles this (it may need to ask for permission first).
  $('emotes-toggle').addEventListener('click', () => {
    chrome.runtime.sendMessage({ type: 'popbox:toggle-emotes' }).catch(() => {});
  });

  paneBtn.addEventListener('click', () => {
    paneBtn.textContent = app.classList.toggle('show-chat') ? 'Show Video' : 'Show Chat';
  });

  // Draggable divider. Updates are batched to one per frame for smoothness.
  const setSplit = (n) => { split[layout] = clamp(n); applySplit(); };
  const persistSplit = () => save(layout === 'h' ? { splitH: split.h } : { splitV: split.v });
  let frame = 0;
  divider.addEventListener('pointerdown', (e) => {
    divider.setPointerCapture(e.pointerId);
    app.classList.add('dragging');
  });
  divider.addEventListener('pointermove', (e) => {
    if (!divider.hasPointerCapture(e.pointerId) || frame) return;
    frame = pip.requestAnimationFrame(() => {
      frame = 0;
      const r = app.getBoundingClientRect();
      setSplit(layout === 'h'
        ? ((e.clientX - r.left) / r.width) * 100
        : ((e.clientY - r.top) / r.height) * 100);
    });
  });
  const endDrag = () => {
    if (!app.classList.contains('dragging')) return;
    app.classList.remove('dragging');
    persistSplit();
  };
  divider.addEventListener('pointerup', endDrag);
  divider.addEventListener('lostpointercapture', endDrag);
  divider.addEventListener('dblclick', () => {
    setSplit(layout === 'h' ? 70 : 68);
    persistSplit();
  });
  divider.addEventListener('keydown', (e) => {
    const step = { ArrowLeft: -2, ArrowUp: -2, ArrowRight: 2, ArrowDown: 2 }[e.key];
    if (!step) return;
    e.preventDefault();
    setSplit(split[layout] + step);
    persistSplit();
  });

  return 'ok';
}
