<template>
  <el-drawer v-model="visible" :title="t('details')" size="min(910px, 100%)" destroy-on-close
             append-to-body @closed="clear">
    <div class="detail">
      <code>{{ trace }}</code>
      <el-alert v-if="failed" :title="t('detailMissing')" type="warning" :closable="false">
        <el-button text @click="load">{{ t('retry') }}</el-button>
      </el-alert>
      <el-skeleton v-else-if="!pair" :rows="9" animated />
      <template v-else>
        <p class="hint">{{ t('clockHelp') }}</p>
        <div class="sides">
          <section v-for="role in ['viewer','host']" :key="role">
            <header>
              <h2>{{ t(role) }}</h2>
              <span v-if="pair[role]" :class="{warn: pair[role].report.issue}">{{ stateLabel(pair[role].report) }}</span>
            </header>
            <p v-if="!pair[role]" class="muted">{{ t('missing') }}</p>
            <template v-for="r in pair[role] ? [pair[role].report] : []" :key="r.role">
              <p class="system">{{ osNames[r.os] }} · {{ r.arch }} · {{ r.version }}</p>
              <dl>
                <dt>{{ t('firstSeen') }}</dt><dd>{{ clock(pair[role].first) }}</dd>
                <dt>{{ t('window') }}</dt><dd>{{ clock(pair[role].updated) }}</dd>
                <dt>{{ t('duration') }}</dt><dd>{{ seconds(r.duration_ms) }}</dd>
                <dt>{{ t('axis_nat') }}</dt><dd>{{ groupLabel('nat', r.nat) }}</dd>
                <dt>{{ t('axis_route') }}</dt><dd>{{ pathLabel(r.route) }}</dd>
                <dt>{{ t('splitState') }}</dt><dd>{{ splitState(r) }}</dd>
                <dt>{{ t('switch') }} / {{ t('fallbackCount') }}</dt><dd>{{ num(r.switches) }} / {{ num(r.fallbacks) }}</dd>
              </dl>
              <div class="subhead"><h3>{{ t('timeline') }}</h3><span>{{ t('elapsed') }}</span><span>{{ t('delta') }}</span></div>
              <ol>
                <li v-for="(step, index) in lines[role]" :key="step.key" :class="{milestone: milestones.has(step.key)}">
                  <span>{{ t('stage_' + step.key) }}</span><strong>{{ ms(step.at) }}</strong>
                  <small>{{ index ? '+' + ms(step.at - lines[role][index - 1].at) : empty }}</small>
                </li>
              </ol>
              <dl v-if="role === 'viewer'" class="highlights">
                <dt>{{ t('waiting') }}</dt><dd>{{ ms(duration(r.stages.login, r.stages.challenge)) }}</dd>
                <dt>{{ t('afterLogin') }}</dt><dd>{{ ms(duration(r.stages.painted, r.stages.login)) }}</dd>
              </dl>
              <h3>{{ t('route') }}</h3>
              <p v-if="!r.changes.length" class="muted">{{ t('noData') }}</p>
              <ul v-else>
                <li v-for="(step,i) in r.changes" :key="i">
                  <span>{{ t('cause_' + step.cause) }}</span><b>{{ pathLabel(step.path) }}</b><small>{{ ms(step.ms) }}</small>
                </li>
                <li v-if="r.changes.length <= r.switches"><span>…</span><b>{{ pathLabel(r.route) }}</b><small>{{ t('last') }}</small></li>
              </ul>
              <dl v-if="role === 'viewer'">
                <dt>{{ t('attempted') }}</dt><dd>{{ paths(r.attempted) }}</dd>
                <dt>{{ t('signalCount') }}</dt><dd>{{ num(r.offers) }} / {{ num(r.responses) }}</dd>
                <dt>{{ t('probeCount') }}</dt><dd>{{ num(r.probes) }} / {{ num(r.replies) }}</dd>
              </dl>
              <section v-if="r.schema === 2 && r.detail">
                <dl v-if="r.detail.health">
                  <template v-if="r.detail.health.true_color != null">
                    <dt>{{ t('true_color') }}</dt><dd>{{ t(r.detail.health.true_color ? 'color_on' : 'color_off') }}</dd>
                  </template>
                  <template v-if="r.detail.health.pixel_path">
                    <dt>{{ t('pixel_path') }}</dt><dd>{{ t('pixel_' + r.detail.health.pixel_path) }}</dd>
                  </template>
                  <template v-for="k in healthFields" :key="k">
                    <template v-if="r.detail.health[k] != null">
                      <dt>{{ t('age_' + k) }}</dt><dd>{{ ms(r.detail.health[k]) }}</dd>
                    </template>
                  </template>
                  <template v-if="r.detail.health.probes"><dt>{{ t('active_probes') }}</dt><dd>{{ num(r.detail.health.probes) }}</dd></template>
                </dl>
                <dl v-if="r.detail.end || r.detail.recovery || r.detail.reasons?.length">
                  <template v-if="r.detail.end"><dt>{{ t('end') }}</dt><dd>{{ t('end_' + r.detail.end) }}</dd></template>
                  <template v-if="r.detail.recovery">
                    <dt>{{ t('resume') }}</dt><dd>{{ t('resume_' + r.detail.recovery.result) }} · {{ r.detail.recovery.dials }} {{ t('dials') }} · {{ ms(r.detail.recovery.elapsed_ms) }}</dd>
                    <dt>{{ t('resume_frame') }}</dt><dd>{{ ms(r.detail.recovery.frame_ms) }}</dd>
                    <dt>{{ t('resume_change') }}</dt><dd>{{ ms(r.detail.recovery.changed_ms) }}</dd>
                  </template>
                  <template v-if="r.detail.reasons?.length">
                    <dt>{{ t('totals') }}</dt><dd><span v-for="item in r.detail.reasons" :key="item.stage">{{ t('media_' + item.stage) }} × {{ item.count }}　</span></dd>
                  </template>
                </dl>
                <template v-if="r.detail.continuity">
                  <h3>{{ t('continuity') }}</h3>
                  <dl>
                    <template v-for="key in ['fallback','last']" :key="key">
                      <template v-if="r.detail.continuity[key]">
                        <dt>{{ t('summary_' + key) }}</dt>
                        <dd>{{ summaryEvent(r.detail.continuity[key]) }}</dd>
                      </template>
                    </template>
                    <template v-if="r.detail.continuity.output">
                      <dt>{{ t('gpu_output') }}</dt><dd>{{ r.detail.continuity.output }}</dd>
                    </template>
                    <template v-if="r.detail.continuity.reads">
                      <dt>{{ t('read_slow') }}</dt><dd>{{ r.detail.continuity.slow }} / {{ r.detail.continuity.reads }}</dd>
                      <dt>{{ t('read_bins') }}</dt><dd>{{ ['b0','b1','b2','b3','b4'].map(k => r.detail.continuity[k]).join(' / ') }}</dd>
                      <dt>{{ t('read_worst') }}</dt><dd>{{ ['worst_us','work_us','convert_us','submit_us'].map(k => (r.detail.continuity[k] / 1000).toFixed(2)).join(' / ') }} ms</dd>
                    </template>
                  </dl>
                </template>
                <template v-if="r.detail.media?.length">
                  <h3>{{ t('media_events') }}</h3>
                  <table>
                    <thead><tr><th v-for="key in ['elapsed','attempt','path','stage','value']" :key="key">{{ t('media_' + key) }}</th></tr></thead>
                    <tbody><tr v-for="(event,i) in r.detail.media" :key="i">
                      <td>{{ ms(event.ms) }}</td><td>{{ event.attempt }}</td>
                      <td>{{ mediaPaths[event.family] || t('media_primary') }}</td>
                      <td>{{ t('media_' + event.stage) }}</td>
                      <td>{{ event.stage === 'relay_slot' ? num(event.value) : event.value ? ms(event.value) : empty }}</td>
                    </tr></tbody>
                  </table>
                  <p class="muted">{{ t('media_note') }}</p>
                </template>
                <template v-if="r.detail.privacy?.length">
                  <h3>{{ t('scope_privacy') }}</h3>
                  <table>
                    <thead><tr><th v-for="key in ['ms','mode','action','stage','result','cost']" :key="key">{{ t('p_' + key) }}</th></tr></thead>
                    <tbody><tr v-for="(event,i) in r.detail.privacy" :key="i">
                      <td>{{ ms(event.ms) }}</td>
                      <td v-for="k in ['mode','action','stage','result']" :key="k">{{ t('p_' + event[k]) }}</td>
                      <td>{{ event.result === 'pending' ? '—' : ms(event.cost) }}</td>
                    </tr></tbody>
                  </table>
                </template>
                <h3>{{ t('qualityWindows') }}</h3>
                <dl>
                  <template v-if="role === 'viewer'">
                    <dt>{{ t('access') }}</dt><dd>{{ r.detail.manual ? t('address') : 'ID' }}</dd>
                    <dt>{{ t('attemptLogin') }}</dt><dd>{{ num(r.detail.requests) }}</dd>
                    <dt>{{ t('prompt') }}</dt><dd>{{ ms(r.detail.prompt) }}</dd>
                    <dt>{{ t('lastRequest') }}</dt><dd>{{ ms(r.detail.last_request) }}</dd>
                    <dt>{{ t('relayWait') }}</dt><dd>{{ ms(duration(r.detail.selected,r.detail.ready)) }}</dd>
                  </template>
                  <template v-for="key in phaseKeys" :key="key">
                    <template v-if="r.detail[key] != null"><dt>{{ t(key) }}</dt><dd>{{ ms(r.detail[key]) }}</dd></template>
                  </template>
                  <dt>{{ t('physical') }}</dt><dd>{{ r.detail.physical ? t('observed') : empty }}</dd>
                  <dt>{{ t('splitEnd') }}</dt><dd>{{ ms(r.detail.split_end) }}</dd>
                </dl>
                <p class="muted">{{ t('sampleNote') }}</p>
                <div v-if="r.detail.windows.length" class="quality-history">
                  <table><thead><tr><th v-for="key in ['elapsed','route','axis_codec','pixel_path','target','ceiling','capacity','viewers','fps','rtt','queue','maxGap','longGap','bitrate',...(role === 'viewer' ? ['noFrameMs'] : ['dequeueMs','writeMs','pendingMs'])]" :key="key">{{ t(key) }}</th></tr></thead>
                    <tbody><tr v-for="w in r.detail.windows" :key="w.ms">
                      <td>{{ seconds(w.ms) }}</td><td>{{ pathLabel(w.path) }}{{ w.split ? ' + ' + t('active') : '' }}</td>
                      <td>{{ w.codec ? groupLabel('codec', w.codec) : t('notMeasured') }}</td>
                      <td>{{ w.pixel_path ? t('pixel_' + w.pixel_path) : t('notMeasured') }}</td>
                      <td v-for="key in ['target','ceiling','capacity','viewers','fps','rtt','queue','max_gap','stalls','kbps',...(role === 'viewer' ? ['no_frame_ms'] : ['dequeue_ms','write_ms','pending_ms'])]" :key="key">{{ num(w[key]) }}</td>
                    </tr></tbody>
                  </table>
                  <template v-if="r.detail.windows.some(w => w.playback)">
                    <h3>{{ t('playback') }}</h3>
                    <p class="muted">{{ t('playbackNote') }}</p>
                    <table>
                      <thead><tr><th>{{ t('elapsed') }}</th><th>{{ t('playMode') }}</th>
                        <th v-for="k in playbackKeys" :key="k">{{ t('play_' + k) }}</th>
                      </tr></thead>
                      <tbody><tr v-for="w in r.detail.windows.filter(w => w.playback)" :key="w.ms">
                        <td>{{ seconds(w.ms) }}</td><td>{{ w.playback.mixed ? t('mixedMode') : t('mode_' + w.playback.mode) }}</td>
                        <td v-for="k in playbackKeys" :key="k">{{ w.playback[k] ?? t('notMeasured') }}</td>
                      </tr></tbody>
                    </table>
                  </template>
                  <template v-if="r.detail.windows.some(w => w.playback?.output)">
                    <p class="muted">{{ t('timingNote') }}</p>
                    <table>
                      <thead><tr><th>{{ t('elapsed') }}</th><th>{{ t('outputKind') }}</th>
                        <th v-for="k in timingKeys" :key="k">{{ t(k) }}</th>
                      </tr></thead>
                      <tbody><tr v-for="w in r.detail.windows.filter(w => w.playback?.output)" :key="w.ms">
                        <td>{{ seconds(w.ms) }}</td><td>{{ t('out_' + w.playback.output) }}</td>
                        <td v-for="k in timingKeys" :key="k">{{ w.playback[k] ?? t('notMeasured') }}</td>
                      </tr></tbody>
                    </table>
                  </template>
                  <table v-if="r.detail.windows.some(w => w.pipeline)">
                    <thead><tr><th v-for="key in ['elapsed','axis_capture','axis_acceleration','frameSamples','pipelineChanges','grabTime','convertTime','encodeTime']" :key="key">{{ t(key) }}</th></tr></thead>
                    <tbody><tr v-for="w in r.detail.windows.filter(w => w.pipeline)" :key="w.ms">
                      <td>{{ seconds(w.ms) }}</td><td>{{ groupLabel('capture', w.pipeline.method) }}</td>
                      <td>{{ groupLabel('acceleration', w.pipeline.accel) }}</td>
                      <td>{{ w.pipeline.frames }}</td><td>{{ w.pipeline.changes }}</td>
                      <td v-for="key in ['grab_us','convert_us','encode_us']" :key="key">{{ (w.pipeline[key] / 1000).toFixed(2) }}</td>
                    </tr></tbody>
                  </table>
                  <table v-if="r.detail.windows.some(w => w.pipeline?.tails_ms)">
                    <thead><tr><th>{{ t('elapsed') }}</th><th v-for="k in ['grabTail','convertTail','encodeTail']" :key="k">{{ t(k) }}</th></tr></thead>
                    <tbody><tr v-for="w in r.detail.windows.filter(w => w.pipeline?.tails_ms)" :key="w.ms">
                      <td>{{ seconds(w.ms) }}</td>
                      <td v-for="(values, i) in w.pipeline.tails_ms" :key="i">{{ values.join(' / ') }}</td>
                    </tr></tbody>
                  </table>
                  <template v-if="r.detail.windows.some(w => w.game)">
                    <h3>{{ t('gameStream') }}</h3>
                    <p class="hint">{{ t('snapshot') }}</p>
                    <table>
                      <thead><tr><th>{{ t('elapsed') }}</th><th v-for="key in gameKeys" :key="key">{{ t('game_' + key) }}</th><th>{{ t('gameCause') }}</th></tr></thead>
                      <tbody><tr v-for="w in r.detail.windows.filter(w => w.game)" :key="w.ms">
                        <td>{{ seconds(w.ms) }}</td>
                        <td v-for="key in gameKeys" :key="key">{{ key === 'applied' && w.game[key] === 0 ? t('noApplied') : (w.game[key] ?? t('notMeasured')) }}</td>
                        <td>{{ t('cause_' + w.game.reason) }}</td>
                      </tr></tbody>
                    </table>
                  </template>
                </div>
              </section>
              <h3>{{ t('performance') }}</h3>
              <dl>
                <dt>{{ t('axis_codec') }}</dt><dd>{{ groupLabel('codec', r.codec) }}</dd>
                <template v-if="role === 'host'">
                  <dt>{{ t('axis_capture') }}</dt><dd>{{ groupLabel('capture', r.capture) }}</dd>
                  <dt>{{ t('axis_encoder') }}</dt><dd>{{ groupLabel('encoder', r.encoder) }}</dd>
                  <dt>{{ t('axis_acceleration') }}</dt><dd>{{ groupLabel('acceleration', r.acceleration) }}</dd>
                  <dt>{{ t('encodeAvg') }}</dt><dd>{{ ms(duration(r.stages.encoded, r.stages.capture)) }}</dd>
                </template>
                <template v-else>
                  <dt>{{ t('samples') }}</dt><dd>{{ num(r.samples) }}</dd>
                  <dt>{{ t('fps') }}</dt><dd>{{ num(r.fps, ' FPS') }}</dd>
                  <dt>{{ t('bitrate') }}</dt><dd>{{ num(r.kbps, ' kb/s') }}</dd>
                  <dt>{{ t('loss') }}</dt><dd>{{ loss(r.loss_permille) }}</dd>
                  <dt>{{ t('queue') }}</dt><dd>{{ num(r.queue_peak) }}</dd>
                </template>
                <dt>{{ t('rtt') }}</dt><dd>{{ ms(r.rtt_ms) }}</dd>
                <dt>{{ t('jitter') }}</dt><dd>{{ ms(r.jitter_ms) }}</dd>
              </dl>
              <h3>{{ t('flags') }}</h3>
              <div class="flags">
                <span v-for="f in flags" :key="f" :class="{yes:featureOn(r.flags, f)}">
                  <b>{{ featureOn(r.flags, f) ? '✓' : '–' }}</b>{{ t('flag_' + f) }}
                </span>
              </div>
            </template>
          </section>
        </div>
        <p class="hint">{{ t('probeHelp') }} {{ t('performanceHelp') }}</p>
      </template>
    </div>
  </el-drawer>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { getSession } from '@/api/diagnostics'
import { t, groupLabel, pathLabel as label, stateLabel } from './labels'
const pathLabel = key => key === 'tcp4' && pair.value?.viewer?.report?.schema !== 2 ? 'TCP' : label(key)
import { empty, featureOn, flags, timeline, duration, osNames, ms, num, seconds, loss, clock } from './format.mjs'

const props = defineProps({ trace: { type: String, required: true } })
const visible = defineModel({ type: Boolean, required: true })
const pair = ref(null)
const failed = ref(false)
const phaseKeys = ['quic_answer_ms', 'authenticated_ms', 'prepared_ms', 'ready_ms']
const healthFields = ['control_ms', 'capture_ms', 'encode_ms', 'encode_gap_ms', 'receive_ms', 'decode_ms', 'submit_ms', 'paint_ms']
const mediaPaths = { 4: 'QUIC/v4', 6: 'QUIC/v6', 10: 'TLS Relay', 11: 'QUIC Relay' }
const timingKeys = ['init_ms', 'work_ms', 'convert_ms', 'callback_ms', 'submit_gap_ms', 'late', 'no_output', 'failures', 'queue_p95', 'work_p95', 'convert_p95', 'submit_p95', 'gap_p95', 'display_resets', 'render_resets', 'format_resets']
const summaryEvent = e => [ms(e.ms), '#' + e.attempt, t('media_' + e.stage), e.value ? ms(e.value) : ''].join(' ')
const playbackKeys = ['received', 'decoded', 'submitted', 'skipped', 'wait_ms', 'decode_ms', 'media_rtt']
const gameKeys = ['target', 'budget', 'applied', 'output', 'received', 'decoded', 'submitted', 'presented', 'gap', 'queue', 'write', 'skipped', 'peak_bytes', 'key_bytes']
const milestones = new Set(['transport', 'login', 'encoded', 'painted'])
const lines = computed(() => Object.fromEntries(['viewer', 'host'].map(role => [
  role, pair.value?.[role] ? timeline(pair.value[role].report) : [],
])))
const paths = bits => ['TCP', 'UDP', 'IPv6', 'WebRTC', 'QUIC / IPv6']
  .filter((_, i) => bits & (1 << i)).join(' · ') || empty
function splitState(r) {
  if (r.split_active) return t('active')
  if (r.stages.split != null) return t(r.detail?.split_end == null ? 'wasActive' : 'splitEnded')
  return t(r.stages.requested != null ? 'requested' : 'unseen')
}
let pending = 0
function clear() {
  if (visible.value) return
  pending++
  pair.value = null
}
async function load() {
  if (!visible.value || !props.trace) return
  const id = ++pending
  pair.value = null
  failed.value = false
  try {
    const { data } = await getSession(props.trace)
    if (id === pending && visible.value) pair.value = data
  } catch {
    if (id === pending) failed.value = true
  }
}
watch([visible, () => props.trace], load)
</script>

<style scoped lang="scss">
.detail {
  --signal: #08796c;
  color: var(--app-text); font-size: 13px; line-height: 1.55; font-variant-numeric: tabular-nums;
}
:global(html.dark .detail) { --signal: #65d6bf; }
code { font: 12px var(--app-font-mono); overflow-wrap: anywhere; color: var(--app-text-secondary); }
.hint { font-size: 12px; color: var(--app-text-secondary); margin: 12px 0; }
.sides { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
section { min-width: 0; border: 1px solid var(--app-border); border-radius: var(--app-radius); padding: 17px; }
header { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
h2, h3, p { margin: 0; }
h2 { font-size: 16px; font-weight: 600; }
h3 { font-size: 14px; margin: 16px 0 10px; border-top: 1px solid var(--app-border); padding-top: 14px; }
.system, .muted { color: var(--app-text-muted); margin: 6px 0 14px; }
.warn { color: var(--el-color-danger); }
dl { margin: 8px 0 0; display: grid; grid-template-columns: minmax(0,1fr) minmax(0,1fr); gap: 6px 8px; }
dt { color: var(--app-text-secondary); }
dd { text-align: right; margin: 0; overflow-wrap: anywhere; }
ol, ul { list-style: none; margin: 0; padding: 0; }
li, .subhead { display: grid; grid-template-columns: minmax(0,1fr) minmax(72px, auto) minmax(70px, auto); gap: 6px; align-items: center; }
li { padding: 5px 0; overflow-wrap: anywhere; }
.subhead { margin: 16px 0 8px; padding-top: 14px; border-top: 1px solid var(--app-border); }
.subhead h3 { margin: 0; padding-top: 0; border: 0; }
li small, .subhead span { color: var(--app-text-muted); font-size: 12px; text-align: right; }
strong, b { text-align: right; font-weight: 500; }
ol {
  li { position: relative; padding-left: 16px; }
  li::before { content: ''; position: absolute; top: 0; bottom: 0; left: 4px; width: 1px; background: var(--app-border-strong); }
  li::after { content: ''; position: absolute; left: 1px; width: 7px; height: 7px; background: var(--app-border-strong); border-radius: 50%; }
  li:first-child::before { top: 50%; }
  li:last-child::before { bottom: 50%; }
  .milestone { color: var(--signal); font-weight: 600; }
  .milestone::after { background: var(--signal); }
}
.highlights { background: var(--app-surface-muted); padding: 10px 12px; border-radius: 6px; }
.flags { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 7px; color: var(--app-text-muted); }
.flags span { display: flex; align-items: baseline; gap: 6px; }
.flags b { width: 12px; text-align: center; }
.yes { color: var(--app-text); b { color: var(--signal); } }
@media (max-width: 760px) {
  .sides { grid-template-columns: minmax(0,1fr); }
  section { padding: 12px; }
}
</style>

<style scoped>
.quality-history { overflow:auto; max-height:18rem; margin-bottom:1rem; }
.quality-history table { white-space:nowrap; font-variant-numeric:tabular-nums; width:100%; }
.quality-history th,.quality-history td { padding:5px 9px; text-align:right; border-bottom:1px solid var(--el-border-color-lighter); }
.quality-history th { position:sticky; top:0; background:var(--el-bg-color); }
</style>
