import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Calendar, Users, MessageSquare, CheckCircle, Loader2, ArrowRight, Coins } from 'lucide-react'
import { cn } from '../lib/utils'
import { getDashboardStats } from '../api/analytics'
import { getConversations } from '../api/conversations'
import { getCurrentSubscription } from '../api/subscriptions'
import type { DashboardStats } from '../types'

export default function Dashboard() {
  const { data, isLoading } = useQuery<DashboardStats>({
    queryKey: ['dashboard-stats'],
    queryFn: getDashboardStats,
    retry: false,
  })

  const { data: conversationsData } = useQuery({
    queryKey: ['recent-conversations'],
    queryFn: () => getConversations({ page: 1, page_size: 5, status: 'active' }),
    retry: false,
  })

  const { data: subscription } = useQuery({
    queryKey: ['subscription-current'],
    queryFn: getCurrentSubscription,
    retry: false,
  })

  const creditBalance = subscription?.credits?.balance ?? 0

  const stats = [
    {
      label: "Today's Appointments",
      value: data?.appointments_today ?? 0,
      icon: Calendar,
      color: 'text-indigo-600',
      bgColor: 'bg-indigo-50',
    },
    {
      label: 'Total Patients',
      value: data?.total_patients ?? 0,
      icon: Users,
      color: 'text-emerald-600',
      bgColor: 'bg-emerald-50',
    },
    {
      label: 'Active Conversations',
      value: data?.active_conversations ?? 0,
      icon: MessageSquare,
      color: 'text-blue-600',
      bgColor: 'bg-blue-50',
    },
    {
      label: 'Completion Rate',
      value: data?.completion_rate != null ? `${data.completion_rate.toFixed(1)}%` : '0%',
      icon: CheckCircle,
      color: 'text-amber-600',
      bgColor: 'bg-amber-50',
    },
    {
      label: 'Credits Remaining',
      value: creditBalance,
      icon: Coins,
      color: creditBalance < 20 ? 'text-red-600' : 'text-purple-600',
      bgColor: creditBalance < 20 ? 'bg-red-50' : 'bg-purple-50',
    },
  ]

  const recentConversations = conversationsData?.items ?? []

  return (
    <div className="space-y-6">
      {isLoading ? (
        <div className="flex items-center justify-center py-10">
          <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-5">
          {stats.map((stat) => (
            <div
              key={stat.label}
              className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-500">{stat.label}</p>
                  <p className="mt-1 text-3xl font-bold text-gray-900">{stat.value}</p>
                </div>
                <div className={cn('rounded-lg p-3', stat.bgColor)}>
                  <stat.icon className={cn('h-6 w-6', stat.color)} />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-lg font-semibold text-gray-900">Quick Stats</h2>
          <div className="space-y-3">
            <div className="flex items-center justify-between rounded-lg border border-gray-100 bg-gray-50 px-4 py-3">
              <span className="text-sm text-gray-600">This Week</span>
              <span className="text-sm font-semibold text-gray-900">{data?.appointments_this_week ?? 0} appointments</span>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-gray-100 bg-gray-50 px-4 py-3">
              <span className="text-sm text-gray-600">This Month</span>
              <span className="text-sm font-semibold text-gray-900">{data?.appointments_this_month ?? 0} appointments</span>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-gray-100 bg-gray-50 px-4 py-3">
              <span className="text-sm text-gray-600">Total Doctors</span>
              <span className="text-sm font-semibold text-gray-900">{data?.total_doctors ?? 0}</span>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-gray-100 bg-gray-50 px-4 py-3">
              <span className="text-sm text-gray-600">Cancellation Rate</span>
              <span className="text-sm font-semibold text-gray-900">{data?.cancellation_rate?.toFixed(1) ?? 0}%</span>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-900">Recent Conversations</h2>
            <Link
              to="/conversations"
              className="flex items-center gap-1 text-sm font-medium text-indigo-600 hover:text-indigo-500"
            >
              View all <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="space-y-3">
            {recentConversations.length === 0 ? (
              <p className="text-sm text-gray-500">No recent conversations.</p>
            ) : (
              recentConversations.map((conv) => (
                <Link
                  key={conv.id}
                  to="/conversations"
                  className="flex items-center justify-between rounded-lg border border-gray-100 bg-gray-50 px-4 py-3 hover:bg-gray-100 transition-colors"
                >
                  <div>
                    <p className="text-sm font-medium text-gray-900">
                      {conv.whatsapp_number}
                    </p>
                    <p className="text-xs text-gray-500 truncate max-w-[200px]">
                      {conv.summary || 'No summary'}
                    </p>
                  </div>
                  <span
                    className={cn(
                      'rounded-full px-2.5 py-1 text-xs font-medium',
                      conv.status === 'active'
                        ? 'bg-green-50 text-green-700'
                        : 'bg-gray-100 text-gray-600'
                    )}
                  >
                    {conv.status}
                  </span>
                </Link>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
