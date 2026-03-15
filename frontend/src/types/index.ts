export interface Tenant {
  id: string
  name: string
  slug: string
  logo_url?: string
  phone_number?: string
  address?: string
  timezone?: string
  whatsapp_number?: string
  created_at: string
  updated_at: string
}

export interface User {
  id: string
  tenant_id: string
  email: string
  full_name: string
  role: 'super_admin' | 'clinic_admin' | 'doctor'
  is_active: boolean
  last_login_at?: string
  created_at: string
}

export interface DoctorSchedule {
  id: string
  doctor_id: string
  day_of_week: number
  start_time: string
  end_time: string
  is_active: boolean
}

export interface DoctorBreak {
  id: string
  doctor_id: string
  day_of_week?: number
  start_time: string
  end_time: string
  label?: string
}

export interface Doctor {
  id: string
  tenant_id: string
  user_id?: string
  name: string
  specialization?: string
  qualification?: string
  phone_number?: string
  email?: string
  bio?: string
  consultation_duration_minutes: number
  consultation_fee?: number
  max_daily_appointments: number
  is_active: boolean
  schedules: DoctorSchedule[]
  breaks: DoctorBreak[]
  created_at: string
  updated_at: string
}

export interface Patient {
  id: string
  tenant_id: string
  name: string
  phone_number: string
  email?: string
  date_of_birth?: string
  gender?: string
  address?: string
  medical_history?: string
  notes?: string
  created_at: string
  updated_at: string
}

export interface Appointment {
  id: string
  tenant_id: string
  doctor_id: string
  patient_id: string
  conversation_id?: string
  appointment_date: string
  start_time: string
  end_time: string
  duration_minutes: number
  status: 'scheduled' | 'confirmed' | 'completed' | 'cancelled' | 'no_show'
  reason?: string
  notes?: string
  cancellation_reason?: string
  source: string
  doctor_name?: string
  patient_name?: string
  patient_phone?: string
  doctor?: Doctor
  patient?: Patient
  created_at: string
  updated_at: string
}

export interface TimeSlot {
  start_time: string
  end_time: string
  available: boolean
}

export interface Conversation {
  id: string
  tenant_id: string
  patient_id: string
  patient?: Patient
  whatsapp_number: string
  status: 'active' | 'resolved'
  summary?: string
  created_at: string
  updated_at: string
}

export interface Message {
  id: string
  conversation_id?: string
  role: 'user' | 'assistant' | 'system'
  content: string
  message_type?: string
  tool_calls?: Record<string, unknown>[]
  metadata?: Record<string, unknown>
  created_at: string
}

export interface ConversationDetail extends Conversation {
  messages: Message[]
  patient_name?: string
}

export interface Plan {
  id: string
  name: string
  slug: string
  description?: string
  price_usd: number
  price_inr: number
  max_doctors: number
  max_receptionists: number
  included_credits: number
  is_custom: boolean
  features: Record<string, unknown> | null
  is_active: boolean
  sort_order: number
  price?: number  // computed by API based on currency
  currency?: string
}

export interface CreditPack {
  id: string
  name: string
  slug: string
  credits: number
  price_usd: number
  price_inr: number
  price?: number
  currency?: string
}

export interface CreditBalance {
  balance: number
  total_purchased: number
  total_used: number
  auto_recharge: boolean
  auto_recharge_threshold: number
}

export interface CreditTransaction {
  id: string
  type: 'purchase' | 'monthly_grant' | 'usage' | 'refund' | 'adjustment'
  amount: number
  balance_after: number
  description?: string
  created_at: string
}

export interface Subscription {
  id: string
  tenant_id: string
  plan_id: string
  status: 'active' | 'trial' | 'cancelled' | 'expired'
  billing_cycle: string
  current_period_start: string
  current_period_end: string
  plan?: Plan
  credits?: CreditBalance
  created_at: string
}

export interface DashboardStats {
  total_patients: number
  total_appointments: number
  total_conversations: number
  total_doctors: number
  appointments_today: number
  appointments_this_week: number
  appointments_this_month: number
  active_conversations: number
  completion_rate: number
  cancellation_rate: number
}

export interface TrendPoint {
  label: string
  value: number
}

export interface AnalyticsResponse {
  stats: DashboardStats
  appointment_trends: TrendPoint[]
  conversation_trends: TrendPoint[]
  top_doctors: { name: string; appointments: number }[]
  status_distribution: Record<string, number>
}

export interface PaginatedResponse<T> {
  items: T[]
  total: number
  page: number
  page_size: number
  total_pages: number
}

export interface CalendarEvent {
  id: string
  title: string
  start: string
  end: string
  status: Appointment['status']
  doctor_name: string
  patient_name: string
}
