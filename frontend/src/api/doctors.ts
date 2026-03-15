import apiClient from './client'
import type { Doctor, DoctorSchedule, DoctorBreak, PaginatedResponse, TimeSlot } from '../types'

export async function getDoctors(page = 1, pageSize = 20): Promise<PaginatedResponse<Doctor>> {
  const { data } = await apiClient.get<PaginatedResponse<Doctor>>('/api/v1/doctors', {
    params: { page, page_size: pageSize },
  })
  return data
}

export async function getDoctor(id: string): Promise<Doctor> {
  const { data } = await apiClient.get<Doctor>(`/api/v1/doctors/${id}`)
  return data
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function createDoctor(payload: Record<string, any>): Promise<Doctor> {
  const { data } = await apiClient.post<Doctor>('/api/v1/doctors', payload)
  return data
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function updateDoctor(id: string, payload: Record<string, any>): Promise<Doctor> {
  const { data } = await apiClient.put<Doctor>(`/api/v1/doctors/${id}`, payload)
  return data
}

export async function deleteDoctor(id: string): Promise<void> {
  await apiClient.delete(`/api/v1/doctors/${id}`)
}

export async function addSchedule(doctorId: string, schedule: Partial<DoctorSchedule>): Promise<DoctorSchedule> {
  const { data } = await apiClient.post<DoctorSchedule>(`/api/v1/doctors/${doctorId}/schedules`, schedule)
  return data
}

export async function addBreak(doctorId: string, breakData: Partial<DoctorBreak>): Promise<DoctorBreak> {
  const { data } = await apiClient.post<DoctorBreak>(`/api/v1/doctors/${doctorId}/breaks`, breakData)
  return data
}

export async function getAvailableSlots(doctorId: string, date: string): Promise<TimeSlot[]> {
  const { data } = await apiClient.get<TimeSlot[]>(`/api/v1/doctors/${doctorId}/slots`, {
    params: { date },
  })
  return data
}
