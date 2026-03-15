import apiClient from './client'
import type { Appointment, CalendarEvent, PaginatedResponse } from '../types'

interface AppointmentParams {
  page?: number
  page_size?: number
  status?: string
  doctor_id?: string
  date?: string
}

export async function getAppointments(params?: AppointmentParams): Promise<PaginatedResponse<Appointment>> {
  const { data } = await apiClient.get<PaginatedResponse<Appointment>>('/api/v1/appointments', { params })
  return data
}

export async function createAppointment(payload: Partial<Appointment>): Promise<Appointment> {
  const { data } = await apiClient.post<Appointment>('/api/v1/appointments', payload)
  return data
}

export async function updateAppointment(id: string, payload: Partial<Appointment>): Promise<Appointment> {
  const { data } = await apiClient.put<Appointment>(`/api/v1/appointments/${id}`, payload)
  return data
}

export async function getCalendarEvents(startDate: string, endDate: string, doctorId?: string): Promise<CalendarEvent[]> {
  const { data } = await apiClient.get<CalendarEvent[]>('/api/v1/appointments/calendar/events', {
    params: { start_date: startDate, end_date: endDate, ...(doctorId ? { doctor_id: doctorId } : {}) },
  })
  return data
}

export async function updateStatus(id: string, status: Appointment['status']): Promise<Appointment> {
  const { data } = await apiClient.patch<Appointment>(`/api/v1/appointments/${id}/status`, { status })
  return data
}

export async function cancelAppointment(id: string, reason?: string): Promise<Appointment> {
  const { data } = await apiClient.post<Appointment>(`/api/v1/appointments/${id}/cancel`, { cancellation_reason: reason })
  return data
}
