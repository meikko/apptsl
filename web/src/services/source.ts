import { request } from '../api/client'
import { mockSource } from './mockData'
import type { Source } from './types'
const enc = encodeURIComponent
const root = '/api/v1/vehicles'
const path = (v: string) => root + '/' + enc(v)
const list = (cursor?: string) => '?limit=10' + (cursor ? '&cursor=' + enc(cursor) : '')
const http: Source = {
  overview: (v) => request(path(v) + "/overview"),
  report: (v, period, anchor) => request(path(v) + "/drives/report?period=" + period + "&anchor=" + enc(anchor)),
  vehicles: () => request(root),
  snapshot: (v) => request(path(v) + '/snapshot'),
  drives: (v, c) => request(path(v) + '/drives' + list(c)),
  driveStats: (v, days) => request(path(v) + '/drives/stats?days=' + days),
  drive: (v, id) => request(path(v) + '/drives/' + enc(id)),
  track: (v, id) => request(path(v) + '/drives/' + enc(id) + '/track'),
  charges: (v, c) => request(path(v) + '/charges' + list(c)),
  chargeStats: (v) => request(path(v) + '/charges/stats?months=6'),
  charge: (v, id) => request(path(v) + '/charges/' + enc(id)),
  curve: (v, id) => request(path(v) + '/charges/' + enc(id) + '/curve'),
  analysis: (v, query) => {
    const url = path(v) + '/analysis?section=' + query.section
    return request(query.section === 'consumption'
      ? url + '&start=' + enc(query.start) + '&endExclusive=' + enc(query.endExclusive)
      : url)
  },
}
export const demo = !import.meta.env.VITE_DATA_SOURCE || import.meta.env.VITE_DATA_SOURCE === 'mock'
export const source: Source = demo ? mockSource() : http
