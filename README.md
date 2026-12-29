# RTL text for Paseo

A [Paseo](https://paseo.sh) plugin that shows Hebrew and Arabic right-to-left in the chat: agent
replies and your own messages, also when they are mixed with English.

![A Hebrew agent reply in Paseo, right-to-left, with lists, a table, a code block and a quote](assets/screenshot.png)

Without it, a paragraph in a right-to-left language is laid out from the left on desktop and web:
English words inside it split the sentence into pieces in the wrong order, and list markers and
punctuation stand on the wrong side.

Paseo has an open pull request for built-in support
([getpaseo/paseo#10898](https://github.com/getpaseo/paseo/pull/10898)). This plugin is a stopgap
until that ships.

## Install

```bash
paseo plugin add git:shairez/paseo-rtl-text
```

Requires Paseo 0.22.2 or later, with plugins enabled on the daemon (Settings → Plugins).

## What it does

- Every paragraph gets its own direction, in replies and in your messages. An English line above a
  Hebrew one stays on the left.
- A paragraph is right-to-left when at least 30% of its letters are Hebrew or Arabic, so it can
  start with an English word or with a label. Code, links and paths are not counted. The share is
  under half because Hebrew and Arabic leave out most vowels: a Hebrew sentence with a few English
  nouns often has more Latin letters than its own.
- Lists, quotes and tables take one direction as a whole, so their markers, bar and columns are on
  one side.
- Code blocks, inline code, links, paths and flags stay left-to-right and in one piece.
- Text without Hebrew or Arabic is left untouched.
- Copying, selecting and finding give exactly what was written. No direction characters are added
  to the text.

## How it works

On desktop and web, Paseo's own rows stay in place. A small stylesheet sets the direction of the
paragraphs, and the plugin marks the ones that the browser would get wrong, because a browser goes
by the first letter only.

Nothing watches the whole page. A text that appears reports it once, through the start of an empty CSS
animation. A [timeline transformer](https://paseo.sh/docs/reference/plugins) tells when
right-to-left text arrives or grows, and the plugin follows it only until it stops growing.

Marking your own message cuts Paseo's text nodes. From Paseo 0.22.5 a file or a command in a message can
become a pill after that, so the messages that were cut (and only those) are watched for a change of their
own: the cuts are then undone and the message is marked again before the browser paints.

The iOS and Android apps have no stylesheet. There, a reply that is mostly right-to-left is drawn
with Paseo's own `Markdown` component inside a right-to-left container.

## Limitations

- In the iOS and Android apps, only agent replies change. Your own messages do not. The apps have
  not been tested; a phone-sized browser window has.
- Reasoning, tool calls and question cards do not change.
- While a reply is being written, a new paragraph can stand on the wrong side for about 0.15 seconds.
- In a long chat that is all Hebrew, fast scrolling takes about 10% more work. In an English chat the
  difference is about 2%.
- The stylesheet depends on the HTML that Paseo renders, so a Paseo update can break alignment.

## Privacy and security

- Client code only. There is no server entry, so nothing runs in the daemon.
- No network requests, no storage, no settings, no runtime dependencies.
- It reads the text of the chat on your device to decide its direction. Nothing is sent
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
