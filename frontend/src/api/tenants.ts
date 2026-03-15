import apiClient from './client'
import type { Tenant } from '../types'

export async function getTenant(id: string): Promise<Tenant> {
  const { data } = await apiClient.get<Tenant>(`/api/v1/tenants/${id}`)
  return data
}

export async function updateTenant(id: string, tenantData: Partial<Tenant>): Promise<Tenant> {
  const { data } = await apiClient.put<Tenant>(`/api/v1/tenants/${id}`, tenantData)
  return data
}
