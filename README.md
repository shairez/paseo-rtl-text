# RTL text for Paseo

A [Paseo](https://paseo.sh) plugin that shows Hebrew and Arabic agent replies right-to-left.

![A Hebrew agent reply in Paseo, right-to-left, with lists, a table, a code block and a quote](assets/screenshot.png)

Without it, replies written in a right-to-left language are aligned to the left on desktop and web,
with list markers and punctuation on the wrong side.

Paseo has an open pull request for built-in support
([getpaseo/paseo#10898](https://github.com/getpaseo/paseo/pull/10898)). This plugin is a stopgap
until that ships.

## Install

```bash
paseo plugin add git:shairez/paseo-rtl-text
```

Requires Paseo 0.22.2 or later, with plugins enabled on the daemon (Settings → Plugins).

## What it does

- Replies that are mostly Hebrew or Arabic are laid out right-to-left: headings, lists, quotes and
  tables included.
- Paragraphs, headings and quotes take their direction from their first letter, so an English
  paragraph inside a Hebrew reply stays left-to-right.
- English list items keep their marker on the same side as the rest of the list.
- Code blocks and inline code stay left-to-right.
- Replies that are mostly English are left untouched.

A reply counts as right-to-left when at least 30% of its letters are Hebrew or Arabic. Code and
URLs are not counted.

## How it works

The plugin registers a
[timeline transformer](https://paseo.sh/docs/reference/plugins) for assistant messages. A matching
message is drawn with Paseo's own `Markdown` component inside a right-to-left container, plus a
small stylesheet scoped to that container.

## Limitations

- Only agent replies change. Your own messages, reasoning, tool calls and question cards do not.
- Developed on the Linux desktop app. The iOS and Android apps and the browser have not been tested.
- Replaced replies are drawn by the plugin `Markdown` component, so file path links may not behave
  exactly as they do in Paseo's own rows.
- The stylesheet depends on the HTML that Paseo renders, so a Paseo update can break alignment.

## Privacy and security

- Client code only. There is no server entry, so nothing runs in the daemon.
- No network requests, no storage, no settings, no runtime dependencies.
- It reads the text of agent replies on your device to decide their direction. Nothing is sent
  anywhere.

Paseo plugins are trusted code with no sandbox, so read the source before installing. It is small.

## Development

```bash
git clone https://github.com/shairez/paseo-rtl-text.git
cd paseo-rtl-text
npm ci
npm test            # Node 23.6 or later
npm run typecheck
paseo plugin install "$PWD"
```

After editing, run `paseo plugin reload rtl-text`.

## License

[MIT](LICENSE)
