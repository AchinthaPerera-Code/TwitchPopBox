// Runs inside the Twitch tab (injected via chrome.scripting.executeScript).
// Must be fully self-contained: it is serialized and cannot use outer scope.
export async function openPopBox(channel) {
  if (!('documentPictureInPicture' in window)) return 'Document Picture-in-Picture is not supported';

  // Re-clicking replaces any open PopBox instead of stacking windows.
  documentPictureInPicture.window?.close();

  let pip;
  try {
    pip = await documentPictureInPicture.requestWindow({ width: 900, height: 540 });
  } catch (err) {
    return err.message;
  }

  const doc = pip.document;
  const ch = encodeURIComponent(channel);
  const parent = 'www.twitch.tv';
  doc.title = `${channel} · PopBox`;

  // Layout is pure CSS: side-by-side when wide, single pane + toggle when narrow.
  // No resize listeners, so resizing the window never runs any JS.
  const style = doc.createElement('style');
  style.textContent = `
    :root { color-scheme: dark; }
    html, body { margin: 0; height: 100%; background: #000; overflow: hidden; }
    #app {
      display: grid;
      grid-template-columns: minmax(0, 2fr) minmax(200px, 1fr);
      height: 100dvh;
    }
    .pane { position: relative; min-width: 0; contain: strict; }
    #chat { border-left: 2px solid #9147ff; }
    iframe { border: 0; width: 100%; height: 100%; display: block; }
    #toggle {
      display: none;
      position: fixed; top: 8px; right: 8px; z-index: 1;
      font: 600 13px/1 system-ui, sans-serif;
      color: #fff; background: #9147ff;
      border: 0; border-radius: 4px; padding: 6px 10px;
      cursor: pointer; opacity: .85; transition: opacity .15s;
    }
    #toggle:hover { opacity: 1; }
    @media (max-width: 519px) {
      #app { grid-template-columns: 1fr; }
      #toggle { display: block; }
      #chat { border-left: 0; }
      #app:not(.show-chat) #chat,
      #app.show-chat #video { display: none; }
    }
  `;
  doc.head.append(style);

  doc.body.innerHTML = `
    <div id="app">
      <button id="toggle" type="button">Show Chat</button>
      <div class="pane" id="video">
        <iframe
          src="https://player.twitch.tv/?channel=${ch}&parent=${parent}&muted=true&player=popout&quality=auto"
          allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>
      </div>
      <div class="pane" id="chat">
        <iframe src="https://www.twitch.tv/popout/${ch}/chat?popout="></iframe>
      </div>
    </div>`;

  const app = doc.getElementById('app');
  const toggle = doc.getElementById('toggle');
  toggle.addEventListener('click', () => {
    toggle.textContent = app.classList.toggle('show-chat') ? 'Show Video' : 'Show Chat';
  });

  return 'ok';
}
