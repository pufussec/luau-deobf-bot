import { run, toCode, toLog } from 'luau-envlogger'

import { rename, safe } from './cards.mjs'
import { deobf, pick } from './engines.mjs'


const names = {
  d: 'deobf', deobf: 'deobf',
  env: 'env', envlog: 'env',
  rt: 'rt', decomp: 'rt',
  help: 'help', cmds: 'help',
}


export function parse(text, prefix) {
  if (!text.startsWith(prefix)) return null

  const [, word, rest] = /^(\S*)\s*([\s\S]*)$/.exec(text.slice(prefix.length))
  const name = Object.hasOwn(names, word.toLowerCase()) ? names[word.toLowerCase()] : null

  return name && { name, rest }
}


async function trace(cfg, { code, opts, signal }) {
  return run(code, { luau: cfg.luau, fetch: cfg.fetch, place: opts.place, game: opts.game, signal })
}


export const commands = {
  async deobf(cfg, { name, code, opts, signal }) {
    const list = pick(cfg.engines, code, opts.engine)
    if (!list.length) throw new Error(opts.engine ? 'there is no engine with that name' : 'no engine knows this obfuscator, try env or rt')

    const res = await deobf(list, code, signal)

    return { title: 'deobfuscated', lines: [`**engine:** ${res.engine}`], name: rename(name, 'deobf.lua'), code: res.code }
  },


  async env(cfg, job) {
    const res = await trace(cfg, job)
    const lines = [`**events:** ${res.eventCount}`]

    if (res.services.length) lines.push(`**services:** ${safe(res.services.slice(0, 12).join(', '), 400)}`)
    if (res.urls.length) lines.push(`**urls:** ${res.urls.length}`)
    if (res.webhooks.length) lines.push(`**webhooks:** ${res.webhooks.length}, this script can send data to someone`)

    return { title: 'env log', lines, name: rename(job.name, 'envlog.txt'), code: toLog(res), stopped: res.error }
  },


  async rt(cfg, job) {
    const res = await trace(cfg, job)

    return {
      title: 'decompiled at runtime',
      lines: [`**calls:** ${res.decompiled.length}`],
      name: rename(job.name, 'runtime.lua'),
      code: toCode(res),
      stopped: res.error,
    }
  },
}
