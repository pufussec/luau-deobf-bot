import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

import { rename, result } from '../src/cards.mjs'
import { parse } from '../src/commands.mjs'
import { check } from '../src/config.mjs'
import { deobf, pick } from '../src/engines.mjs'
import { block, flags } from '../src/input.mjs'
import { Queue } from '../src/queue.mjs'


const example = JSON.parse(readFileSync(new URL('../config.example.json', import.meta.url), 'utf8'))

const js = (name, code, seconds = 10) => ({ name, run: [process.execPath, '-e', code, '{in}', '{out}'], seconds })

const copy = "const fs = require('fs'); fs.writeFileSync(process.argv[2], '-- done\\n' + fs.readFileSync(process.argv[1]))"


test('commands and flags', () => {
  assert.deepEqual(parse('.d https://a.b', '.'), { name: 'deobf', rest: 'https://a.b' })
  assert.equal(parse('...', '.'), null)
  assert.equal(parse('.constructor', '.'), null)
  assert.equal(parse('hello', '.'), null)

  assert.deepEqual(flags('https://a.b --place 12 --engine x'), { place: '12', engine: 'x', rest: 'https://a.b' })
  assert.equal(block('look\n```lua\nprint(1)\n```'), 'print(1)')
})


test('the example config is valid once it has a token', () => {
  assert.throws(() => check(example), /token/)
  assert.equal(check({ ...example, token: 'x' }).engines.length, 2)
  assert.throws(() => check({ token: 'x', engines: [{ name: 'a', run: ['a'] }] }), /engine a/)
})


test('the engine is chosen by the header', () => {
  const by = (code, name) => pick(example.engines, code, name).map((e) => e.name)

  assert.deepEqual(by('-- This file was protected using Luraph Obfuscator v14.7'), ['luraph'])
  assert.deepEqual(by('--[[ v1.0.0 https://wearedevs.net/obfuscator ]]'), ['prometheus'])
  assert.deepEqual(by('print(1)'), [])
  assert.deepEqual(by('print(1)', 'luraph'), ['luraph'])
})


test('the next engine is tried when one fails', async () => {
  const bad = js('bad', "console.error('cannot read /home/me/secret.lua'); process.exit(1)")

  assert.deepEqual(await deobf([bad, js('good', copy)], 'print(1)'), { engine: 'good', code: '-- done\nprint(1)' })
  await assert.rejects(deobf([bad], 'x'), (err) => /secret\.lua/.test(err.message) && !/home/.test(err.message))
})


test('an engine that hangs is stopped', async () => {
  await assert.rejects(deobf([js('slow', 'setInterval(() => {}, 1000)', 1)], 'x'), /too long/)

  const stop = new AbortController()
  setTimeout(() => stop.abort(), 200)
  await assert.rejects(deobf([js('slow', 'setInterval(() => {}, 1000)')], 'x', stop.signal), /cancelled/)
})


test('engines do not see the environment of the bot', async () => {
  process.env.BOT_SECRET = 'x'
  const engine = js('env', "require('fs').writeFileSync(process.argv[2], String(process.env.BOT_SECRET))")

  assert.equal((await deobf([engine], 'x')).code, 'undefined')
})


test('one job for each person, and a full queue says no', async () => {
  const q = new Queue({ jobs: 1, queue: 1, cooldown: 60 })
  let free
  const first = q.add('a', () => new Promise((done) => { free = done }))

  assert.throws(() => q.add('a', () => 1), /already/)
  const second = q.add('b', () => 2)
  assert.throws(() => q.add('c', () => 3), /full/)

  second.cancel()
  free(1)
  assert.equal(await first.result, 1)
  await assert.rejects(second.result, /cancelled/)
  assert.throws(() => q.add('a', () => 1), /wait/)
})


test('a script cannot break out of its card or ping people', () => {
  const card = result({ title: 'x', lines: [], name: rename('../a b.lua', 'deobf.lua'), code: '``` @everyone' })

  assert.equal(card.embeds[0].data.description.split('```').length, 3)
  assert.deepEqual(card.allowedMentions.parse, [])
  assert.equal(card.files[0].name, '.._a_b_deobf.lua')
})
