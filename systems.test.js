import test from 'node:test'
import assert from 'node:assert/strict'
import { resolveObjectURL } from 'node:buffer'
import { RaceInput } from './controls.js'
import { Quality, TourReport } from './quality.js'

// Keep browser globals local to each test. No real controllers or WebGL needed.
function fakeGlobal(t, name, value) {
  const old = Object.getOwnPropertyDescriptor(globalThis, name)
  Object.defineProperty(globalThis, name, { configurable: true, value })
  t.after(() => {
    if (old) Object.defineProperty(globalThis, name, old)
    else delete globalThis[name]
  })
}

function controller(t) {
  const pad = {
    connected: true, axes: [0, 0],
    buttons: Array.from({ length: 16 }, () => ({ pressed: false, value: 0 })),
  }
  fakeGlobal(t, 'navigator', { getGamepads: () => [null, pad] })
  const input = new RaceInput(), edges = []
  input.connected = true
  const poll = (menu = false) => input.poll(menu, key => edges.push(key))
  return { input, edges, pad, poll }
}

test('Analog controls respect deadzone and preserve independent keyboard inputs', t => {
  const { pad, poll, input } = controller(t)
  input.add('KeyW')
  input.add('ArrowLeft')
  pad.axes[0] = .114
  pad.buttons[7].value = .83
  pad.buttons[6].value = .35
  pad.buttons[0].pressed = pad.buttons[2].pressed = true
  poll()
  assert.equal(input.steer, 0)
  assert.equal(input.throttle, .83)
  assert.equal(input.brake, .35)
  assert.ok(input.has('ShiftLeft') && input.has('ArrowLeft'))
  input.delete('KeyW')
  assert.equal(input.has('KeyW'), true, 'Gamepad still holds the accelerator')
  pad.axes[0] = -.5575
  pad.buttons[0].pressed = false
  poll()
  assert.ok(Math.abs(input.steer + .5) < 1e-6)
  assert.equal(input.has('KeyW'), false)
  pad.axes[0] = 1
  poll()
  assert.equal(input.steer, 1)
  pad.connected = false
  poll()
  assert.deepEqual([input.pad, input.previous, input.throttle, input.brake, input.steer], [0, 0, 0, 0, 0])
  assert.ok(input.has('ArrowLeft'))
  input.clear()
  assert.equal(input.mask, 0)
})

test('Gamepad menu, camera and pause fire once per button edge', t => {
  const { pad, poll, input, edges } = controller(t)
  pad.axes[1] = -.8
  poll(true); poll(true)
  pad.axes[1] = 0
  pad.buttons[0].pressed = true
  poll(true); poll(true)
  assert.equal(input.has('KeyW'), false, 'No throttle in a menu')
  pad.buttons[0].pressed = false
  pad.buttons[3].pressed = true
  poll(); poll()
  pad.buttons[3].pressed = false
  poll()
  pad.buttons[3].pressed = true
  poll()
  pad.buttons[9].pressed = true
  poll(); poll()
  assert.deepEqual(edges, ['ArrowUp', 'Enter', 'KeyC', 'KeyC', 'Escape'])
})

function eco(t) {
  fakeGlobal(t, 'navigator', { hardwareConcurrency: 4, deviceMemory: 8 })
  const gl = {
    getExtension: () => ({ UNMASKED_RENDERER_WEBGL: 0x9246 }),
    getParameter: () => 'ANGLE (Intel, Intel(R) HD Graphics 520)',
  }
  return new Quality(gl, 'auto', false)
}
function frames(q, count, ms, adapt = true) {
  let changes = 0
  for (let i = 0; i < count; i++) changes += Number(q.record(ms, adapt))
  return changes
}

test('Intel HD defaults to Eco and preserves full resolution for early stages', t => {
  const q = eco(t)
  q.stage(1)
  assert.deepEqual([q.profile, q.target, q.scale], ['eco', 30, .7])
  q.stage(20)
  q.set('eco')
  q.stage(20)
  assert.deepEqual([q.target, q.scale], [60, 1])
  assert.equal(frames(q, 120, 50), 0)
  q.stage(12)
  assert.equal(q.target, 60)
  q.stage(11)
  assert.equal(q.target, 30)
  q.set('showcase')
  assert.equal(q.profile, 'showcase')
  assert.equal(q.scale, 1)
})

test('Adaptive scaling needs sustained pressure, clamps at 0.35 and recovers slowly', t => {
  const q = eco(t)
  q.stage(1)
  assert.equal(frames(q, 24, 40), 0)
  assert.equal(frames(q, 24, 40), 1)
  assert.ok(q.scale < .7 && q.scale >= .35)
  frames(q, 120, 40)
  assert.equal(q.scale, .35)
  q.reset()
  assert.equal(frames(q, 180, 32), 0, 'Six good windows should not raise quality yet')
  assert.equal(frames(q, 30, 32), 1)
  assert.ok(q.scale > .35 && q.scale < .7)
  frames(q, 1200, 32)
  assert.equal(q.scale, .7)
  assert.equal(frames(q, 240, 50, false), 0)
  assert.equal(q.scale, .7)
})

test('Frame histogram gives nearest-rank percentiles and fully expires old bins', t => {
  const q = eco(t)
  for (let i = 1; i <= 100; i++) q.record(i, false)
  assert.deepEqual([q.percentile(.5), q.percentile(.95), q.percentile(.99)], [50, 95, 99])
  q.reset()
  // Just below .5 in double precision, exactly .5 after a Float32 conversion.
  frames(q, 180, 16.4999999, false)
  frames(q, 180, 40, false)
  assert.equal(q.bin.reduce((sum, n) => sum + n), q.count)
  assert.equal(q.percentile(.95), 40)
  assert.ok(Math.abs(q.total - 4800) < 1e-3)
})

test('Tour report exports one row per sampled stage, including long frames and extrema', async t => {
  const q = eco(t), report = new TourReport()
  q.info({ info: { render: { calls: 40, triangles: 9100 }, memory: { geometries: 12, textures: 4 } } })
  q.scale = 1
  report.push(20, 20, q)
  q.scale = .7; q.peakHeap = 2048
  for (let i = 1; i <= 100; i++) report.push(1, i === 100 ? 900 : i, q)
  q.calls = 25; q.tris = 14952; q.peakHeap = 1024; q.scale = .54
  report.push(1, 10, q)
  assert.deepEqual([report.at(1, .5), report.at(1, .95), report.at(1, .99), report.at(1, 1)], [50, 95, 99, 251])
  let exportBlob, filename
  fakeGlobal(t, 'document', {
    createElement: () => ({
      click() {
        filename = this.download
        exportBlob = resolveObjectURL(this.href)
      },
    }),
  })
  fakeGlobal(t, 'setTimeout', fn => fn())
  report.save(q)
  assert.equal(filename, 'Afterglow-eco.csv')
  const rows = (await exportBlob.text()).split('\n')
  assert.equal(rows.length, 3)
  assert.equal(rows[1], 'eco,P20,1,50.0,20,20,20,0,0,1.00,2048')
  assert.equal(rows[2], 'eco,P1,101,17.2,50,95,99,40,14952,0.54,2048')
})
