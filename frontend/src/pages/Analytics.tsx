import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Loader2, Calendar, Users, MessageSquare, TrendingUp } from 'lucide-react'
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
} from 'recharts'
import { cn } from '../lib/utils'
import { getTrends } from '../api/analytics'
import type { AnalyticsResponse } from '../types'

const PIE_COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6']
const PERIOD_OPTIONS = [
  { label: '7 days', value: 7 },
  { label: '30 days', value: 30 },
  { label: '90 days', value: 90 },
]

export default function Analytics() {
  const [days, setDays] = useState(30)

  const { data, isLoading } = useQuery<AnalyticsResponse>({
    queryKey: ['analytics-trends', days],
    queryFn: () => getTrends(days),
  })

  const stats = data?.stats
  const statusData = data?.status_distribution
    ? Object.entries(data.status_distribution).map(([name, value]) => ({ name, value }))
    : []

  const statCards = [
    {
      label: "Today's Appointments",
      value: stats?.appointments_today ?? 0,
      icon: Calendar,
      color: 'text-indigo-600',
      bgColor: 'bg-indigo-50',
      sub: `${stats?.appointments_this_week ?? 0} this week`,
    },
    {
      label: 'Total Patients',
      value: stats?.total_patients ?? 0,
      icon: Users,
      color: 'text-emerald-600',
      bgColor: 'bg-emerald-50',
      sub: `${stats?.total_doctors ?? 0} doctors`,
    },
    {
      label: 'Active Conversations',
      value: stats?.active_conversations ?? 0,
      icon: MessageSquare,
      color: 'text-blue-600',
      bgColor: 'bg-blue-50',
      sub: `${stats?.total_conversations ?? 0} total`,
    },
    {
      label: 'Completion Rate',
      value: `${(stats?.completion_rate ?? 0).toFixed(1)}%`,
      icon: TrendingUp,
      color: 'text-amber-600',
      bgColor: 'bg-amber-50',
      sub: `${(stats?.cancellation_rate ?? 0).toFixed(1)}% cancelled`,
    },
  ]

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Period selector */}
      <div className="flex items-center gap-2">
        {PERIOD_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            onClick={() => setDays(opt.value)}
            className={cn(
              'rounded-lg px-4 py-2 text-sm font-medium transition-colors',
              days === opt.value
                ? 'bg-indigo-600 text-white'
                : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
            )}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {/* Stats cards */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map((card) => (
          <div
            key={card.label}
            className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-500">{card.label}</p>
                <p className="mt-1 text-3xl font-bold text-gray-900">{card.value}</p>
                <p className="mt-1 text-xs text-gray-400">{card.sub}</p>
              </div>
              <div className={cn('rounded-lg p-3', card.bgColor)}>
                <card.icon className={cn('h-6 w-6', card.color)} />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Appointment trends */}
        <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          <h3 className="mb-4 text-lg font-semibold text-gray-900">Appointment Trends</h3>
          {(data?.appointment_trends?.length ?? 0) === 0 ? (
            <p className="py-10 text-center text-sm text-gray-400">No data available.</p>
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <LineChart data={data!.appointment_trends}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11 }}
                  tickFormatter={(v: string) => v.slice(5)}
                />
                <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="value"
                  stroke="#6366f1"
                  strokeWidth={2}
                  dot={{ r: 3, fill: '#6366f1' }}
                  name="Appointments"
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Conversation trends */}
        <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          <h3 className="mb-4 text-lg font-semibold text-gray-900">Conversation Trends</h3>
          {(data?.conversation_trends?.length ?? 0) === 0 ? (
            <p className="py-10 text-center text-sm text-gray-400">No data available.</p>
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <LineChart data={data!.conversation_trends}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11 }}
                  tickFormatter={(v: string) => v.slice(5)}
                />
                <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="value"
                  stroke="#10b981"
                  strokeWidth={2}
                  dot={{ r: 3, fill: '#10b981' }}
                  name="Conversations"
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Status distribution */}
        <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          <h3 className="mb-4 text-lg font-semibold text-gray-900">Status Distribution</h3>
          {statusData.length === 0 ? (
            <p className="py-10 text-center text-sm text-gray-400">No data available.</p>
          ) : (
            <div className="flex items-center">
              <ResponsiveContainer width="60%" height={250}>
                <PieChart>
                  <Pie
                    data={statusData}
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={90}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {statusData.map((_, idx) => (
                      <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
              <div className="flex-1 space-y-2">
                {statusData.map((entry, idx) => (
                  <div key={entry.name} className="flex items-center gap-2">
                    <span
                      className="inline-block h-3 w-3 rounded-full"
                      style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                    />
                    <span className="text-sm capitalize text-gray-700">{entry.name}</span>
                    <span className="ml-auto text-sm font-medium text-gray-900">{entry.value}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Top doctors */}
        <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          <h3 className="mb-4 text-lg font-semibold text-gray-900">Top Doctors</h3>
          {(data?.top_doctors?.length ?? 0) === 0 ? (
            <p className="py-10 text-center text-sm text-gray-400">No data available.</p>
          ) : (
            <ResponsiveContainer width="100%" height={250}>
              <BarChart
                data={data!.top_doctors}
                layout="vertical"
                margin={{ left: 20 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
                <XAxis type="number" tick={{ fontSize: 11 }} allowDecimals={false} />
                <YAxis
                  type="category"
                  dataKey="name"
                  tick={{ fontSize: 11 }}
                  width={100}
                />
                <Tooltip />
                <Bar dataKey="appointments" fill="#6366f1" radius={[0, 4, 4, 0]} name="Appointments" />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </div>
  )
}
