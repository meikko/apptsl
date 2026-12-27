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
const { mergeDrivesVirtually, advance, indexAt, distancePreview, getTrackColor } = require('../src/subpackages/drives/utils/routeMerge.ts')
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
test('revalidate keeps cards pending, replaces on success and clears on day change', async () => {
  const { useResource, useApptslStore } = require('../src/services/store.ts')
  await useApptslStore().retry()
  const day = require('vue').ref(1)
  const scope = effectScope()
  const pending = []
  try {
    const { r, revalidate } = scope.run(() =>
      useResource(() => new Promise(resolve => pending.push(resolve)), () => day.value))
    pending.shift()('first')
    await Promise.resolve()
    const refresh = revalidate()
    assert.equal(r.busy, true)
    assert.equal(r.data, 'first')
    pending.shift()('updated')
    await refresh
    assert.equal(r.data, 'updated')
    const late = revalidate()
    day.value++
    assert.equal(r.data, null)
    pending.shift()('yesterday')
    await late
    assert.equal(r.data, null)
    pending.shift()('today')
    await Promise.resolve()
    assert.equal(r.data, 'today')
  } finally { scope.stop() }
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

const { periodBounds, driveReport, habits } = require('../src/services/insights.ts')
test('Shanghai calendar handles leap month, cross-year Monday and partial coverage', async () => {
  assert.equal(periodBounds('2024-02-29','month').length,29)
  assert.equal(periodBounds('2027-01-01','week').start,'2026-12-28')
  const report = await api.report(v,'month','2026-12-22')
  assert.equal(report.buckets.length,31)
  assert.equal(report.buckets[21].count,2)
  assert.equal(report.buckets[22].complete,false)
  assert.ok(report.summary.count > 10)
  assert.equal(report.summary.count, report.buckets.reduce((n,x) => n+x.count,0))
  assert.equal((await api.report(v,'year','2026-12-22')).complete,false)
  assert.equal((await api.report(other,'month','2026-12-22')).buckets[0].complete,false)
  const a = { ...(await api.drives(v)).items[0], energyUsedKwh:null }
  const r = driveReport([a,a,{...a,id:'future',endTs:now+1}],now,'week','2026-12-22',0)
  assert.equal(r.summary.count,1)
  assert.equal(r.summary.energyUsedKwh,null)
})
test('parking, latest activity and missing readings', async () => {
  const data = await api.overview(v)
  assert.equal((await api.driveStats(v,1)).energyUsedKwh,5.38)
  assert.equal(data.lastDrive.id,(await api.drives(v)).items[0].id)
  assert.equal(data.lastCharge.endTs,(await api.charges(v)).items[0].endTs)
  assert.equal((await api.driveStats(other,1)).energyUsedKwh,null)
})
test('30 day charge habits include 22:00 and exclude 06:00 and unfinished sessions', () => {
  const row = (id,h) => ({id,startTs:dayStart(now)+h*3600000,endTs:dayStart(now)+h*3600000+3000,
    startBattery:null,endBattery:80,chargeType:'AC'})
  const a = habits([row('a',22),row('b',6),row('c',23),row('d',5),row('e',-720)],now,0)
  assert.deepEqual(a,{complete:true,count:3,averageStart:null,averageEnd:80,ac:3,dc:0,night:2})
})

test('week includes full daily drives beyond page one, month and year omit detail', async () => {
  const sample = (await api.drives(v)).items[0]
  const rows = Array.from({length:14},(_,i)=>({...sample,id:String(i)}))
  const week = driveReport(rows,now,'week','2026-12-22',0)
  assert.equal(week.drives.length,14)
  assert.equal(week.drives.length,week.summary.count)
  assert.equal((await api.report(v,'month','2026-12-22')).drives,undefined)
  assert.equal((await api.report(v,'year','2026-12-22')).drives,undefined)
})
test('speed bands retain gaps, boundary values, weighted averages and overflow', () => {
  const { speedBuckets, speedScale } = require('../src/services/stats.ts')
  const bins = speedBuckets([0,19,20,30,80,159,160,172,null].map(distanceKm =>
    ({distanceKm,startTs:0,endTs:3600000,energyUsedKwh:4})))
  assert.deepEqual(bins.map(b=>b.count),[2,2,0,0,1,0,0,1,2])
  assert.equal(bins[1].whKm,160)
  assert.equal(bins[2].whKm,null)
  assert.equal(speedScale([{...bins[4],label:'80–100 km/h'}])[4].count,1)
})
test('charge clocks distinguish same day, midnight, year boundary and multiple days', () => {
  const { endDayLabel } = require('../src/utils/format.ts')
  const t = Date.parse('2026-12-31T20:00:00+08:00')
  assert.equal(endDayLabel(t,t+60000),'')
  assert.equal(endDayLabel(t,t+6*3600000),'次日')
  assert.equal(endDayLabel(t,t+2*DAY),'2027年1月2日')
})

test('history selection survives midnight, current day follows year rollover', () => {
  const {views,followToday} = require('../src/services/store.ts')
  const prev = Date.parse('2026-12-31T00:00:00+08:00')
  for (const [period, historical, current, next] of [
    ['month','2026-11-29','2026-12-31','2027-01-01'],
    ['week','2026-12-30','2026-12-31','2027-01-01'],
    ['year','2025-11','2026-12','2027-01'],
  ]) {
    Object.assign(views,{period, selected:historical})
    followToday(prev,prev+DAY)
    assert.equal(views.selected,historical)
    views.selected = current
    followToday(prev,prev+DAY)
    assert.equal(views.selected,next)
    assert.equal(views.anchor,'2027-01-01')
  }
})
test('replay batches three pairs, validates ownership, caps selection and sorts', async () => {
  const {loadReplay} = require('../src/services/store.ts')
  const {replayDuration} = require('../src/subpackages/drives/utils/routeMerge.ts')
  const rows = (await api.drives(v)).items.slice(0,8)
  const ids = rows.map(x => x.id)
  let count=0,peak=0
  const run = async result => {
    peak = Math.max(peak,++count)
    await new Promise(done=>setTimeout(done,2))
    count--
    return result
  }
  const calls = {drive:(_,id)=>run(rows.find(x=>x.id===id)),track:()=>run([])}
  const result = await loadReplay(calls,v,ids)
  assert.equal(peak,6)
  assert.deepEqual(result.map(x=>x.id),ids.slice().reverse())
  await assert.rejects(loadReplay(calls,v,[...ids,'too-many']),/最多/)
  await assert.rejects(loadReplay(calls,other,[ids[0]]),/失效/)
  assert.equal(replayDuration(0),8000)
  assert.equal(replayDuration(300),25000)
  assert(replayDuration(2)<replayDuration(150))
})
test('one driveStats response supplies daily energy and preserves missing readings', async () => {
  const row = (await api.drives(v)).items[0]
  assert.equal(driveStats([row,row],now,1).energyUsedKwh,row.energyUsedKwh)
  assert.equal(driveStats([{...row,energyUsedKwh:null}],now,1).energyUsedKwh,null)
  assert.equal(driveStats([],now,1).energyUsedKwh,0)
  assert.equal(driveStats([],now,1,false).energyUsedKwh,null)
  assert(!('todayKwh' in await api.overview(v)))
})
test('paint catalog and charging labels have one canonical mapping', () => {
  const {validPaint,PAINT_SPECS}=require('../src/utils/vehicleAppearance.ts')
  const {chargeName}=require('../src/utils/format.ts')
  assert(Object.keys(PAINT_SPECS).every(validPaint))
  assert(!validPaint('unknown'))
  assert.deepEqual(['AC','DC',null].map(chargeName),['交流','直流',''])
})

test('energy analysis windows are inclusive Beijing dates, including leap day and year rollover', () => {
  const {consumptionWindow, drivesInWindow} = require('../src/services/insights.ts')
  assert.deepEqual(consumptionWindow('2027-01-03',{days:7}),
    {section:'consumption',start:'2026-12-28',endExclusive:'2027-01-04'})
  assert.equal(consumptionWindow('2024-03-29',{days:30}).start,'2024-02-29')
  assert.equal(consumptionWindow('2024-03-29',{days:1}).start,'2024-03-29')
  const {editWindow}=require('../src/services/insights.ts')
  const day='2026-12-22', old={days:0,start:'2026-12-15',end:'2026-12-18'}
  assert.equal(consumptionWindow(day,{...old,end:'2026-12-23'}).endExclusive,'2026-12-23')
  assert.equal(consumptionWindow(day,{...old,start:'2026-12-23'}).start,old.end)
  assert.equal(consumptionWindow(day,{days:0,start:'invalid',end:'2026-02-30'}).start,day)
  assert.equal(editWindow(day,old,'start','2026-12-20').end,'2026-12-20')
  assert.equal(editWindow(day,old,'end','2026-12-10').start,'2026-12-10')
  assert.equal(editWindow(day,old,'end','2026-12-23'),null)
  const filter = consumptionWindow('2026-12-22',{days:0,start:'2026-12-20',end:'2026-12-20'})
  const t = Date.parse('2026-12-20T00:00:00+08:00')
  const rows = [-1,0,DAY-1,DAY].map((n,id)=>({id,startTs:t+n,endTs:t+n+1000}))
  assert.deepEqual(drivesInWindow([...rows,rows[1],{id:5,startTs:t,endTs:now+1}],now,
    filter.start,filter.endExclusive).map(r=>r.id),[1,2])
})
test('consumption filters both distributions and never returns battery history or habits', async () => {
  const {consumptionWindow} = require('../src/services/insights.ts')
  for (const days of [1,7,30]) {
    const a = await api.analysis(v,consumptionWindow('2026-12-22',{days}))
    const n = days === 30 ? 20 : (await api.driveStats(v,days)).count
    assert.equal(a.count,n)
    for (const group of [a.speed,a.temperature]) assert.equal(group.reduce((sum,r)=>sum+r.count,0),n)
    assert.deepEqual(a.health,[])
    assert.equal(a.habits,undefined)
  }
  const query = consumptionWindow('2026-12-22',{days:0,start:'2026-12-21',end:'2026-12-21'})
  assert.equal((await api.analysis(v,query)).count,0)
  assert.equal((await api.analysis(v,query)).complete,true)
  assert.equal((await api.analysis(other,query)).complete,false)
  assert.equal((await api.analysis(v,{section:'health'})).health.length,12)
  assert((await api.analysis(v,{section:'habits'})).habits.count>0)
})

test('late navigation callbacks cannot unlock the fallback or a new navigation', async () => {
  const {createNavigationGuard} = require('../src/utils/navigation.ts')
  const guard = createNavigationGuard(20)
  let calls=0, original, retry
  const first = cb=>{calls++;original=cb}
  const fallback = cb=>{calls++;retry=cb}
  guard.run(first,fallback)
  original.fail()
  original.complete()
  guard.run(first,fallback)
  assert.equal(calls,2)
  retry.complete()
  guard.run(first,fallback)
  assert.equal(calls,3)
  const stale = original
  await new Promise(resolve=>setTimeout(resolve,40))
  guard.run(first,fallback)
  stale.fail()
  guard.run(first,fallback)
  assert.equal(calls,4)
  guard.cancel()
  guard.run(()=>{throw Error('interrupted')},fallback)
  assert.equal(calls,5)
  retry.fail()
  guard.cancel()
})

test('vehicle client rejects diagnostic routes and reports expired access', async () => {
  const {request} = require('../src/api/client.ts')
  const original = global.uni
  try {
    global.uni = {request(o){o.success({statusCode:403})}}
    await assert.rejects(request('/api/health'), /只支持本站接口/)
    await assert.rejects(request('/api/dev/check'), /只支持本站接口/)
    await assert.rejects(request('/api/v1/vehicles'), /授权已失效/)
  } finally { global.uni = original }
})

test('paint spec guards invalid, inherited and missing keys before drawing', () => {
  const { paintSpec, PAINT_SPECS } = require('../src/utils/vehicleAppearance.ts')
  for (const code of [null, undefined, 'constructor', '__proto__', 'unknown'])
    assert.equal(paintSpec(code), PAINT_SPECS.solid_black)
  for (const spec of Object.values(PAINT_SPECS)) assert.equal(paintSpec(spec.code), spec)
})
test('native replay follows intermediate points and snaps across cuts and seeks', () => {
  const { motionPath } = require('../src/subpackages/drives/utils/mapMotion.ts')
  const pts = [0,1,2,3].map(i => ({ lat: i, lng: i + 10, segment: 0, ts: i * 100 }))
  const from = {...pts[0],edgeEnd:1}, to = {...pts[3],edgeEnd:3}
  assert.deepEqual(motionPath(pts, [], from, to).map(p=>p.latitude), [0,1,2,3])
  assert.equal(motionPath(pts,[2],from,to), null)
  assert.equal(motionPath(pts,[],to,from), null)
  assert.equal(motionPath(pts,[],from,{...to,segment:1}), null)
  assert.equal(motionPath(pts,[],from,pts[2]), null)
})
test('canvas retries missing node, ignores cancelled and stale callbacks', async () => {
  const { queryCanvas } = require('../src/utils/canvasNode.ts')
  const orig = global.uni
  const callbacks = [], events = []
  const query = { in(){return this},select(){return this},fields(_,cb){callbacks.push(cb);return this},exec(){} }
  global.uni = { createSelectorQuery:()=>query }
  const run = () => queryCanvas({}, '#test', () => events.push('ready'), () => events.push('failed'))
  const valid = {node:{},width:320,height:160}
  try {
    run()
    callbacks[0](null)
    await new Promise(resolve=>setTimeout(resolve,80))
    callbacks[0](valid)
    assert.deepEqual(events,[])
    callbacks[1](valid)
    const cancel = run()
    cancel()
    callbacks[2](valid)
    assert.deepEqual(events,['ready'])
  } finally { global.uni = orig }
})
test('inactive charge tab defers stats and lists, reuses same-car data only', async () => {
  const { useApptslStore, useList, useResource } = require('../src/services/store.ts')
  const fleet = useApptslStore()
  await fleet.retry()
  fleet.setVehicle(v)
  const scope = effectScope(), visible = require('vue').ref(false), calls = []
  const enabled = () => visible.value
  try {
    const {list, stats} = scope.run(() => ({
      list:useList(async (_,id)=>{calls.push(id);return {items:[{id}]}},enabled),
      stats:useResource(async (_,id)=>{calls.push(id);return id},()=>0,undefined,enabled)
    }))
    assert.equal(calls.length,0)
    visible.value = true
    await new Promise(resolve=>setImmediate(resolve))
    assert.deepEqual(calls,[v,v])
    visible.value = false
    visible.value = true
    assert.equal(calls.length,2)
    visible.value = false
    fleet.setVehicle(other)
    assert.equal(list.rows.value.length,0)
    assert.equal(stats.r.data,null)
    assert.equal(calls.length,2)
    visible.value = true
    assert.deepEqual(calls,[v,v,other,other])
  } finally { scope.stop(); fleet.setVehicle(v) }
})

test('sleeping and unsupported vehicle profiles keep unknown codes separate from render colors', () => {
  const { normalizeProfile, paintSpec } = require('../src/utils/vehicleAppearance.ts')
  const raw = { id: 'sleep', nickname: ' ', modelCode: null, paintCode: null }
  const v = normalizeProfile(raw)
  assert.equal(v.nickname, '我的车辆')
  assert.equal(v.modelCode, 'unknown')
  assert.equal(v.paintCode, 'unknown')
  assert.equal(v.paintName, '车漆待同步')
  assert.ok(paintSpec(v.paintCode))
  assert.equal(raw.paintCode, null)
  const other = normalizeProfile({ ...raw, modelCode: 'new', modelName: '新车型', paintCode: 'new', paintName: '新车漆' })
  assert.equal(other.modelCode, 'unknown')
  assert.equal(other.paintCode, 'unknown')
  assert.equal(other.paintName, '新车漆')
  assert.equal(normalizeProfile({ ...raw, paintCode: 'deep_blue' }).paintCode, 'deep_blue')
})

test('analysis bins retain sampled peak speed and null in missing bins', () => {
  const { speedBuckets, speedScale } = require('../src/services/stats.ts')
  const bins = speedBuckets([61, 80].map(maxSpeedKmh =>
    ({ distanceKm: 30, startTs: 0, endTs: 3600000, maxSpeedKmh, energyUsedKwh: 4 })))
  assert.equal(bins[1].maxSpeedKmh, 80)
  assert.equal(bins[0].maxSpeedKmh, null)
  assert.equal(speedScale([bins[1]])[0].maxSpeedKmh, null)
})
