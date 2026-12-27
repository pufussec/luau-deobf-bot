import { get } from 'luau-envlogger'


const url = /^https?:\/\/[^\s"'<>)]+$/i


export function flags(text) {
  const out = {}

  const rest = text.replace(/(?:^|\s)--(engine|place|game)\s+(\S+)/g, (_, key, value) => {
    out[key] = value
    return ''
  })

  return { ...out, rest: rest.trim() }
}


export function block(text) {
  return /```(?:luau|lua)?\s*\n([\s\S]*?)```/i.exec(text)?.[1].trim() || null
}


function file(message) {
  const list = [...message.attachments.values()]
  return list.find((a) => /\.luau?$/i.test(a.name)) ?? list[0]
}


async function download(att, max) {
  if (att.size > max) throw new Error(`the file is too big, the limit is ${max / 1048576}mb`)

  const res = await get(att.url, { max })
  if (res.status !== 200) throw new Error('could not download the file')

  return { name: att.name, code: res.body }
}


export async function input(message, text, max) {
  const from = [message]
  if (message.reference?.messageId) from.push(await message.fetchReference().catch(() => null))

  for (const m of from.filter(Boolean)) {
    const att = file(m)
    if (att) return download(att, max)

    const code = block(m.content)
    if (code) return { name: 'script.lua', code }
  }


  if (url.test(text)) {
    const res = await get(text, { max })
    if (res.status !== 200) throw new Error(`the link answered with http ${res.status}`)

    return { name: 'script.lua', code: res.body }
  }

  return text ? { name: 'script.lua', code: text } : null
}
