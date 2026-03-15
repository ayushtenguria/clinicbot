import apiClient from './client'
import type { DashboardStats, AnalyticsResponse } from '../types'

export async function getDashboardStats(): Promise<DashboardStats> {
  const { data } = await apiClient.get<DashboardStats>('/api/v1/analytics/dashboard')
  return data
}

export async function getTrends(days: number = 30): Promise<AnalyticsResponse> {
  const { data } = await apiClient.get<AnalyticsResponse>('/api/v1/analytics/trends', {
    params: { days },
  })
  return data
}
