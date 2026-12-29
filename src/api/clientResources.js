import request from '@/utils/request'

export const getClientResources = () => request({ url: '/client-resources' })
export const saveClientResources = data => request({ url: '/client-resources', method: 'put', data })

export const releaseStatus = () => request({ url: '/release-sync' })
export const checkRelease = () => request({ url: '/release-sync/check', method: 'post' })
export const syncRelease = () => request({ url: '/release-sync/sync', method: 'post' })
