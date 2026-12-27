// Resmi profillerle karşılaştırır. Bambu Studio veya BAMBU_STUDIO_PROFILES yoksa atlanır.
import test from 'node:test'
import assert from 'node:assert/strict'
import { Profiles, buildPresets, findProfiles, makePlan, rules } from '../scripts/lib.mjs'

const root = findProfiles()
const opt = { skip: root ? false : 'Bambu Studio profilleri yok' }
for (const type of Object.keys(rules.types)) for (const filament of Object.keys(rules.filaments))
  test(`${type}/${filament}: yalnızca istenen ayarlar değişir`, opt, () => {
    const profiles = new Profiles(root), plan = makePlan({ type, filament }), built = buildPresets(profiles, plan)
    const official = profiles.flatten('process', plan.presets.process)
    const changed = Object.keys(built.process).filter(k => JSON.stringify(built.process[k]) !== JSON.stringify(official[k]))
    const allowed = new Set([...Object.keys(plan.overrides), 'curr_bed_type'])
    assert.deepEqual(changed.filter(k => !allowed.has(k)), [])
    assert.deepEqual(built.machine, profiles.flatten('machine', plan.presets.machine))
    assert.deepEqual(built.filament, profiles.flatten('filament', plan.presets.filament))
    assert.ok(built.machine.machine_start_gcode.length > 100)
    assert.equal(built.process.curr_bed_type, 'Textured PEI Plate')
  })
