import apiClient from './client'
import type { Conversation, ConversationDetail, PaginatedResponse } from '../types'

interface ConversationParams {
  page?: number
  page_size?: number
  status?: string
}

export async function getConversations(params?: ConversationParams): Promise<PaginatedResponse<Conversation>> {
  const { data } = await apiClient.get<PaginatedResponse<Conversation>>('/api/v1/conversations', { params })
  return data
}

export async function getConversation(id: string): Promise<ConversationDetail> {
  const { data } = await apiClient.get<ConversationDetail>(`/api/v1/conversations/${id}`)
  return data
}

export async function updateConversationStatus(id: string, status: string): Promise<Conversation> {
  const { data } = await apiClient.patch<Conversation>(`/api/v1/conversations/${id}/status`, { status })
  return data
}
