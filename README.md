# luau-deobf-bot

A Discord bot for obfuscated Roblox scripts. Send it a file, a link or a code block and it answers with something you can read.

| command | what you get |
| --- | --- |
| `.deobf` | the script turned back into code, by the engine that knows its obfuscator |
| `.env` | a log of what the script does when it runs: services, urls, webhooks, hidden scripts |
| `.rt` | the same run, written as Luau code |
| `.help` | the list of commands |

You can also reply to a message that has a file. `.env` and `.rt` take `--place <id>` and `--game <id>`, for scripts that only run in one game.

Those two work right away and use [luau-envlogger](https://github.com/pufussec/luau-envlogger). For `.deobf` you add engines.

## Set up

1. Create an application in the [Discord developer portal](https://discord.com/developers/applications), add a bot and turn on **Message Content Intent**.
2. Invite it with permission to view the channel, read message history, send messages, embed links and attach files.
3. Copy `config.example.json` to `config.json` and fill in `token`. Put channel ids in `channels`, or leave it empty for all of them.
4. Start it:

```
docker compose up -d --build
```

Without Docker you need Node 20.3 and [luau](https://github.com/luau-lang/luau/releases) in the PATH. Then `npm install` and `npm start`.

## Engines

An engine is any program that reads one file and writes another. The bot does not ship with any. These are made by other people, all open source, and the example config has the first two:

| engine | for | put it in |
| --- | --- | --- |
| [Prometheus-Deobfuscator](https://github.com/prostone4/Prometheus-Deobfuscator) | Prometheus, WeAreDevs | `engines/prometheus` |
| [Deobfuscator-Luraph-V15](https://github.com/caomod2077/Deobfuscator-Luraph-V15) | Luraph 14 and 15 | `engines/luraph` |
| [Luraph-14.x-15.2-deobfuscator](https://github.com/LordLarpcorrupt/Luraph-14.x-15.2-deobfuscator) | Luraph up to 15.2, luaobfuscator.com | |
| [Moonveil-1.4.5-Deobfuscator](https://github.com/prostone4/Moonveil-1.4.5-Deobfuscator) | MoonVeil 1.4 | |

Read what you download before you run it. Some need a build step or their own copy of Luau, so follow their README.

To add one, describe it in `config.json`:

```json
{
  "name": "moonveil",
  "match": ["moonveil obfuscator"],
  "run": ["engines/moonveil/MoonVeil", "{in}", "-o", "{out}"],
  "seconds": 60
}
```

`match` is a list of patterns looked for at the start of the script. When more than one engine matches, they are tried in order.

## Keep it safe

You are going to run files from strangers.

- Use the Docker setup. It has a read only disk, no privileges, and limits on memory and processes.
- Do not run it on the machine where you keep other things that matter.
- `fetch` is off. If you turn it on, scripts can make the bot download from any public address, and that server sees the IP of your bot. The links people send with a command are downloaded either way. Private addresses are always refused.
- The token is in a file the bot can read, so a hole in an engine could reach it. Only add engines you trust.

## Honest limits

Deobfuscating is not magic. Engines break when an obfuscator is updated, names and comments never come back, and some scripts notice the fake client and do nothing. An empty log does not mean a script is safe.

Use it on scripts you were sent and want to check, or on your own. Not to republish the work of others.

Made by [Pufus](https://pufus.win), where we protect scripts for a living.

MIT
