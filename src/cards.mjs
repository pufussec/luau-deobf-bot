import { ActionRowBuilder, AttachmentBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } from 'discord.js'


const colors = { ok: 0x57f287, warn: 0xfee75c, bad: 0xed4245, plain: 0x2b2d31 }

const quiet = { parse: [], repliedUser: true }


export function safe(text, max = 600) {
  return String(text).replace(/`/g, "'").slice(0, max)
}


export function rename(name, end) {
  const base = name.replace(/\.(luau|lua|txt)$/i, '').replace(/[^\w.-]+/g, '_').slice(0, 60)
  return `${base || 'script'}_${end}`
}


function preview(code) {
  const text = code.split('\n').filter((l) => l.trim() && !l.trim().startsWith('--')).join('\n')
  const cut = Array.from(text).slice(0, 300).join('').replace(/`(?=`)/g, '`\u200b')

  return cut ? `\`\`\`lua\n${cut}${cut.length < text.length ? '\n...' : ''}\n\`\`\`` : ''
}


export function wait(id, text) {
  const button = new ButtonBuilder().setCustomId(`stop:${id}`).setLabel('Cancel').setStyle(ButtonStyle.Secondary)

  return {
    embeds: [new EmbedBuilder().setColor(colors.plain).setDescription(text)],
    components: [new ActionRowBuilder().addComponents(button)],
    allowedMentions: quiet,
  }
}


export function fail(text) {
  return {
    embeds: [new EmbedBuilder().setColor(colors.bad).setDescription(`\`\`\`\n${safe(text)}\n\`\`\``)],
    components: [],
    allowedMentions: quiet,
  }
}


export function result({ title, lines, name, code, stopped }) {
  const text = [...lines, stopped && `**stopped:** \`${safe(stopped, 300)}\``, preview(code)].filter(Boolean).join('\n')

  const embed = new EmbedBuilder()
    .setColor(stopped ? colors.warn : colors.ok)
    .setTitle(title)
    .setDescription(text.slice(0, 4000))

  return {
    embeds: [embed],
    components: [],
    files: [new AttachmentBuilder(Buffer.from(code), { name })],
    allowedMentions: quiet,
  }
}


export function help(prefix, engines) {
  const p = prefix

  const text = [
    `\`${p}deobf\` turn an obfuscated script back into code`,
    `\`${p}env\` run it in a fake client and log what it does`,
    `\`${p}rt\` the same, written as Luau code`,
    '',
    'send a file, a link or a code block, or reply to a message that has one',
    `\`--place <id>\` and \`--game <id>\` choose the game for \`${p}env\` and \`${p}rt\``,
    `\`--engine <name>\` forces one of: ${engines.map((e) => e.name).join(', ') || 'none installed'}`,
  ]

  return { embeds: [new EmbedBuilder().setColor(colors.plain).setDescription(text.join('\n'))], allowedMentions: quiet }
}
