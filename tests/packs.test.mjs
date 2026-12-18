import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { digest, manage } from '../tools/packs/manager.mjs'
import { validate, resolve, profile } from '../src/packs/schema.ts'
const file = Buffer.from(JSON.stringify({ rough: 0.25, metal: 0.26, glow: 0.56 }))
function data(id = 'demo.glass', version = '1.0.0') {
  return {
    abi: 1,
    title: '街区幕墙',
    license: 'test only',
    credit: 'Xiang',
    id,
    version,
    requires: { 'core.base': '1.0.0' },
    assets: [{ slot: 'city.facade', file: 'profile.json', bytes: file.length, sha256: digest(file) }],
  }
}
test('reject references, incompatible ABI, invalid budget and undeclared slots', () => {
  for (const id of ['../demo', 'C:/cache', 'no spaces', 'core.base', 'con.xyz', ['demo.foo']])
    assert.throws(() => validate(data(id)))
  for (const file of [
    '../../evil.json',
    'file:///x',
    'c:/tmp',
    'script.js',
    'manifest.json',
    'nul.json',
    '%2E%2E.json',
  ]) {
    const p = data()
    p.assets[0].file = file
    assert.throws(() => validate(p))
  }
  assert.throws(() => validate({ ...data(), abi: 2 }))
  assert.throws(() => profile('city.facade', { metal: 0.26, rough: 0.25, glow: 1, script: 1 }))
  assert.throws(() => profile('city.facade', { metal: -2, rough: 1, glow: 0 }))
  assert.throws(() => profile('renderer.quality', { filter: 8, reflection: 0.4, shadow: 3209 }))
})
test('missing, cyclic, conflicting or mismatched dependencies fail closed', () => {
  const a = data(),
    b = data('demo.city')
  assert.throws(() => resolve([a, b], [a.id, b.id]), /冲突/)
  a.requires = { [b.id]: '1.0.0' }
  assert.throws(() => resolve([a], [a.id]), /缺失/)
  b.requires = { [a.id]: '1.0.0' }
  assert.throws(() => resolve([a, b], [a.id]), /循环/)
  a.requires = { [b.id]: '1.0.1' }
  assert.throws(() => resolve([a, b], [a.id]), /版本/)
})
test('real install, verify, tamper rejection, upgrade, rollback, dependency guard, remove and restore', () => {
  fs.mkdirSync('artifacts', { recursive: true })
  const root = fs.mkdtempSync('artifacts/check-packs-')
  const folder = path.join(root, 'src')
  fs.mkdirSync(folder)
  const json = path.join(folder, 'manifest.json'),
    blob = path.join(folder, 'profile.json')
  const slot = path.join(root, 'save.bin')
  fs.writeFileSync(slot, 'cs10')
  function put(p, bytes = file) {
    fs.writeFileSync(blob, bytes)
    fs.writeFileSync(json, JSON.stringify(p))
    manage(root, 'install', folder)
  }
  const index = () => JSON.parse(fs.readFileSync(path.join(root, 'dist/packs/index.json')))
  const a = data()
  put(a)
  assert.throws(() => put(data(a.id, '1.1.0'), Buffer.alloc(file.length)), /校验/)
  assert.equal(index()[0].version, '1.0.0')
  put(data(a.id, '1.1.0'))
  assert.equal(index()[0].version, '1.1.0')
  put(a)
  assert.equal(index()[0].version, '1.0.0')
  const b = data('demo.coupe'),
    bytes = Buffer.from(JSON.stringify({ metal: 0.48, coat: 0.12, rough: 0.26, detail: 2 }))
  b.assets[0] = { slot: 'vehicle.coachwork', file: 'profile.json', bytes: bytes.length, sha256: digest(bytes) }
  b.requires = { [a.id]: a.version }
  put(b, bytes)
  assert.throws(() => manage(root, 'remove', a.id), /缺失/)
  assert.equal(index().length, 2)
  manage(root, 'remove', b.id)
  const archived = manage(root, 'remove', a.id)
  assert.deepEqual(index(), [])
  manage(root, 'install', archived)
  manage(root, 'check')
  assert.equal(fs.readFileSync(slot, 'utf8'), 'cs10')
})
