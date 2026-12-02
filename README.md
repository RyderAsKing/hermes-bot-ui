# Hermes Bot UI

A desktop plugin that turns Hermes Bot Mode into a messenger: one long-running chat per bot, with nothing else in the way.

![Chatting with a bot](docs/chat.png)

- **Sidebar:** only your bots. The main bot sits on top with a large avatar, and the rest are listed below with their latest message. A bot that is working shows moving dots in place of its avatar, even when another chat is open, and a finished reply you have not read gets a dot.
- **Chat:** your messages show in a deeper shade of the bot's colour on the right, and its replies show in grey bubbles on the left. Long messages fold after seven lines with **Show more**.
- **No working-out:** tool calls, reasoning and changed-file cards are hidden. While the bot works, a status row shows its avatar, dots while it thinks, and what it is doing in plain words.
- **Questions:** when the bot asks you something, the options show as one card with lettered choices.
- **Composer:** a single pill that moves its buttons to a row underneath once you write more than one line.
- **Bot panel:** click the bot's name at the top of the chat to open a panel with its computer, its reasoning level (Low, Medium, High or Max) and its routines (scheduled jobs).
- **Phone:** on a narrow screen, such as the Webapp on a phone, it works like a messaging app. The bot list is the home screen, a chat slides in over it, and the bot panel slides in over the chat. The back button or the system back gesture returns one screen. The reasoning level is not available there, because Hermes hides it on narrow screens.
- **No status bar:** Hermes's bottom bar (sign-in, folder, cache, versions) is hidden while a bot chat is open.
- **One look everywhere:** menus, dialogs, inputs, switches and settings get soft corners and the same dark monochrome palette, replacing the theme's accent colour.

![The bot panel](docs/panel.png)

It restyles the built-in Bots pane, so opening, searching and creating bots work as usual. It runs in both Hermes Desktop and the Webapp.

## Install

In Hermes, open **Capabilities ▸ Plugins ▸ Install from Git** and paste:

```
https://github.com/RyderAsKing/hermes-bot-ui
```

Or copy `desktop/plugin.js` to `~/.hermes/desktop-plugins/hermes-bot-ui/plugin.js`.

Desktop loads plugins from its own computer and the Webapp loads them from the server, so install it wherever you open Hermes.

### Automatic updates

Install it with the `hermes` command instead, and it tracks this repository:

```
hermes plugins install https://github.com/RyderAsKing/hermes-bot-ui --enable
hermes plugins auto-update on
```

The gateway checks for new commits once a day. Run `hermes plugins update hermes-bot-ui` to update right away, then reload Hermes. Remove any copy you installed another way first, because Hermes won't replace a plugin folder it didn't create.

A plugin installed this way starts switched off, so turn on **Bot UI** in **Capabilities ▸ Plugins** once in each browser and in Desktop.

The plugin restyles Hermes's own markup rather than using SDK slots. That keeps it out of the plugin catalog, and a Hermes update can occasionally break part of the look.

## Settings

**Settings ▸ Plugins ▸ Bot UI** sets the name in the sidebar footer and which bot sits at the top. By default that is the main bot of a connected gateway, or this device's main bot if there is none.

If you use bots from this device and from a gateway, they show as one list. When two bots share a name, each gets a small label saying where it runs.

To turn it off, use the switch in **Capabilities ▸ Plugins**.

## Bots that talk like chat

The plugin only changes how Hermes looks. If you also want shorter, chat-style replies, add a few lines to each bot's `SOUL.md`:

```markdown
## How you talk
This is a chat app, so text like a person in a DM, not like a report.
- Usually one to three short sentences.
- No headings, tables or summaries of what changed.
- Don't narrate your tools or steps. Say the outcome.
```

## License

MIT
