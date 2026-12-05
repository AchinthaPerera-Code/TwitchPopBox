# Twitch PopBox

A Chrome extension that allows you to open a Twitch stream and its chat in a floating, always-on-top window using the `documentPictureInPicture` API. This is perfect for multitasking while keeping your favorite stream and chat visible!

---

## Features

- 📺 **Pop out any Twitch stream and chat** into a floating window.
- 🪟 **Resizable and always-on-top**: Move and resize the window as you like.
- 🔄 **Horizontal or vertical layout**: Chat beside the stream, or chat as a strip below it (great for tall, narrow windows while gaming). Switch with the **Chat below / Chat beside** button; your choice is remembered.
- ↔️ **Draggable divider**: Drag the purple bar to resize stream vs. chat (arrow keys work too, double-click resets). The size is remembered per layout.
- 🖱️ **Toggle chat visibility**: In small windows, switch between video and chat with a button.
- 😎 **Optional 7TV, BTTV & FFZ emotes in chat**: Turn on with the **Emotes** button in the PopBox window (off by default). Global and channel emotes from all three are shown, including zero-width (overlay) emotes. Hover an emote to see its name and source. No other extension needed.
- ⏸️ **No double streaming**: The stream in your Twitch tab is paused while PopBox is open and resumes when you close it, so the video isn't downloaded and decoded twice. (If you'd paused it yourself, it stays paused.)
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
   - **Emotes: On/Off** shows or hides 7TV, BTTV and FFZ emotes. The first time, a settings dialog opens: tick the box and allow access when Chrome asks.
   - Until you turn emotes on (or dismiss it), a tip in the corner of the window explains this, with a **Turn on emotes** button.
   - Drag the purple divider to give the stream or chat more space.
   - In a narrow side-by-side window, **Show Chat / Show Video** switches between the two.

---

## Permissions

- `activeTab`: Lets the extension touch the current tab **only when you click its icon**.
- `scripting`: Used to open the PiP window in that tab.

- `storage`: Remembers whether emotes are turned on.
- *Optional*, only if you turn emotes on: access to `gql.twitch.tv`, `7tv.io` and `api.betterttv.net`, used only to look up the channel and download its 7TV / BTTV / FFZ emote lists (FFZ is fetched through BTTV's cache). Chrome asks before granting it.

Nothing runs on Twitch until you click the icon.

---

## Troubleshooting

- **Other Twitch extensions do not work in the chat?**
  - Extensions generally don't run inside the PiP window. PopBox renders 7TV, BTTV and FFZ emotes itself; other features of those extensions (badges, name paints, emote tab-completion) are not available.
- **No third-party emotes?**
  - Emotes are off by default: click **Emotes: Off** in the PopBox window, or open the extension's **Options**. They appear a moment after turning on. If a channel has no 7TV/BTTV/FFZ emotes, only global ones are shown.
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
