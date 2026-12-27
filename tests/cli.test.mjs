// Sahte bir Bambu Studio ile komut akışı. Gerçek dilimlemeyi kanıtlamaz.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { findProfiles } from '../scripts/lib.mjs'

const script = fileURLToPath(new URL('../scripts/printer.mjs', import.meta.url))
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'a1 test '))
test.after(() => fs.rmSync(dir, { recursive: true, force: true }))
const fake = path.join(dir, 'studio')
fs.writeFileSync(fake, `#!/usr/bin/env node
const fs=require('fs'),a=process.argv,d=a[a.indexOf('--outputdir')+1]
if(a.at(-1).includes('bozuk')){fs.writeFileSync(d+'/result.json','{"return_code":-50,"error_string":"bozuk model"}');process.exit(1)}
fs.writeFileSync(d+'/sliced.3mf','x')
fs.writeFileSync(d+'/result.json',JSON.stringify({return_code:0,sliced_plates:[{total_predication:3600,filaments:[{total_used_g:12.5}]}]}))`, { mode: 0o755 })
const env = { ...process.env, BAMBU_STUDIO_CLI: fake, PRINTER_LOG: path.join(dir, 'log.jsonl') }
const run = (...a) => spawnSync(process.execPath, [script, ...a], { env, encoding: 'utf8' })
const model = n => { const f = path.join(dir, n); fs.writeFileSync(f, 'solid'); return f }
const opt = { skip: findProfiles() ? false : 'Bambu Studio profilleri yok' }

test('dilimler, süre ve gram verir, geçici klasörü siler', opt, () => {
  const r = JSON.parse(run('slice', '--type', 'home', '--model', model("Deniz'in kutusu.stl")).stdout)
  assert.equal(r.minutes, '60'); assert.equal(r.grams, '12.5'); assert.ok(fs.existsSync(r.output))
  assert.deepEqual(fs.readdirSync(dir).filter(f => f.startsWith('.a1-slice-')), [])
})
test('araba + PLA onaysız dilimlenmez', opt, () => {
  const m = model('tutucu.stl')
  assert.match(run('slice', '--type', 'car', '--model', m).stderr, /Onay gerekli/)
  assert.equal(run('slice', '--type', 'car', '--model', m, '--confirmed').status, 0)
})
test('dilimleyici hatası aktarılır', opt, () => assert.match(run('slice', '--type', 'home', '--model', model('bozuk.stl')).stderr, /bozuk model/))
test('günlük bir sonraki planda görünür', () => {
  assert.equal(run('log', '--type', 'strong', '--filament', 'petg', '--result', 'fail', '--note', 'köşe kalktı').status, 0)
  assert.equal(JSON.parse(run('plan', '--type', 'strong', '--filament', 'petg').stdout).history[0].note, 'köşe kalktı')
})
test('eksik dosya ve yanlış seçenek anlaşılır hata verir', () => {
  assert.match(run('slice', '--type', 'home', '--model', '/yok.stl').stderr, /Dosya yok/)
  assert.match(run('plan', '--tip', 'x').stderr, /^HATA/)
})
