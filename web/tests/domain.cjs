// Run in an isolated Node process. Compile with the project's own TypeScript.
const ts = require('typescript'),
  fs = require('node:fs'),
  test = require('node:test'),
  assert = require('node:assert/strict')
const { effectScope } = require('vue')
require.extensions['.ts'] = (mod, file) => {
  const code = fs.readFileSync(file, 'utf8').replaceAll('import.meta.env', 'process.env')
  mod._compile(
    ts.transpileModule(code, {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
    }).outputText,
    file,
  )
}
const { mockSource } = require('../src/services/mockData.ts')
const { driveStats, monthly, totals } = require('../src/services/stats.ts')
const { mergeDrivesVirtually, advance, indexAt, distancePreview, getTrackColor } = require('../src/utils/routeMerge.ts')
const { pct, num, place, dayStart, DAY } = require('../src/utils/format.ts')
const now = Date.parse('2026-12-22T23:00:00+08:00'),
  api = mockSource(() => now),
  v = 'veh-m3h-black',
  other = 'veh-my-blue'
test('Beijing calendar, weighted totals and no future trips', async () => {
  for (const [days, km, wh, peak, n] of [
    [1, 38.2, 141, 82, 2],
    [7, 365.5, 155, 126, 5],
  ]) {
    const a = await api.driveStats(v, days)
    assert.deepEqual(
      [Number(a.distanceKm.toFixed(1)), Math.round(a.whKm), a.maxSpeedKmh, a.count],
      [km, wh, peak, n],
    )
  }
  const x = {
    id: 'a',
    startTs: dayStart(now) - 1,
    endTs: dayStart(now) + 1,
    distanceKm: 0,
    energyUsedKwh: 0,
  }
  assert.equal(driveStats([x], now, 1).count, 0)
  assert.equal(driveStats([x, x], now, 7).count, 1)
  assert.equal(totals([x]).whKm, null)
  assert.equal(totals([{ ...x, distanceKm: 3, energyUsedKwh: null }]).whKm, null)
  assert.equal((await mockSource(() => dayStart(now) + DAY + 1).driveStats(v, 1)).count, 0)
})
test('paging, vehicle isolation, invalid ids, null and privacy', async () => {
  const p = await api.drives(v),
    next = await api.drives(v, p.nextCursor)
  assert.equal(new Set([...p.items, ...next.items].map((x) => x.id)).size, 20)
  assert(!('points' in p.items[0]))
  for (const fn of ['charges', 'drives']) assert.deepEqual((await api[fn](other)).items, [])
  for (const fn of ['charge', 'drive', 'curve', 'track']) await assert.rejects(api[fn](v, 'missing'))
  await assert.rejects(api.track(other, p.items[0].id))
  assert.equal(place('上海服务区超充', true, '起点'), '起点')
  assert.deepEqual([pct(0), pct(1), num(null), num(0)], [0, 1, '—', '0'])
})
function integral(samples, key) {
  return samples
    .slice(1)
    .reduce((n, p, i) => n + ((p[key] + samples[i][key]) * (p.ts - samples[i].ts)) / 7200000, 0)
}
test('charging sessions reconcile to curve, months, and cross-month start', async () => {
  let c,
    rows = []
  do {
    const p = await api.charges(v, c)
    rows.push(...p.items)
    c = p.nextCursor
  } while (c)
  for (const s of rows) {
    const curve = await api.curve(v, s.id)
    assert(Math.abs(integral(curve, 'powerKw') - s.energyAddedKwh) < 0.01)
    assert.equal(curve.at(-1).soc, s.endBattery)
  }
  assert.deepEqual(monthly(rows, now), await api.chargeStats(v))
  const cross = {
    ...rows[0],
    startTs: Date.parse('2026-11-30T23:00:00+08:00'),
    endTs: Date.parse('2026-12-01T01:00:00+08:00'),
  }
  assert.deepEqual(
    monthly([cross, cross], now)
      .slice(-2)
      .map((x) => x.count),
    [1, 0],
  )
})
test('disjoint segments, missing GPS, no guessed charge, 10x vs 30x', async () => {
  const { items } = await api.drives(v)
  const rows = await Promise.all(
    [items[4], items[0]].map(async (s) => ({ ...s, points: await api.track(v, s.id) })),
  )
  for (const row of rows) {
    assert(Math.abs(integral(row.points, 'speedKmh') - row.distanceKm) < 0.01)
    assert(Math.abs(integral(row.points, 'powerKw') - row.energyUsedKwh) < 0.01)
  }
  rows[0].points[2].lat = null
  const trip = mergeDrivesVirtually(rows)
  assert.deepEqual(trip.breaks, [121])
  assert.deepEqual(trip.mapBreaks, [2, 120])
  assert(!trip.segments.some((s) => s.charge))
  assert.equal(trip.elapsed, (68 + 46) * 60000)
  assert.equal(indexAt(trip.points, 68 * 60000), 121)
  assert.equal(advance(0, 3000, 10, trip.elapsed), advance(0, 1000, 30, trip.elapsed))
  assert.equal(advance(advance(0, 1000, 10, trip.elapsed), 1000, 30, trip.elapsed), 40000)
  assert.deepEqual(mergeDrivesVirtually([]).points, [])
})
test('late A/B responses cannot overwrite A after switching twice', async () => {
  process.env.VITE_DATA_SOURCE = 'mock'
  const uniPath = require.resolve('@dcloudio/uni-app')
  require.cache[uniPath] = { exports: { onShow() {}, onHide() {} } }
  const { useApptslStore, useResource } = require('../src/services/store.ts')
  const s = useApptslStore()
  await s.retry()
  const scope = effectScope(),
    resolve = []
  const { r } = scope.run(() => useResource(() => new Promise((done) => resolve.push(done))))
  s.setReplayDrives(['a'])
  s.setSelectedCharge('b')
  s.setVehicle(other)
  s.setVehicle(v)
  assert.deepEqual(s.state.selectedDriveIds, [])
  assert.equal(s.state.selectedChargeId, '')
  resolve[2]('fresh')
  resolve[1]('wrong')
  resolve[0]('old')
  await Promise.resolve()
  assert.equal(r.data, 'fresh')
  scope.stop()
})
test('HTTP failure and expired auth stay errors', async () => {
  process.env.VITE_DATA_SOURCE = 'http'
  process.env.VITE_WX_API_BASE = 'https://example.invalid'
  delete require.cache[require.resolve('../src/api/client.ts')]
  delete require.cache[require.resolve('../src/services/source.ts')]
  const { source } = require('../src/services/source.ts')
  global.uni = {
    getStorageSync() {},
    request(opts) {
      assert(opts.url.endsWith('/api/v1/vehicles'))
      opts.success({ statusCode: 401 })
    },
  }
  await assert.rejects(source.vehicles(), /授权/)
  global.uni.request = (opts) => opts.fail()
  await assert.rejects(source.vehicles(), /网络/)
})

test('distance playback skips stops and jumps across missing fixes, cuts and trips', () => {
  const row = (lngs, distanceKm) => ({
    startTs: 0, endTs: 3600000, distanceKm,
    points: lngs.map((lng, i) => ({ ts: i * 1000, lat: 0, lng })),
  })
  const a = row([0, 0, 0.001, 0.01, null, 10, 10.01, 40, 40.01], 40)
  a.points[7].breakBefore = true
  const trip = mergeDrivesVirtually([a, row([70, 70.01], 80)])
  const d = distancePreview(trip)
  assert.deepEqual(trip.mapBreaks, [4, 6, 8])
  assert(Math.abs(d.km - 4.4478) < 0.0001)
  for (const [i, x] of [0, 10, 40, 70].entries())
    assert(Math.abs(d.locate((i + 0.5) / 4).marker.lng - x - 0.005) < 1e-8)
  assert.equal(d.locate(1).marker.lng, 70.01)
  assert.equal(d.track[0].averageKmh, 40)
  assert.equal(d.track.at(-1).averageKmh, 80)
  const colors = [19.99, 20, 30, 30.01, null].map(speedKmh =>
    getTrackColor({ speedKmh, averageKmh: 40 }, 'speed'))
  assert.deepEqual(colors, ['#D96B62', '#3EAD79', '#3EAD79', '#C99A41', '#a1a6af'])
  for (const lngs of [[], [1], [null], [2, 2], [0, null, 2]])
    assert.equal(distancePreview(mergeDrivesVirtually([row(lngs)])).km, 0)
  const invalid = row([1, 2, 3])
  invalid.points[1].ts = NaN
  assert.equal(distancePreview(mergeDrivesVirtually([invalid])).km, 0)
})
