import { T } from '@/utils/i18n'
import { osNames, routeKeys } from './format.mjs'

export const t = key => T('Diag_' + key)
export const pathLabel = key => routeKeys[key] || t('unknown')
export const groupLabel = (axis, key) => {
  if (axis === 'route' || axis === 'initial') return pathLabel(key)
  if (axis === 'nat') return t('nat_' + key)
  if (axis === 'flags') return t('flag_' + key)
  if (axis === 'issue') return t('issue_' + key)
  if (axis === 'os') return osNames[key] || key
  if (['unknown', 'hardware', 'software'].includes(key)) return t(key)
  return key.toUpperCase()
}
export const stateLabel = r => r.issue ? t('issue_' + r.issue) : t('state_' + r.state)
