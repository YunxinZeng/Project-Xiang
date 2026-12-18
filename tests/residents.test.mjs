import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

for (const kind of [
  'male',
  'female',
  ...JSON.parse(readFileSync('public/content/avatars.json', 'utf8')).map((a) => a.id),
])
  test(kind + ' resident has valid UV, pigment, triangle indices and joint transforms', () => {
    const b = readFileSync('public/people/' + kind + '.glb')
    const end = 20 + b.readUInt32LE(12)
    const doc = JSON.parse(b.toString('utf8', 20, end))
    const bytes = (i) => {
      const v = doc.bufferViews[i]
      return b.subarray(end + 8 + v.byteOffset, end + 8 + v.byteOffset + v.byteLength)
    }
    assert.equal(bytes(doc.images[0].bufferView).readUInt32BE(0), 0x89504e47)
    for (const a of doc.accessors) {
      const w = { MAT4: 16, VEC4: 4, VEC3: 3, VEC2: 2, SCALAR: 1 }[a.type]
      const view = bytes(a.bufferView)
      assert.notEqual(a.bufferView, doc.images[0].bufferView)
      assert.equal(view.length, a.count * w * { 5121: 1, 5123: 2, 5125: 4, 5126: 4 }[a.componentType])
      if (a.componentType === 5126)
        for (let i = 0; i < view.length; i += 4) assert.ok(Number.isFinite(view.readFloatLE(i)))
    }
    const skin = doc.skins[0],
      inv = doc.accessors[skin.inverseBindMatrices]
    assert.equal(inv.count, skin.joints.length)
    for (let i = 0; i < inv.count; i++) assert.equal(bytes(inv.bufferView).readFloatLE(i * 64 + 60), 1)
    const hero = kind.startsWith('cs')
    if (hero) {
      assert.equal(doc.meshes.length, 10)
      assert.equal(doc.images.length, 3)
      assert.deepEqual(
        doc.animations.map((a) => a.name),
        ['Idle', 'Walk', 'Run', 'Turn', 'Jump', 'Crouch', 'Enter', 'Exit', 'Drive', 'Phone', 'Reach'],
      )
      const keys = new Set(doc.meshes.flatMap((m) => m.extras?.targetNames ?? []))
      for (const k of ['Blink', 'Aa', 'LookLeft', 'LookRight', 'Smile']) assert(keys.has(k))
      for (const side of ['_L', '_R']) assert(doc.nodes.some((n) => n.name === 'tail3' + side))
      const m = readFileSync('public/people/lod/' + kind + '.glb')
      const low = JSON.parse(m.toString('utf8', 20, 20 + m.readUInt32LE(12)))
      const tri = low.meshes.reduce((n, mesh) => n + low.accessors[mesh.primitives[0].indices].count / 3, 0)
      assert(tri > 30000 && tri <= 60000)
      assert.equal(low.images[0].mimeType, 'image/ktx2')
      assert.deepEqual(low.skins[0].joints, skin.joints)
      assert.deepEqual(
        low.nodes.map((n) => n.name),
        doc.nodes.map((n) => n.name),
      )
    }
    for (const { primitives } of doc.meshes)
      for (const mesh of primitives) {
        const attrs = mesh.attributes
        const size = doc.accessors[attrs.POSITION].count
        for (const name of [
          'TEXCOORD_0',
          'COLOR_0',
          'NORMAL',
          'WEIGHTS_0',
          'JOINTS_0',
          ...(hero ? [] : ['_CLOTH']),
        ])
          assert.equal(doc.accessors[attrs[name]].count, size)
        assert.equal(doc.accessors[attrs.TEXCOORD_0].type, 'VEC2')
        for (const target of mesh.targets ?? []) assert.equal(doc.accessors[target.POSITION].count, size)
        const weights = bytes(doc.accessors[attrs.WEIGHTS_0].bufferView),
          joints = bytes(doc.accessors[attrs.JOINTS_0].bufferView)
        const stride = joints.length / (4 * size)
        for (let i = 0; i < size; i++) {
          let sum = 0
          for (let j = 0; j < 4; j++) {
            sum += weights.readFloatLE(16 * i + 4 * j)
            assert.ok(joints.readUIntLE((4 * i + j) * stride, stride) < skin.joints.length)
          }
          assert.ok(Math.abs(sum - 1) < 1e-5)
        }
        const indices = bytes(doc.accessors[mesh.indices].bufferView)
        let largest = 0
        for (let i = 0; i < indices.length; i += 2) largest = Math.max(largest, indices.readUInt16LE(i))
        assert.equal(largest, size - 1)
      }
  })
