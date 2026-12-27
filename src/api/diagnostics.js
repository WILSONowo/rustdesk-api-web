import request from '@/utils/request'

export const getOverview = params => request({ url: '/diagnostics/overview', params })
export const getSessions = params => request({ url: '/diagnostics/sessions', params })
export const getSession = trace => request({
  url: '/diagnostics/detail', method: 'post', data: { trace },
})
