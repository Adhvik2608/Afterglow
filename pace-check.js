// Skill benchmark for Node. This module is never loaded by the game.
// Plan a run, record keyboard transitions and replay them on a fresh grid.
// Usage: node pace-check.js legend elite
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { RaceInput } from './controls.js'
import { advance, bend, clamp, initRace, laps, levels, L, selectRoute } from './track.js'

const decisionTicks = 8 // one decision every 133 ms at 60 Hz
export const keyCodes = ['KeyW', 'KeyA', 'KeyD', 'ShiftLeft', 'KeyS']

// The driver knows the circuit geometry. Boost after tight corners so extra
// velocity carries down the straight. No opponent plans or hidden stats.
function deploy(g) {
  const m = g.s % L
  if (g.time < (g.city ? 2.819 : 3.0) || g.s > laps * L - 170) return true
  if (g.city) {
    return (
      g.v < 81 &&
      ((m > 1168 && m < 1258) || (m > 2241 && m < 2343) || (m > 1530 && m < 1590 && g.boost > 0.215))
    )
  }
  return g.v < 75 && ((m > 707 && m < 792) || (m > 1550 && m < 1660))
}

// From nearby cars' measured motion, allow space for someone almost alongside.
// Score reachable lanes, preferring the intended line unless a car blocks it.
function chooseGap(g, line) {
  const spots = []
  for (let i = 1; i < g.grid.length; i++) {
    const rival = g.grid[i],
      gap = rival.s - g.s
    if (gap < -12 || gap > 30) continue
    if (Math.abs(gap) > 7 && Math.abs(gap + (rival.v - g.v) * 0.26) > 7.5) continue
    spots.push({ x: rival.x, next: rival.x + clamp(rival.vx * 0.3, -1.3, 1.3), gap })
  }
  if (!spots.length) return line
  let best = Infinity,
    dest = line
  const room = g.p <= 6 ? 2.6 : 3.3
  for (let a = -6.5; a <= 6.5; a += 0.5) {
    const near = g.x + clamp(a - g.x, -3, 3)
    let score = Math.abs(a - line) + 0.36 * Math.abs(a - g.x)
    for (let car of spots) {
      if ((car.x - g.x) * (car.x - a) < 0 && Math.abs(car.gap) < 8.1) score += 26
      score += Math.max(0, room - Math.abs(near - car.next)) * 4 + Math.max(0, room - Math.abs(a - car.x)) * 4
    }
    if (score < best) {
      dest = a
      best = score
    }
  }
  return dest
}

export function drivingKeys(g) {
  const city = g.city
  const k = bend(g.s + g.v * (city ? 0.663 : 0.61), city ? 25 : 13)
  const width = city ? 6.333 : 6.35
  const line = clamp(k * (city ? 838 : 700), -width, width)
  const error = chooseGap(g, line) - g.x - g.vx * (city ? 0.248 : 0.17)
  const tolerance = city ? 0.654 : 0.85
  return 1 | (error < -tolerance ? 2 : error > tolerance ? 4 : 0) | (deploy(g) ? 8 : 0)
}

export function drive(city, stage, difficulty, replay = null) {
  assert.ok(levels.includes(difficulty))
  selectRoute(city)
  const g = initRace(false, stage, difficulty, city)
  const keys = new RaceInput()
  const tape = [],
    times = []
  let contacts = 0,
    passes = 0,
    losses = 0
  function event(type) {
    if (type === 'crash') contacts++
    if (type === 'lap' || type === 'finish') times.push(g.lastLap)
  }
  for (let step = 0; step < 210 * 60 && !g.finished; step++) {
    if (step % decisionTicks === 0) {
      const mask = replay ? replay[tape.length] : drivingKeys(g)
      assert.ok(Number.isInteger(mask) && mask >= 0 && mask < 32)
      tape.push(mask)
      for (let i = 0; i < keyCodes.length; i++) {
        if (mask & (1 << i)) keys.add(keyCodes[i])
        else keys.delete(keyCodes[i])
      }
    }
    const before = g.place
    advance(g, 1 / 60, keys, keys, event)
    passes += Math.max(0, before - g.place)
    losses += Math.max(0, g.place - before)
  }
  assert.ok(g.finished)
  assert.equal(times.length, laps)
  assert.ok(Math.abs(g.time - times.reduce((sum, t) => sum + t, 0)) < 1e-6)
  assert.equal(g.difficulty, difficulty)
  const nearest = g.grid.slice(1).reduce((a, b) => (a.s > b.s ? a : b))
  return {
    difficulty,
    city,
    stage,
    place: g.place,
    time: g.time,
    laps: times,
    passes,
    losses,
    contacts,
    leadMeters: L * laps - nearest.s,
    tape,
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const tiers = process.argv.length > 2 ? process.argv.slice(2) : ['legend', 'elite']
  const rows = []
  for (const tier of tiers)
    for (const [city, p] of [
      [true, 1],
      [false, 1],
      [false, 10],
    ]) {
      const result = drive(city, p, tier)
      assert.deepEqual(drive(city, p, tier, result.tape), result)
      rows.push({
        tier,
        circuit: city ? 'City rain' : p === 1 ? 'GP rain' : 'GP dry',
        place: result.place,
        seconds: result.time.toFixed(3),
        laps: result.laps.map((t) => t.toFixed(3)).join(' / '),
        leadMeters: result.leadMeters.toFixed(1),
        passes: result.passes,
        losses: result.losses,
        contacts: result.contacts,
      })
    }
  console.table(rows)
}
