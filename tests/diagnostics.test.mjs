import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { rate, ms, avg, clock, featureOn, timeline, duration, trend, groups, loss, direct } from '../src/views/diagnostics/format.mjs'

test('missing values are different from zero delay and zero loss', () => {
  assert.equal(rate(1, 0), '—')
  assert.equal(rate(0, 2), '0.0%')
  assert.equal(ms(0), '0 ms')
  assert.equal(ms(null), '—')
  assert.equal(avg({ count: 0, sum: 40 }), null)
  assert.equal(loss(15), '1.5%')
  assert.equal(loss(null), '—')
  assert.equal(clock(0), '01-01 08:00:00')
})

test('sort asynchronous events and never infer times for missing stages', () => {
  assert.deepEqual(timeline({ stages: { login: 35, split: 55, received: 41, decoded: null, offer: 0 } })
    .map(x => x.key), ['offer', 'login', 'received', 'split'])
  assert.equal(duration(55, 35), 20)
  assert.equal(duration(35, 55), null)
  assert.equal(duration(null, null), null)
})

test('six enabled, one opt-in and role-aware ranking', () => {
  assert.ok(featureOn(63, 'backup'))
  assert.ok(!featureOn(63, 'webrtc'))
  assert.ok(featureOn(127, 'webrtc'))
  assert.ok(direct('quic6'))
  assert.ok(!direct('quic_relay'))
  const summary = { groups: { capture: { gdi: { hosts: 2 }, dxgi: { hosts: 7 } } } }
  assert.equal(groups(summary, 'capture')[0].key, 'dxgi')
})

test('direct, relayed and other attempts are disjoint', () => {
  const [one] = trend({ trend: { '2026-01-01': { attempts: 100, direct: 60, relayed: 30 } } })
  assert.equal(one.directHeight, 60)
  assert.equal(one.relayHeight, 30)
  assert.equal(one.restHeight, 10)
  assert.deepEqual(trend(null), [])
})

test('playback timing and game status labels', () => {
  for (const lang of ['en', 'zh_CN']) {
    const labels = JSON.parse(readFileSync(new URL('../src/utils/i18n/' + lang + '.json', import.meta.url)))
    for (const name of ['play_wait_ms', 'play_decode_ms', 'play_media_rtt', 'mode_paced_hw', 'mode_paced_sw', 'mode_resolution', 'mode_limit']) {
      assert.ok(labels['Diag_' + name].One)
    }
  }
})
