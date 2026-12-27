#!/usr/bin/env node
// plan | slice | log | doctor. Hiçbir komut yazıcıya bağlanmaz veya baskı başlatmaz.
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { parseArgs } from 'node:util'
import { Profiles, UserError, appendLog, buildPresets, filamentKey, findProfiles, findStudio, makePlan, readLog, rules } from './lib.mjs'

const MODELS = ['.stl', '.3mf', '.obj']
const out = o => console.log(JSON.stringify(o, null, 2))

function slice(v, plan) {
  if (!v.model) throw new UserError('--model gerekli')
  const model = path.resolve(v.model)
  if (!fs.existsSync(model)) throw new UserError(`Dosya yok: ${model}`)
  const ext = path.extname(model).toLowerCase()
  if (!MODELS.includes(ext)) throw new UserError(`${ext} desteklenmiyor. Seçenekler: ${MODELS.join(', ')}`)
  if (plan.needsConfirmation && !v.confirmed) throw new UserError(`Onay gerekli: ${plan.warnings[0]} Kullanıcı kabul ederse --confirmed ekle.`)
  const cli = findStudio(), root = findProfiles()
  if (!cli || !root) throw new UserError('Bambu Studio bulunamadı. Kur ve bir kez aç: https://bambulab.com/en/download/studio')
  const profiles = new Profiles(root)
  const presets = buildPresets(profiles, plan)
  const target = path.join(path.dirname(model), `${path.basename(model, path.extname(model))}_${plan.type}_${plan.filament}.3mf`)
  if (target === model) throw new UserError('Çıktı, girdi dosyasının üstüne yazardı.')
  const work = fs.mkdtempSync(path.join(path.dirname(model), '.a1-slice-'))
  try {
    for (const [k, p] of Object.entries(presets)) fs.writeFileSync(path.join(work, `${k}.json`), JSON.stringify(p))
    const r = spawnSync(cli, [
      '--load-settings', `${path.join(work, 'machine.json')};${path.join(work, 'process.json')}`,
      '--load-filaments', path.join(work, 'filament.json'),
      '--slice', '0', '--outputdir', work, '--export-3mf', 'sliced.3mf', model,
    ], { cwd: work, encoding: 'utf8', timeout: 600_000 })
    let result = null
    try { result = JSON.parse(fs.readFileSync(path.join(work, 'result.json'), 'utf8')) } catch {}
    const sliced = path.join(work, 'sliced.3mf')
    if (r.error || r.status !== 0 || (result?.return_code ?? 0) !== 0 || !fs.existsSync(sliced))
      throw new UserError(`Dilimleme başarısız: ${result?.error_string || r.error?.message || (r.stderr || r.stdout || '').trim().split('\n').slice(-6).join('\n')}`)
    fs.renameSync(sliced, target)
    const plates = result?.sliced_plates ?? []
    const sum = f => plates.length ? plates.reduce((a, p) => a + f(p), 0) : null
    return {
      output: target, studioProfiles: profiles.version,
      minutes: sum(p => (p.total_predication ?? 0) / 60)?.toFixed(0) ?? null,
      grams: sum(p => (p.filaments ?? []).reduce((a, x) => a + (x.total_used_g ?? 0), 0))?.toFixed(1) ?? null,
      slicerWarnings: plates.map(p => p.warning_message).filter(Boolean),
    }
  } finally { fs.rmSync(work, { recursive: true, force: true }) }
}

try {
  const { values: v, positionals: [cmd] } = parseArgs({ allowPositionals: true, options: {
    filament: { type: 'string' }, type: { type: 'string' }, model: { type: 'string' }, support: { type: 'boolean' },
    confirmed: { type: 'boolean' }, result: { type: 'string' }, note: { type: 'string' } } })
  if (cmd === 'plan') {
    const plan = makePlan(v)
    out({ ...plan, history: readLog().filter(e => e.type === plan.type && e.filament === plan.filament).slice(-3) })
  } else if (cmd === 'slice') {
    const plan = makePlan(v)
    out({ ...slice(v, plan), plan })
  } else if (cmd === 'log') {
    if (!['ok', 'fail'].includes(v.result)) throw new UserError('--result ok|fail gerekli')
    if (!Object.hasOwn(rules.types, v.type ?? '')) throw new UserError(`--type gerekli: ${Object.keys(rules.types).join(', ')}`)
    appendLog({ type: v.type, filament: filamentKey(v.filament), result: v.result, note: v.note ?? '' })
    out({ saved: true })
  } else if (cmd === 'doctor') {
    const root = findProfiles()
    const checks = root ? Object.keys(rules.types).flatMap(type => Object.keys(rules.filaments).map(filament => {
      try { buildPresets(new Profiles(root), makePlan({ type, filament })); return null } catch (e) { return `${type}/${filament}: ${e.message}` }
    })).filter(Boolean) : ['Profiller bulunamadı']
    out({ studio: findStudio(), profiles: root, profileVersion: root ? new Profiles(root).version : null, problems: checks })
    if (checks.length || !findStudio()) process.exitCode = 1
  } else throw new UserError('Komut: plan | slice | log | doctor')
} catch (e) {
  if (!(e instanceof UserError) && !String(e.code).startsWith('ERR_PARSE_ARGS')) throw e
  console.error(`HATA: ${e.message}`); process.exitCode = 1
}
