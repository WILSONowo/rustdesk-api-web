// Presentation only. Keep missing measurements distinct from a real zero.
export const empty = '—'
export const routeKeys = {
  tcp: 'TCP', tcp6: 'TCP / IPv6', tcp4: 'TCP / IPv4', udp4: 'KCP / IPv4', udp6: 'KCP / IPv6',
  quic4: 'QUIC / IPv4', quic6: 'QUIC / IPv6',
  webrtc4: 'WebRTC / IPv4', webrtc6: 'WebRTC / IPv6',
  ws: 'WebSocket', relay: 'Relay', quic_relay: 'QUIC Relay', tls_relay: 'TLS Relay',
}
export const osNames = { android: 'Android', linux: 'Linux', windows: 'Windows' }
export const flags = ['adaptive', 'tcp', 'udp', 'ipv6', 'quic_relay', 'backup', 'webrtc', 'proxy', 'disable_udp', 'fixed_relay', 'force_relay']
export const issues = ['timeout', 'authorization', 'no_frame', 'transport', 'canceled', 'offline', 'handshake', 'signal', 'reset']
export const axes = ['initial', 'route', 'nat', 'version', 'os', 'codec', 'issue', 'flags', 'encoder', 'capture', 'acceleration']
export const scopes = ['all', 'issues', 'failed', 'direct', 'relay', 'paired', 'host', 'privacy']
export const metrics = ['signal', 'transport', 'secure', 'authorization', 'encode', 'receive', 'decode', 'paint']
export const hostAxes = new Set(['capture', 'encoder', 'acceleration'])
export const stages = ['observed4', 'observed6', 'offer', 'signal', 'probed', 'replied', 'transport',
  'secure', 'challenge', 'credentials', 'login', 'requested', 'split', 'capture', 'encoded',
  'received', 'decoded', 'submitted', 'painted']
export const direct = key => /^(tcp[46]?|quic[46]|udp[46]|webrtc[46])$/.test(key)
export const num = (value, suffix = '', precision = 0) => Number.isFinite(value)
  ? value.toLocaleString('en-US', { maximumFractionDigits: precision }) + suffix : empty
export const avg = stat => stat?.count > 0 ? stat.sum / stat.count : null
export const rate = (n, d) => d > 0 && Number.isFinite(n) ? (100 * n / d).toFixed(1) + '%' : empty
export const ms = value => num(value, ' ms')
export const msAvg = stat => ms(avg(stat))
export const seconds = value => Number.isFinite(value) ? num(value / 1000, ' s', 2) : empty
export const loss = value => Number.isFinite(value) ? num(value / 10, '%', 1) : empty
export function clock(epoch, date = true) {
  if (!Number.isFinite(epoch)) return empty
  // The server's day buckets use UTC+8. Keep the same calendar on all clients.
  const raw = new Date((epoch + 28800) * 1000).toISOString()
  return raw.slice(date ? 5 : 11, 19).replace('T', ' ')
}
export const duration = (end, start) =>
  Number.isFinite(start) && Number.isFinite(end) && end >= start ? end - start : null
export function timeline(report) {
  return stages.filter(key => Number.isFinite(report.stages[key]))
    .map(key => ({ key, at: report.stages[key] })).sort((a, b) => a.at - b.at)
}
export const featureOn = (bits, key) => flags.includes(key) && !!(bits & (1 << flags.indexOf(key)))
export function groups(summary, axis) {
  const count = hostAxes.has(axis) ? 'hosts' : 'attempts'
  return Object.entries(summary?.groups?.[axis] || {})
    .map(([key, values]) => ({ key, ...values }))
    .sort((a, b) => b[count] - a[count] || a.key.localeCompare(b.key))
}
export function trend(summary) {
  const entries = Object.entries(summary?.trend || {}).sort(([a], [b]) => a.localeCompare(b))
  const max = Math.max(1, ...entries.map(([, values]) => values.attempts))
  return entries.map(([key, v], i) => ({
    key, ...v,
    // Every segment is a disjoint set. The remainder can include early failures.
    directHeight: 100 * v.direct / max,
    relayHeight: 100 * v.relayed / max,
    restHeight: 100 * Math.max(0, v.attempts - v.direct - v.relayed) / max,
    label: entries.length <= 7 || i === 0 || i === entries.length - 1 ||
      (i % Math.ceil(entries.length / 5) === 0 && entries.length - i > Math.ceil(entries.length / 9))
  }))
}
