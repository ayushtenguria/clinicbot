import apiClient from './client'
import type { Patient, PaginatedResponse } from '../types'

interface PatientParams {
  page?: number
  page_size?: number
  search?: string
}

export async function getPatients(params?: PatientParams): Promise<PaginatedResponse<Patient>> {
  const { data } = await apiClient.get<PaginatedResponse<Patient>>('/api/v1/patients', { params })
  return data
}

export async function getPatient(id: string): Promise<Patient> {
  const { data } = await apiClient.get<Patient>(`/api/v1/patients/${id}`)
  return data
}

export async function createPatient(payload: Partial<Patient>): Promise<Patient> {
  const { data } = await apiClient.post<Patient>('/api/v1/patients', payload)
  return data
}

export async function updatePatient(id: string, payload: Partial<Patient>): Promise<Patient> {
  const { data } = await apiClient.put<Patient>(`/api/v1/patients/${id}`, payload)
  return data
}
