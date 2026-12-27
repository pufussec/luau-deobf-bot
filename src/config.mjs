import { readFileSync } from 'node:fs'


const base = {
  token: '',
  channels: [],
  prefix: '.',
  luau: 'luau',
  fetch: false,
  jobs: 2,
  queue: 6,
  cooldown: 5,
  maxMb: 5,
  engines: [],
}


export function check(raw) {
  const cfg = { ...base, ...raw }

  if (!cfg.token) throw new Error('config.json has no token')

  for (const e of cfg.engines) {
    if (!e.name || !Array.isArray(e.run) || !e.run.includes('{in}') || !e.run.includes('{out}')) {
      throw new Error(`engine ${e.name ?? '?'} needs a name and a run list with {in} and {out}`)
    }
  }

  return cfg
}


export function load(file) {
  try {
    return check(JSON.parse(readFileSync(file, 'utf8')))
  } catch (err) {
    if (err.code === 'ENOENT') throw new Error('copy config.example.json to config.json and put your token in it')
    throw err
  }
}
