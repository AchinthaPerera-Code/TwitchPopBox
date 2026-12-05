# Twitch PopBox

A Chrome extension that allows you to open a Twitch stream and its chat in a floating, always-on-top window using the `documentPictureInPicture` API. This is perfect for multitasking while keeping your favorite stream and chat visible!

---

## Features

- 📺 **Pop out any Twitch stream and chat** into a floating window.
- 🪟 **Resizable and always-on-top**: Move and resize the window as you like.
- 🔄 **Horizontal or vertical layout**: Chat beside the stream, or chat as a strip below it (great for tall, narrow windows while gaming). Switch with the **Chat below / Chat beside** button; your choice is remembered.
- ↔️ **Draggable divider**: Drag the purple bar to resize stream vs. chat (arrow keys work too, double-click resets). The size is remembered per layout.
- 🖱️ **Toggle chat visibility**: In small windows, switch between video and chat with a button.
- 🪶 **Lightweight**: No background content scripts. Code is injected only when you click the icon, and the layout is pure CSS (no JS runs while resizing).
- 🔁 **Click again to refresh**: Re-clicking replaces the open PopBox instead of stacking windows.

---

## Installation

1. **Clone or download** this repository to your computer.
2. Open Chrome and go to `chrome://extensions`.
3. Enable **Developer mode** (top right).
4. Click **Load unpacked** and select the extension folder (`TwitchPopBox`).
5. The extension icon will appear in your Chrome toolbar.

---

## Usage

1. **Go to any Twitch stream** (e.g., `https://www.twitch.tv/shroud`).
2. Click the extension icon in your Chrome toolbar.
3. A floating window will appear with the stream and chat.
4. Hover the window to reveal the controls (top right):
   - **Chat below / Chat beside** switches between vertical and horizontal layouts.
   - Drag the purple divider to give the stream or chat more space.
   - In a narrow side-by-side window, **Show Chat / Show Video** switches between the two.

---

## Permissions

- `activeTab`: Lets the extension touch the current tab **only when you click its icon**.
- `scripting`: Used to open the PiP window in that tab.

Nothing runs on Twitch until you click the icon, and the extension has no standing access to any site.

---

## Troubleshooting

- **Other Twitch extensions do not work in the chat?**
  - Extensions only run in top-level pages, not in iframes inside PiP windows. This is a browser security limitation.
- **Chat or video not visible in small windows?**
  - Use the toggle button to switch between them.
- **Icon shows a red `!`?**
  - You are not on a channel page (e.g. `twitch.tv/shroud`). Hover the icon to see the reason.
- **Extension not working?**
  - Requires Chrome 116 or newer (Document Picture-in-Picture API).

---

## Contributing

Pull requests and suggestions are welcome! Please open an issue or PR for bug fixes, improvements, or new features.

---

## License

MIT License. See [LICENSE](LICENSE) for details. 
