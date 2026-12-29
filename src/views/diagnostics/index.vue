<template>
  <div class="diagnostics">
    <div class="diag-toolbar">
      <div class="filters">
        <el-radio-group v-model="filters.days" :aria-label="t('range')">
          <el-radio-button v-for="n in [1, 7, 14, 30, 90]" :key="n" :value="n">{{ t('day_' + n) }}</el-radio-button>
        </el-radio-group>
        <el-select v-model="filters.os" :aria-label="t('allOs')" :placeholder="t('allOs')" :empty-values="[null, undefined]" class="platform-select">
          <el-option :label="t('allOs')" value="" />
          <el-option v-for="(label, key) in osNames" :key="key" :value="key" :label="label" />
        </el-select>
        <el-select v-model="filters.version" :aria-label="t('allVersions')" :placeholder="t('allVersions')" :empty-values="[null, undefined]" class="platform-select">
          <el-option :label="t('allVersions')" value="" />
          <el-option v-for="item in versions" :key="item" :value="item" :label="item" />
        </el-select>
      </div>
      <el-button :loading="loading" :aria-label="t('refresh')" @click="load"><el-icon-refresh /><span class="refresh-label">{{ t('refresh') }}</span></el-button>
    </div>

    <el-alert v-if="failed" :title="t('error')" type="error" :closable="false">
      <el-button text @click="load">{{ t('retry') }}</el-button>
    </el-alert>
    <el-skeleton v-else-if="!summary" :rows="6" animated class="panel" />
    <div v-else-if="!total.attempts && !total.hosts" class="panel blank">
      <el-icon-data-analysis />
      <h2>{{ t('noReports') }}</h2><p>{{ t('noReportsDetail') }}</p>
    </div>
    <template v-else>
      <section class="panel overview">
        <div class="numbers">
          <div v-for="k in kpis" :key="k.title">
            <span>{{ t(k.title) }}</span>
            <strong>{{ k.value }}</strong>
            <small>{{ k.caption }}</small>
          </div>
        </div>
        <div class="chart-grid">
          <div class="trends">
            <div class="heading">
              <h2>{{ t('trend') }}</h2>
              <div class="legend">
                <span v-for="key in ['direct', 'relay', 'other']" :key="key"><i :class="key" />{{ t(key) }}</span>
              </div>
            </div>
            <div v-if="total.attempts" class="plot" :class="{dense: filters.days > 14, compact: filters.days > 7}">
              <div v-for="day in days" :key="day.key" class="column">
                <el-tooltip :show-after="100" placement="top">
                  <template #content>
                    <strong>{{ day.key }}</strong>
                    <div>{{ t('attempts') }} · {{ num(day.attempts) }}</div>
                    <div>{{ t('direct') }} · {{ num(day.direct) }}</div>
                    <div>{{ t('relay') }} · {{ num(day.relayed) }}</div>
                    <div>{{ t('initialDirect') }} · {{ rate(day.direct, day.authenticated) }}</div>
                  </template>
                  <div class="bar" tabindex="0" :aria-label="day.key + ' · ' + t('attempts') + ' ' + day.attempts">
                    <small v-if="filters.days <= 14 && day.attempts">{{ num(day.attempts) }}</small>
                    <i class="other" :style="{height: day.restHeight + '%'}" />
                    <i class="relay" :style="{height: day.relayHeight + '%'}" />
                    <i class="direct" :style="{height: day.directHeight + '%'}" />
                  </div>
                </el-tooltip>
                <span v-if="day.label">{{ day.key.slice(5) }}</span>
              </div>
            </div>
            <p v-else class="placeholder">{{ t('trendEmpty') }}</p>
            <p class="note">{{ t('perViewer') }}</p>
          </div>
          <div class="timing">
            <div class="heading"><h2>{{ t('timing') }}</h2><span>{{ t('samples') }}</span><span>P50</span><span>P95</span></div>
            <div v-for="item in timings" :key="item.key" class="time-row">
              <span>{{ t('stage_' + item.key) }}</span><span>{{ num(item.count) }}</span>
              <span>{{ ms(item.p50) }}</span><span>{{ ms(item.p95) }}</span>
              <i :style="{width: item.width + '%'}" />
            </div>
            <p class="note">{{ t('timingHelp') }}</p>
          </div>
        </div>
      </section>

      <section class="panel comparison">
        <div class="heading">
          <h2>{{ t('analysis') }}</h2>
          <el-select v-model="axis" :aria-label="t('analysis')" class="axis-select">
            <el-option v-for="key in axes" :key="key" :value="key" :label="t('axis_' + key)" />
          </el-select>
        </div>
        <div v-if="comparison.length" class="table-wrap">
          <table>
            <thead><tr>
              <th>{{ t('axis_' + axis) }}</th>
              <th>{{ t(hostAxis ? 'hostCount' : 'attempts') }}</th>
              <template v-if="hostAxis">
                <th>{{ t('samples') }}</th><th>{{ t('encodeAvg') }}</th>
              </template>
              <template v-else>
                <th v-for="key in ['success', 'initialDirect', 'afterLogin', 'fps', 'rtt', 'loss', 'split', 'fallback']" :key="key">{{ t(key) }}</th>
              </template>
            </tr></thead>
            <tbody>
              <tr v-for="group in comparison" :key="group.key">
                <th>{{ groupLabel(axis, group.key) }}</th>
                <td>{{ num(hostAxis ? group.hosts : group.attempts) }}</td>
                <template v-if="hostAxis">
                  <td>{{ num(group.encode.count) }}</td><td>{{ msAvg(group.encode) }}</td>
                </template>
                <template v-else>
                  <td>{{ rate(group.authenticated, group.attempts) }}</td>
                  <td>{{ rate(group.direct, group.authenticated) }}</td>
                  <td>{{ msAvg(group.after_login) }}</td><td>{{ num(avg(group.fps), '', 1) }}</td>
                  <td>{{ msAvg(group.rtt) }}</td><td>{{ loss(avg(group.loss)) }}</td>
                  <td>{{ num(group.split) }}</td><td>{{ num(group.fallback) }}</td>
                </template>
              </tr>
            </tbody>
          </table>
        </div>
        <p v-else class="placeholder">{{ t('noData') }}</p>
        <p class="note" v-if="hostAxis || axis === 'flags'">{{ t(hostAxis ? 'hostHelp' : 'flagsHelp') }}</p>
        <div v-else class="small-stats">
          <span>{{ t('signalCount') }} <b>{{ num(total.offers) }} / {{ num(total.responses) }}</b></span>
          <span>{{ t('probeCount') }} <b>{{ num(total.probes) }} / {{ num(total.replies) }}</b>
            <el-tooltip :content="t('probeHelp')" placement="top" popper-class="diag-tip"><el-icon-question-filled tabindex="0" :aria-label="t('probeHelp')" /></el-tooltip>
          </span>
          <span>{{ t('switch') }} <b>{{ num(total.switched) }}</b></span>
          <span>{{ t('fallback') }} <b>{{ num(total.fallback) }}</b></span>
        </div>
      </section>

      <section class="panel sessions">
        <div class="heading">
          <h2>{{ t('sessions') }}</h2>
          <div class="filters">
            <el-select v-model="query.scope" :aria-label="t('scope_all')" :placeholder="t('scope_all')" :empty-values="[null, undefined]" class="session-select">
              <el-option v-for="key in scopes" :key="key" :value="key === 'all' ? '' : key" :label="t('scope_' + key)" />
            </el-select>
            <template v-if="query.scope === 'privacy'">
              <el-select v-for="field in ['mode','stage']" :key="field" v-model="query[field]" clearable
                :aria-label="t('p_' + field)" :placeholder="t('p_' + field)" class="session-select">
                <el-option v-for="k in privacyOptions[field]" :key="k" :value="k" :label="t('p_' + k)" />
              </el-select>
            </template>
            <el-select v-model="query.route" :aria-label="t('allRoutes')" :placeholder="t('allRoutes')" :empty-values="[null, undefined]" class="session-select">
              <el-option :label="t('allRoutes')" value="" />
              <el-option v-for="(label, key) in routeKeys" :key="key" :value="key" :label="label" />
              <el-option :label="t('unknown')" value="unknown" />
            </el-select>
            <el-select v-model="query.issue" :aria-label="t('allIssues')" :placeholder="t('allIssues')" :empty-values="[null, undefined]" class="session-select">
              <el-option :label="t('allIssues')" value="" />
              <el-option v-for="key in issues" :key="key" :value="key" :label="t('issue_' + key)" />
            </el-select>
          </div>
        </div>
        <p class="note session-note">{{ t('sessionHelp') }}</p>
        <template v-if="query.scope === 'privacy' && privacyGroups.length">
          <h3>{{ t('p_rate') }} · {{ privacyRate }}</h3>
          <small>{{ t('p_note') }}</small>
          <div class="table-wrap">
            <table>
              <thead><tr><th v-for="k in [...privacyColumns,'count']" :key="k">{{ t('p_' + k) }}</th></tr></thead>
              <tbody><tr v-for="(g,i) in privacyGroups" :key="i">
                <td v-for="k in privacyColumns" :key="k">{{ t('p_' + g[k]) }}</td><td>{{ num(g.count) }}</td>
              </tr></tbody>
            </table>
          </div>
        </template>
        <el-alert v-if="listFailed" :title="t('error')" type="error" :closable="false">
          <el-button text @click="list()">{{ t('retry') }}</el-button>
        </el-alert>
        <div v-else v-loading="listing" class="table-wrap">
          <table v-if="rows.length" class="log">
            <thead>
              <tr><th v-for="key in ['firstSeen', 'device', 'route', 'painted', 'rtt', 'duration', 'status', 'details']" :key="key">{{ t(key) }}</th></tr>
            </thead>
            <tbody>
              <tr v-for="row in rows" :key="row.trace" @click="open(row)">
                <th>{{ clock(row.first) }}<small>{{ row.trace.slice(0, 8) }} · {{ t(row.paired ? 'pair' : row.role) }}</small></th>
                <td>{{ osNames[row.os] }}<small>{{ row.version }}</small></td>
                <td><span class="path"><i :class="direct(row.initial) ? 'direct' : row.initial === 'unknown' ? 'other' : 'relay'" />{{ pathLabel(row.initial) }}</span>
                  <small v-if="row.initial !== row.route">→ {{ pathLabel(row.route) }}</small>
                  <small v-else-if="row.fallbacks">{{ t('fallback') }} × {{ row.fallbacks }}</small>
                  <small v-else-if="row.split">{{ t('split') }}</small>
                </td>
                <td>{{ ms(row.frame) }}</td><td>{{ ms(row.rtt_ms) }}</td><td>{{ seconds(row.duration_ms) }}</td>
                <td><span :class="{warning: row.issue}">{{ stateLabel(row) }}</span></td>
                <td><el-button text @click.stop="open(row)" :aria-label="t('show') + ' ' + row.trace.slice(0, 8)">{{ t('show') }}<el-icon-arrow-right /></el-button></td>
              </tr>
            </tbody>
          </table>
          <p v-else class="placeholder">{{ listing ? '…' : t('noMatching') }}</p>
        </div>
        <div v-if="next && !listFailed" class="load-more"><el-button @click="list(next)" :loading="listing">{{ t('more') }}</el-button></div>
      </section>
    </template>
    <footer>
      <span>{{ t('range') }} {{ t('misleading') }}</span>
      <span v-if="summary">{{ t('updated') }} {{ clock(summary.generated, false) }}</span>
    </footer>
    <SessionDetail v-model="drawer" :trace="trace" />
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { getOverview, getSessions } from '@/api/diagnostics'
import { t, groupLabel, pathLabel, stateLabel } from './labels'
import {
  osNames, routeKeys, scopes, axes, issues, metrics, hostAxes, direct, num,
  avg, rate, ms, msAvg, loss, seconds, clock, groups, trend,
} from './format.mjs'
import SessionDetail from './SessionDetail.vue'

const filters = reactive({ days: 7, version: '', os: '' })
const query = reactive({ scope: '', route: '', issue: '', mode: '', stage: '' })
const privacyOptions = {
  mode: ['1','2','0'],
  stage: ['request','permission','prepare','activate','capture','restore','driver','component','service','display'],
}
const privacyColumns = ['mode','action','stage','result']
const privacyGroups = ref([])
const privacyRate = computed(() => {
  let ok = 0, total = 0
  for (const g of privacyGroups.value) {
    if (g.action !== 'on' || ['cancelled','pending'].includes(g.result)) continue
    total += g.count
    if (g.result === 'ok') ok += g.count
  }
  return total ? ((100 * ok / total).toFixed(1) + '% (' + ok + '/' + total + ')') : '—'
})
const summary = ref(null)
const versions = ref([])
const rows = ref([])
const next = ref(0)
const drawer = ref(false)
const trace = ref('')
const axis = ref('initial')
const loading = ref(true)
const failed = ref(false)
const listing = ref(false)
const listFailed = ref(false)
let overviewRequest = 0
let listRequest = 0

const total = computed(() => summary.value?.total || {})
const days = computed(() => trend(summary.value))
const hostAxis = computed(() => hostAxes.has(axis.value))
const comparison = computed(() => groups(summary.value, axis.value))
const kpis = computed(() => {
  const v = total.value
  const times = summary.value?.timing || {}
  return [
    { title: 'attempts', value: num(v.attempts), caption: t('hostSamples') + ' ' + num(v.hosts) },
    { title: 'success', value: rate(v.authenticated, v.attempts), caption: num(v.authenticated) + ' / ' + num(v.attempts) },
    { title: 'initialDirect', value: rate(v.direct, v.authenticated), caption: t('finalDirect') + ' ' + rate(v.final_direct, v.authenticated) },
    { title: 'firstMedian', value: ms(times.first_frame?.p50), caption: t('exAuth') + ' ' + ms(times.without_auth?.p50) },
  ]
})
const timings = computed(() => {
  const values = summary.value?.timing || {}
  const max = Math.max(1, ...metrics.map(k => values[k]?.p95 || 0))
  return metrics.map(key => ({ key, ...values[key], width: 100 * (values[key]?.p95 || 0) / max }))
})

async function list(before = 0) {
  const id = ++listRequest
  listing.value = true
  listFailed.value = false
  if (!before) { rows.value = []; privacyGroups.value = []; next.value = 0 }
  try {
    const { data } = await getSessions({ ...filters, ...query, before })
    if (id !== listRequest) return
    if (!before) privacyGroups.value = data.privacy || []
    const known = new Set(rows.value.map(r => r.trace))
    rows.value.push(...data.items.filter(r => !known.has(r.trace)))
    next.value = data.next
  } catch {
    if (id === listRequest) listFailed.value = true
  } finally {
    if (id === listRequest) listing.value = false
  }
}

async function load() {
  const id = ++overviewRequest
  loading.value = true
  failed.value = false
  list()
  try {
    const { data } = await getOverview({ ...filters })
    if (id !== overviewRequest) return
    versions.value = data.versions
    summary.value = data
  } catch {
    if (id === overviewRequest) failed.value = true
  } finally {
    if (id === overviewRequest) loading.value = false
  }
}

function open(row) {
  trace.value = row.trace
  drawer.value = true
}

watch(filters, () => { summary.value = null; load() })
watch(query, () => list())
onMounted(load)
onBeforeUnmount(() => { ++listRequest; ++overviewRequest })
</script>

<style scoped lang="scss" src="./dashboard.scss"></style>
