import { spawn } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, isAbsolute, join, resolve } from 'node:path'


const win = process.platform === 'win32'


export function pick(engines, code, name) {
  if (name) return engines.filter((e) => e.name === name)

  const head = code.slice(0, 4096)
  return engines.filter((e) => (e.match ?? []).some((m) => new RegExp(m, 'i').test(head)))
}


function kill(child) {
  if (win) return spawn('taskkill', ['/T', '/F', '/PID', String(child.pid)], { stdio: 'ignore' })

  try {
    process.kill(-child.pid, 'SIGKILL')
  } catch {
    child.kill('SIGKILL')
  }
}


function start(cmd, args, { ms, signal, dir }) {
  return new Promise((done, fail) => {
    const env = { PATH: process.env.PATH, HOME: dir, TMPDIR: dir, SystemRoot: process.env.SystemRoot ?? '' }
    const child = spawn(cmd, args, { env, detached: !win, windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] })

    let err = ''
    let why = null

    const stop = (reason) => {
      why ??= reason
      kill(child)
    }

    const timer = setTimeout(() => stop('took too long'), ms)
    const abort = () => stop('cancelled')

    if (signal?.aborted) abort()
    signal?.addEventListener('abort', abort, { once: true })

    const end = () => {
      clearTimeout(timer)
      signal?.removeEventListener('abort', abort)
    }

    child.stderr.on('data', (buf) => {
      err = (err + buf).slice(-2000)
    })

    child.on('error', (e) => {
      end()
      fail(new Error(e.code === 'ENOENT' ? 'not installed' : e.message))
    })

    child.on('close', () => {
      end()
      why ? fail(new Error(why)) : done(err)
    })
  })
}


async function one(engine, code, signal) {
  const dir = await mkdtemp(join(tmpdir(), 'deobf-'))
  const files = { '{in}': join(dir, 'in.lua'), '{out}': join(dir, 'out.lua') }

  try {
    await writeFile(files['{in}'], code)

    const [cmd, ...args] = engine.run.map((part) => {
      if (files[part]) return files[part]
      return part.startsWith('engines/') && !isAbsolute(part) ? resolve(part) : part
    })

    const err = await start(cmd, args, { ms: (engine.seconds ?? 60) * 1000, signal, dir })
    const out = await readFile(files['{out}'], 'utf8').catch(() => '')

    if (!out.trim()) {
      const last = err.trim().split('\n').at(-1).replace(/(?:[A-Za-z]:)?[\\/][^\s"']+/g, (p) => basename(p))
      throw new Error(last || 'gave no result')
    }

    return out
  } finally {
    await rm(dir, { recursive: true, force: true, maxRetries: 5 })
  }
}


export async function deobf(engines, code, signal) {
  const failed = []

  for (const engine of engines) {
    try {
      return { engine: engine.name, code: await one(engine, code, signal) }
    } catch (err) {
      if (signal?.aborted) throw new Error('cancelled')
      failed.push(`${engine.name}: ${err.message}`)
    }
  }

  throw new Error(failed.join('\n'))
}
