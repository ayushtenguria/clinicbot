import apiClient from './client'
import type { User } from '../types'

export interface LoginResponse {
  access_token: string
  refresh_token: string
  token_type: string
  expires_in: number
  user: User
}

export interface SignupData {
  name: string
  slug: string
  phone_number: string
  timezone: string
  admin_email: string
  admin_password: string
  admin_full_name: string
}

export interface SignupResponse {
  tenant: { id: string; name: string; slug: string }
  user: User
  access_token: string
  refresh_token: string
  token_type: string
}

export async function login(email: string, password: string): Promise<LoginResponse> {
  const { data } = await apiClient.post<LoginResponse>('/api/v1/auth/login', {
    email,
    password,
  })
  return data
}

export async function signup(payload: SignupData): Promise<SignupResponse> {
  const { data } = await apiClient.post<SignupResponse>('/api/v1/tenants/', payload)
  return data
}

export async function refreshToken(): Promise<{ access_token: string }> {
  const { data } = await apiClient.post<{ access_token: string }>('/api/v1/auth/refresh')
  return data
}

export async function getMe(): Promise<User> {
  const { data } = await apiClient.get<User>('/api/v1/auth/me')
  return data
}
