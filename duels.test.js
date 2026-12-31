import test from 'node:test'
import assert from 'node:assert/strict'
import { advance, initRace, L, selectRoute, tourControls } from './track.js'

const dt = 1 / 60
const settings = { assist: 'partial' }

function high(city) {
  selectRoute(city)
  const g = initRace(false, 1, 'legend', city)
  g.time = 0
  return g
}

function checkGrid(g) {
  for (const a of g.grid) {
    assert.ok(Number.isFinite(a.s) && Number.isFinite(a.v) && Math.abs(a.x) <= 8.2)
    for (let j = 0; j < a.id; j++) {
      const b = g.grid[j],
        gap = Math.abs(a.s - b.s) % L
      assert.ok(
        Math.min(gap, L - gap) >= 4.9 || Math.abs(a.x - b.x) >= 1.92,
        `Cars ${a.id} and ${b.id} overlap at ${g.time}s`,
      )
    }
  }
}

// Seed a rolling approach on the straight. The other five cars keep racing
// further up the road. Test what the chaser actually does, independent of
// how it represents a pass or scores a lane internally.
function pursuit(city, blocker, gap = 12, speed = 60) {
  const g = high(city),
    keys = tourControls(),
    chaser = g.grid[7]
  Object.assign(g, { time: 1, s: blocker ? 40 : L - 3, x: 0, v: speed })
  for (const car of g.grid.slice(1)) {
    Object.assign(car, { s: g.s + 200 + 45 * car.id, v: 60, prevV: 60 })
  }
  Object.assign(chaser, { s: g.s - gap, x: 0, lane: 0, v: 66, prevV: 66 })
  if (blocker) {
    const x = blocker * 2.8
    Object.assign(g.grid[3], { s: chaser.s + 1, x, lane: x, v: 66, prevV: 66 })
  }
  let passTime = 0,
    braked = false,
    crashes = 0
  const events = (event) => {
    if (event === 'crash') crashes++
  }
  for (let i = 0; i < 150; i++) {
    keys.clear()
    if (!blocker && i < 36) keys.add('KeyS')
    advance(g, dt, keys, settings, events)
    checkGrid(g)
    if (!passTime && chaser.brake > 0) braked = true
    if (!passTime && chaser.s > g.s) passTime = (i + 1) * dt
  }
  assert.equal(crashes, 0)
  assert.ok(passTime && chaser.s > g.s + 5.25, 'Rival must complete the pass and clear the car')
  if (!blocker) {
    assert.equal(g.lap, 2)
    assert.ok(braked, 'Rival must react to sudden braking before passing')
  }
  return passTime
}

for (const city of [true, false]) {
  const route = city ? 'City Heist' : 'Stadium'
  test(route + ' • braking across the lap line leaves room for a clean pass', () => {
    pursuit(city, 0)
  })
  test(route + ' • high rivals overtake with a car alongside on either side', (t) => {
    for (const side of [-1, 1]) {
      const times = []
      for (let gap = 12; gap <= 24; gap += 2) {
        for (let speed = 44; speed <= 52; speed += 2) {
          const pass = pursuit(city, side, gap, speed)
          assert.ok(pass <= 1.5, `Slow pass with side ${side} blocked, gap ${gap}m, player speed ${speed}m/s`)
          times.push(pass)
        }
      }
      const mean = times.reduce((a, b) => a + b, 0) / times.length
      t.diagnostic(`${side < 0 ? 'Left' : 'Right'} blocked, ${times.length} passes, mean ${mean.toFixed(3)}s`)
    }
  })
  test(route + ' • high rivals retake positions when the player lifts after a boosted launch', () => {
    const g = high(city),
      keys = tourControls(),
      ignore = () => {}
    keys.add('KeyW').add('ShiftLeft')
    let best = g.place
    for (let i = 0; i < 420; i++) {
      if (i === 180) keys.clear()
      advance(g, dt, keys, settings, ignore)
      checkGrid(g)
      best = Math.min(best, g.place)
    }
    assert.ok(best <= 6 && g.place >= best + 2)
  })
}
