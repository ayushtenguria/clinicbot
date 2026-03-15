import apiClient from './client'
import type { Subscription, Plan, CreditPack, CreditBalance, CreditTransaction, PaginatedResponse } from '../types'

export async function getCurrentSubscription(): Promise<Subscription> {
  const { data } = await apiClient.get<Subscription>('/api/v1/subscriptions/current')
  return data
}

export async function getPlans(currency: string = 'usd'): Promise<Plan[]> {
  const { data } = await apiClient.get<Plan[]>('/api/v1/subscriptions/plans', { params: { currency } })
  return data
}

export async function getCreditPacks(currency: string = 'usd'): Promise<CreditPack[]> {
  const { data } = await apiClient.get<CreditPack[]>('/api/v1/subscriptions/credit-packs', { params: { currency } })
  return data
}

export async function purchaseCredits(creditPackId: string): Promise<CreditTransaction> {
  const { data } = await apiClient.post<CreditTransaction>('/api/v1/subscriptions/credits/purchase', { credit_pack_id: creditPackId })
  return data
}

export async function getCreditTransactions(page = 1, pageSize = 20): Promise<PaginatedResponse<CreditTransaction>> {
  const { data } = await apiClient.get<PaginatedResponse<CreditTransaction>>('/api/v1/subscriptions/credits/transactions', { params: { page, page_size: pageSize } })
  return data
}

export async function configureAutoRecharge(enabled: boolean, packId?: string, threshold?: number): Promise<CreditBalance> {
  const { data } = await apiClient.put<CreditBalance>('/api/v1/subscriptions/credits/auto-recharge', { enabled, pack_id: packId, threshold })
  return data
}

export async function upgradePlan(planId: string, billingCycle = 'monthly'): Promise<Subscription> {
  const { data } = await apiClient.post<Subscription>('/api/v1/subscriptions/upgrade', { plan_id: planId, billing_cycle: billingCycle })
  return data
}
