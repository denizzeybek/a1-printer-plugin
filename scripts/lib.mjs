import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

export const rules = JSON.parse(fs.readFileSync(new URL('../rules.json', import.meta.url), 'utf8'))
export class UserError extends Error {}

const LEAF_ONLY = new Set(['name', 'setting_id', 'instantiation', 'from', 'type'])
const LINKS = new Set(['inherits', 'include'])

/** Filament adı -> rules.json anahtarı. Boşsa varsayılan. */
export function filamentKey(name) {
  if (!name) return rules.defaultFilament
  const wanted = name.trim().toLowerCase()
  const hit = Object.entries(rules.filaments).find(([, f]) => f.aliases.includes(wanted))
  if (!hit) throw new UserError(`Bilinmeyen filament: "${name}". Seçenekler: ${Object.keys(rules.filaments).join(', ')}`)
  return hit[0]
}

/** Saf karar: yazıcıya ve diske dokunmaz. */
export function makePlan({ filament, type, support = false }) {
  const t = Object.hasOwn(rules.types, type ?? '') ? rules.types[type] : null
  if (!t) throw new UserError(`Bilinmeyen tür: "${type}". Seçenekler: ${Object.keys(rules.types).join(', ')}`)
  const key = filamentKey(filament)
  const f = rules.filaments[key]
  const warnings = [...(f.warnings ?? [])]
  let needsConfirmation = false
  if (t.minSoftensAtC && f.softensAtC < t.minSoftensAtC) {
    needsConfirmation = true
    warnings.unshift(`${key.toUpperCase()} yaklaşık ${f.softensAtC}°C'de yumuşar, güneşteki araç içi bunu geçebilir. Önerilen: ${t.recommend.toUpperCase()}.`)
  }
  if (t.rigid && f.flexible) {
    needsConfirmation = true
    warnings.unshift('TPU esner, yük taşıyan sert parça için uygun değil.')
  }
  const overrides = { ...t.overrides }
  if (support) Object.assign(overrides, { enable_support: '1', support_type: 'tree(auto)' })
  // Yalnızca öneri: hiçbir ayarı değiştirmez, kullanıcıya sorulur.
  const suggestions = support ? rules.supportTips.filter(s => s.filaments.includes(key) && s.types.includes(type)) : []
  return {
    type, label: t.label, filament: key, filamentDefaulted: !filament,
    presets: { machine: rules.machine, process: t.process, filament: f.preset },
    overrides, warnings, notes: t.notes ?? [], suggestions, needsConfirmation,
    recommendedFilament: needsConfirmation && t.recommend ? t.recommend : null,
  }
}

export class Profiles {
  constructor(root) {
    this.root = root
    const index = JSON.parse(fs.readFileSync(path.join(root, 'BBL.json'), 'utf8'))
    this.version = index.version ?? ''
    this.paths = {}
    for (const kind of ['machine_model', 'machine', 'process', 'filament'])
      this.paths[kind] = new Map((index[`${kind}_list`] ?? []).map(e => [e.name, e.sub_path]))
  }
  raw(kind, name) {
    const sub = this.paths[kind].get(name)
    if (!sub) throw new UserError(`Bambu Studio'da "${name}" profili yok (${kind}). Sürüm değişmiş olabilir: ${this.version}`)
    const base = path.resolve(this.root, 'BBL')
    const file = path.resolve(base, sub)
    if (!file.startsWith(base + path.sep)) throw new UserError(`Profil yolu klasör dışına çıkıyor: ${sub}`)
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  }
  /** Komut satırı inherits/include zincirini çözmez. Sıra: ebeveyn, include, kendi değerleri. */
  flatten(kind, name, chain = []) {
    if (chain.includes(name)) throw new UserError(`Profil döngüsü: ${[...chain, name].join(' -> ')}`)
    const own = this.raw(kind, name)
    const out = {}
    const next = [...chain, name]
    const merge = (src, skip) => { for (const [k, v] of Object.entries(src)) if (!skip(k)) out[k] = v }
    if (own.inherits) merge(this.flatten(kind, own.inherits, next), k => LEAF_ONLY.has(k))
    for (const inc of [own.include ?? []].flat())
      merge(this.flatten(kind, inc, next), k => LEAF_ONLY.has(k) || k === 'filament_id')
    merge(own, k => LINKS.has(k))
    return out
  }
}

/** Plan -> Bambu Studio'ya verilecek üç düz profil. Yalnızca overrides ve tabla türü değişir. */
export function buildPresets(profiles, plan) {
  const machine = profiles.flatten('machine', plan.presets.machine)
  const process_ = profiles.flatten('process', plan.presets.process)
  const filament = profiles.flatten('filament', plan.presets.filament)
  for (const p of [process_, filament])
    if (!(p.compatible_printers ?? []).includes(plan.presets.machine))
      throw new UserError(`"${p.name}" bu yazıcıyla uyumlu değil.`)
  for (const [k, v] of Object.entries(plan.overrides)) {
    if (!(k in process_)) throw new UserError(`Bilinmeyen ayar: ${k}. Bambu Studio adını değiştirmiş olabilir.`)
    process_[k] = v
  }
  const bed = profiles.raw('machine_model', machine.printer_model).default_bed_type
  if (!bed) throw new UserError('Varsayılan tabla türü bulunamadı.')
  process_.curr_bed_type = bed
  return { machine, process: process_, filament }
}

const macApps = () => ['/Applications', path.join(os.homedir(), 'Applications')].map(b => path.join(b, 'BambuStudio.app/Contents'))
export function findStudio() {
  const cli = process.env.BAMBU_STUDIO_CLI ?? macApps().map(a => path.join(a, 'MacOS/BambuStudio')).find(fs.existsSync)
  return cli && fs.existsSync(cli) ? cli : null
}
export function findProfiles() {
  const c = process.env.BAMBU_STUDIO_PROFILES ? [process.env.BAMBU_STUDIO_PROFILES] : macApps().map(a => path.join(a, 'Resources/profiles'))
  return c.find(d => fs.existsSync(path.join(d, 'BBL.json'))) ?? null
}

export const logFile = () => process.env.PRINTER_LOG ?? path.join(os.homedir(), '.a1-printer', 'log.jsonl')
export function readLog() {
  if (!fs.existsSync(logFile())) return []
  return fs.readFileSync(logFile(), 'utf8').split('\n').filter(Boolean).flatMap(l => { try { return [JSON.parse(l)] } catch { return [] } })
}
export function appendLog(entry) {
  fs.mkdirSync(path.dirname(logFile()), { recursive: true })
  fs.appendFileSync(logFile(), JSON.stringify({ at: new Date().toISOString(), ...entry }) + '\n')
}
