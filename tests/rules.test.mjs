import test from 'node:test'
import assert from 'node:assert/strict'
import { filamentKey, makePlan, rules, UserError } from '../scripts/lib.mjs'

test('filament verilmezse PLA', () => {
  const p = makePlan({ type: 'home' })
  assert.equal(p.filament, 'pla'); assert.equal(p.filamentDefaulted, true)
})
test('filament adı büyük/küçük harfe duyarsız', () => assert.equal(filamentKey(' PETG '), 'petg'))
test('bilinmeyen filament ve tür reddedilir', () => {
  assert.throws(() => filamentKey('naylon'), UserError)
  assert.throws(() => makePlan({ type: 'constructor' }), UserError)
})
for (const f of ['pla', 'petg']) test(`araba + ${f} onay ister, ASA önerir`, () => {
  const p = makePlan({ type: 'car', filament: f })
  assert.equal(p.needsConfirmation, true); assert.equal(p.recommendedFilament, 'asa')
})
test('araba + ASA onay istemez ama açık kasa uyarısı verir', () => {
  const p = makePlan({ type: 'car', filament: 'asa' })
  assert.equal(p.needsConfirmation, false); assert.match(p.warnings.join(), /açık kasa/)
})
test('araba parçası resmi Strength profilini kullanır', () => assert.match(makePlan({ type: 'car' }).presets.process, /Strength/))
test('sağlam parça + TPU onay ister', () => assert.equal(makePlan({ type: 'strong', filament: 'tpu' }).needsConfirmation, true))
test('support kuralları bozmadan eklenir', () => {
  assert.equal(makePlan({ type: 'home', support: true }).overrides.enable_support, '1')
  assert.equal(rules.types.home.overrides.enable_support, undefined)
})
test('PETG destek önerisi yalnızca PLA + ev eşyası + destekte çıkar', () => {
  const ids = o => makePlan(o).suggestions.map(s => s.id)
  assert.deepEqual(ids({ type: 'home', support: true }), ['petg-interface'])
  assert.deepEqual(ids({ type: 'home' }), [])
  assert.deepEqual(ids({ type: 'home', filament: 'petg', support: true }), [])
  for (const type of ['figure', 'strong', 'car', 'draft']) assert.deepEqual(ids({ type, support: true }), [])
})
test('öneri ayarları ve onayı değiştirmez', () => {
  const p = makePlan({ type: 'home', support: true })
  assert.deepEqual(p.overrides, { ...rules.types.home.overrides, enable_support: '1', support_type: 'tree(auto)' })
  assert.equal(p.needsConfirmation, false)
})
