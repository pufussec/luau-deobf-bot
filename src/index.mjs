import { Client, Events, GatewayIntentBits, MessageFlags } from 'discord.js'

import { fail, help, result, wait } from './cards.mjs'
import { commands, parse } from './commands.mjs'
import { load } from './config.mjs'
import { flags, input } from './input.mjs'
import { Queue } from './queue.mjs'


const cfg = load('config.json')

const queue = new Queue(cfg)
const active = new Map()

const bot = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent],
})


async function handle(message, { name, rest }) {
  if (name === 'help') return message.reply(help(cfg.prefix, cfg.engines))

  const no = queue.refuse(message.author.id)
  if (no) return message.reply(fail(no))

  const { rest: text, ...opts } = flags(rest)

  const job = queue.add(message.author.id, async (signal) => {
    const src = await input(message, text, cfg.maxMb * 1048576)
    if (!src?.code.trim()) throw new Error('send a file, a link or a code block with the command')

    return commands[name](cfg, { ...src, opts, signal })
  })

  const answer = job.result.then(result, (err) => fail(err.message))


  active.set(message.id, { user: message.author.id, cancel: job.cancel })

  try {
    const status = await message.reply(wait(message.id, 'working on it'))
    await status.edit(await answer)
  } finally {
    active.delete(message.id)
  }
}


bot.on(Events.MessageCreate, async (message) => {
  if (message.author.bot || !message.inGuild()) return
  if (cfg.channels.length && !cfg.channels.includes(message.channelId)) return

  const cmd = parse(message.content, cfg.prefix)
  if (!cmd) return

  try {
    await handle(message, cmd)
  } catch (err) {
    console.error(err)
    message.reply(fail('something went wrong, the result may be too big for discord')).catch(() => {})
  }
})


bot.on(Events.InteractionCreate, async (it) => {
  if (!it.isButton() || !it.customId.startsWith('stop:')) return

  const job = active.get(it.customId.slice(5))

  try {
    if (!job || job.user !== it.user.id) {
      await it.reply({ content: job ? 'this one is not yours' : 'this one already ended', flags: MessageFlags.Ephemeral })
      return
    }

    job.cancel()
    await it.deferUpdate()
  } catch (err) {
    console.error(err)
  }
})


bot.once(Events.ClientReady, () => console.log(`online as ${bot.user.tag}`))

for (const sig of ['SIGINT', 'SIGTERM']) process.once(sig, () => bot.destroy().finally(() => process.exit(0)))

await bot.login(cfg.token)
