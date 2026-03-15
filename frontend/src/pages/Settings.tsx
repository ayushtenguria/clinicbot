import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Loader2, Save, Check, Building2, CreditCard, Bot, Coins, Zap, ArrowUpRight, ArrowDownRight, Shield, ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '../lib/utils'
import { useAuthStore } from '../stores/authStore'
import { getTenant, updateTenant } from '../api/tenants'
import { getCurrentSubscription, getPlans, upgradePlan, getCreditPacks, purchaseCredits, getCreditTransactions, configureAutoRecharge } from '../api/subscriptions'
import { useCurrency } from '../hooks/useCurrency'
import type { Tenant, Plan, CreditPack, CreditTransaction } from '../types'

const tabs = [
  { id: 'clinic', label: 'Clinic Profile', icon: Building2 },
  { id: 'subscription', label: 'Subscription', icon: CreditCard },
  { id: 'ai', label: 'AI Settings', icon: Bot },
] as const

type TabId = (typeof tabs)[number]['id']

export default function Settings() {
  const [activeTab, setActiveTab] = useState<TabId>('clinic')

  return (
    <div className="space-y-6">
      {/* Tab navigation */}
      <div className="border-b border-gray-200">
        <nav className="-mb-px flex gap-6">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                'flex items-center gap-2 border-b-2 pb-3 pt-1 text-sm font-medium transition-colors',
                activeTab === tab.id
                  ? 'border-indigo-600 text-indigo-600'
                  : 'border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700'
              )}
            >
              <tab.icon className="h-4 w-4" />
              {tab.label}
            </button>
          ))}
        </nav>
      </div>

      {/* Tab content */}
      {activeTab === 'clinic' && <ClinicProfileTab />}
      {activeTab === 'subscription' && <SubscriptionTab />}
      {activeTab === 'ai' && <AISettingsTab />}
    </div>
  )
}

function ClinicProfileTab() {
  const user = useAuthStore((s) => s.user)
  const tenantId = user?.tenant_id
  const queryClient = useQueryClient()

  const { data: tenant, isLoading } = useQuery({
    queryKey: ['tenant', tenantId],
    queryFn: () => getTenant(tenantId!),
    enabled: !!tenantId,
  })

  const [form, setForm] = useState<Partial<Tenant>>({})

  // Initialize form when tenant loads
  const currentForm = {
    name: form.name ?? tenant?.name ?? '',
    phone_number: form.phone_number ?? tenant?.phone_number ?? '',
    address: form.address ?? tenant?.address ?? '',
    timezone: form.timezone ?? tenant?.timezone ?? '',
    whatsapp_number: form.whatsapp_number ?? tenant?.whatsapp_number ?? '',
  }

  const saveMutation = useMutation({
    mutationFn: () => updateTenant(tenantId!, currentForm),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tenant', tenantId] })
      setForm({})
    },
  })

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-10">
        <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
      </div>
    )
  }

  const fields = [
    { key: 'name' as const, label: 'Clinic Name', type: 'text' },
    { key: 'phone_number' as const, label: 'Phone Number', type: 'tel' },
    { key: 'address' as const, label: 'Address', type: 'text' },
    { key: 'timezone' as const, label: 'Timezone', type: 'text' },
    { key: 'whatsapp_number' as const, label: 'WhatsApp Number', type: 'tel' },
  ]

  return (
    <div className="max-w-2xl rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
      <h3 className="mb-6 text-lg font-semibold text-gray-900">Clinic Profile</h3>
      <div className="space-y-4">
        {fields.map((f) => (
          <div key={f.key}>
            <label className="mb-1.5 block text-sm font-medium text-gray-700">{f.label}</label>
            <input
              type={f.type}
              value={currentForm[f.key] ?? ''}
              onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>
        ))}
      </div>
      <div className="mt-6">
        <button
          onClick={() => saveMutation.mutate()}
          disabled={saveMutation.isPending}
          className="flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          {saveMutation.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : saveMutation.isSuccess ? (
            <Check className="h-4 w-4" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          {saveMutation.isSuccess ? 'Saved' : 'Save Changes'}
        </button>
      </div>
    </div>
  )
}

function SubscriptionTab() {
  const queryClient = useQueryClient()
  const { currency, setCurrency, formatPrice } = useCurrency()
  const [txPage, setTxPage] = useState(1)
  const [autoRechargePackId, setAutoRechargePackId] = useState<string>('')
  const [autoRechargeThreshold, setAutoRechargeThreshold] = useState<number>(20)

  const { data: subscription, isLoading: subLoading } = useQuery({
    queryKey: ['subscription-current'],
    queryFn: getCurrentSubscription,
  })

  const { data: plans, isLoading: plansLoading } = useQuery({
    queryKey: ['subscription-plans', currency],
    queryFn: () => getPlans(currency),
  })

  const { data: creditPacks, isLoading: packsLoading } = useQuery({
    queryKey: ['credit-packs', currency],
    queryFn: () => getCreditPacks(currency),
  })

  const { data: transactions } = useQuery({
    queryKey: ['credit-transactions', txPage],
    queryFn: () => getCreditTransactions(txPage, 10),
  })

  const upgradeMutation = useMutation({
    mutationFn: (planId: string) => upgradePlan(planId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['subscription-current'] })
    },
  })

  const purchaseMutation = useMutation({
    mutationFn: (packId: string) => purchaseCredits(packId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['subscription-current'] })
      queryClient.invalidateQueries({ queryKey: ['credit-transactions'] })
    },
  })

  const autoRechargeMutation = useMutation({
    mutationFn: ({ enabled, packId, threshold }: { enabled: boolean; packId?: string; threshold?: number }) =>
      configureAutoRecharge(enabled, packId, threshold),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['subscription-current'] })
    },
  })

  if (subLoading || plansLoading || packsLoading) {
    return (
      <div className="flex items-center justify-center py-10">
        <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
      </div>
    )
  }

  const currentPlan = subscription?.plan
  const credits = subscription?.credits
  const sortedPlans = [...(plans ?? [])].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))

  const statusColors: Record<string, string> = {
    active: 'bg-green-50 text-green-700',
    trial: 'bg-blue-50 text-blue-700',
    cancelled: 'bg-red-50 text-red-700',
    expired: 'bg-gray-100 text-gray-600',
  }

  const txTypeStyles: Record<CreditTransaction['type'], { bg: string; icon: typeof ArrowUpRight }> = {
    purchase: { bg: 'bg-green-50 text-green-700', icon: ArrowUpRight },
    monthly_grant: { bg: 'bg-blue-50 text-blue-700', icon: Zap },
    usage: { bg: 'bg-amber-50 text-amber-700', icon: ArrowDownRight },
    refund: { bg: 'bg-purple-50 text-purple-700', icon: ArrowUpRight },
    adjustment: { bg: 'bg-gray-50 text-gray-700', icon: Coins },
  }

  function getPlanPrice(plan: Plan) {
    if (plan.price != null) return formatPrice(plan.price)
    return currency === 'inr' ? formatPrice(plan.price_inr) : formatPrice(plan.price_usd)
  }

  function getPackPrice(pack: CreditPack) {
    if (pack.price != null) return formatPrice(pack.price)
    return currency === 'inr' ? formatPrice(pack.price_inr) : formatPrice(pack.price_usd)
  }

  return (
    <div className="space-y-6">
      {/* Currency toggle */}
      <div className="flex justify-end">
        <div className="inline-flex rounded-lg border border-gray-200 bg-white p-0.5 shadow-sm">
          <button
            onClick={() => setCurrency('usd')}
            className={cn(
              'rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
              currency === 'usd' ? 'bg-indigo-600 text-white' : 'text-gray-600 hover:text-gray-900'
            )}
          >
            USD ($)
          </button>
          <button
            onClick={() => setCurrency('inr')}
            className={cn(
              'rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
              currency === 'inr' ? 'bg-indigo-600 text-white' : 'text-gray-600 hover:text-gray-900'
            )}
          >
            INR ({'\u20B9'})
          </button>
        </div>
      </div>

      {/* Section 1: Current Plan + Credits Overview */}
      {subscription && (
        <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          <h3 className="mb-4 text-lg font-semibold text-gray-900">Current Plan</h3>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {/* Left: Plan info */}
            <div>
              <div className="flex items-center gap-3 mb-3">
                <span className="text-2xl font-bold text-indigo-600">{currentPlan?.name ?? 'Unknown'}</span>
                <span className={cn('rounded-full px-2.5 py-1 text-xs font-medium', statusColors[subscription.status] ?? 'bg-gray-100 text-gray-600')}>
                  {subscription.status}
                </span>
              </div>
              {currentPlan && !currentPlan.is_custom && (
                <p className="mb-2 text-2xl font-bold text-gray-900">
                  {getPlanPrice(currentPlan)}
                  <span className="text-sm font-normal text-gray-500">/mo</span>
                </p>
              )}
              <div className="space-y-1 text-sm text-gray-600">
                <p>Up to {currentPlan?.max_doctors ?? 0} doctors</p>
                <p>{currentPlan?.max_receptionists ?? 0} AI receptionist{(currentPlan?.max_receptionists ?? 0) !== 1 ? 's' : ''}</p>
                <p>{currentPlan?.included_credits ?? 0} credits/mo included</p>
              </div>
              <div className="mt-3 text-xs text-gray-400">
                Period: {new Date(subscription.current_period_start).toLocaleDateString()} &mdash; {new Date(subscription.current_period_end).toLocaleDateString()}
              </div>
            </div>

            {/* Right: Credit balance */}
            <div className="flex flex-col items-center justify-center rounded-xl bg-gradient-to-br from-indigo-50 to-purple-50 p-6">
              <Coins className="mb-2 h-8 w-8 text-indigo-500" />
              <span className={cn(
                'text-4xl font-bold',
                (credits?.balance ?? 0) < 20 ? 'text-red-600' : 'text-gray-900'
              )}>
                {credits?.balance ?? 0}
              </span>
              <span className="text-sm text-gray-500">credits remaining</span>
              {credits && (
                <div className="mt-3 flex gap-4 text-xs text-gray-400">
                  <span>Purchased: {credits.total_purchased}</span>
                  <span>Used: {credits.total_used}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Section 2: Credit Top-Up */}
      <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        <h3 className="mb-4 flex items-center gap-2 text-lg font-semibold text-gray-900">
          <Zap className="h-5 w-5 text-amber-500" />
          Buy Credits
        </h3>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {(creditPacks ?? []).map((pack: CreditPack) => (
            <div key={pack.id} className="flex flex-col items-center rounded-xl border border-gray-200 bg-gray-50 p-5 text-center">
              <span className="text-3xl font-bold text-gray-900">{pack.credits}</span>
              <span className="text-sm text-gray-500">credits</span>
              <span className="mt-2 text-lg font-semibold text-indigo-600">{getPackPrice(pack)}</span>
              <button
                onClick={() => purchaseMutation.mutate(pack.id)}
                disabled={purchaseMutation.isPending}
                className="mt-4 w-full rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors"
              >
                {purchaseMutation.isPending ? 'Purchasing...' : 'Buy Credits'}
              </button>
            </div>
          ))}
        </div>

        {/* Auto-recharge */}
        <div className="mt-6 rounded-lg border border-gray-200 bg-gray-50 p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-900">Auto-Recharge</p>
              <p className="text-xs text-gray-500">Automatically buy credits when balance is low</p>
            </div>
            <button
              onClick={() => {
                const isCurrentlyEnabled = credits?.auto_recharge ?? false
                autoRechargeMutation.mutate({
                  enabled: !isCurrentlyEnabled,
                  packId: autoRechargePackId || undefined,
                  threshold: autoRechargeThreshold,
                })
              }}
              disabled={autoRechargeMutation.isPending}
              className={cn(
                'relative inline-flex h-6 w-11 items-center rounded-full transition-colors',
                credits?.auto_recharge ? 'bg-indigo-600' : 'bg-gray-300'
              )}
            >
              <span
                className={cn(
                  'inline-block h-4 w-4 transform rounded-full bg-white transition-transform',
                  credits?.auto_recharge ? 'translate-x-6' : 'translate-x-1'
                )}
              />
            </button>
          </div>
          {credits?.auto_recharge && (
            <div className="mt-3 flex flex-wrap gap-3">
              <div>
                <label className="mb-1 block text-xs text-gray-500">When balance below</label>
                <input
                  type="number"
                  value={autoRechargeThreshold}
                  onChange={(e) => setAutoRechargeThreshold(Number(e.target.value))}
                  className="w-24 rounded-md border border-gray-300 px-2 py-1.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-gray-500">Credit pack</label>
                <select
                  value={autoRechargePackId}
                  onChange={(e) => setAutoRechargePackId(e.target.value)}
                  className="rounded-md border border-gray-300 px-2 py-1.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                >
                  <option value="">Select pack</option>
                  {(creditPacks ?? []).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.credits} credits - {getPackPrice(p)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-end">
                <button
                  onClick={() =>
                    autoRechargeMutation.mutate({
                      enabled: true,
                      packId: autoRechargePackId || undefined,
                      threshold: autoRechargeThreshold,
                    })
                  }
                  disabled={autoRechargeMutation.isPending}
                  className="rounded-md bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  Save
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Section 3: Credit Transaction History */}
      <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        <h3 className="mb-4 flex items-center gap-2 text-lg font-semibold text-gray-900">
          <Coins className="h-5 w-5 text-gray-400" />
          Transaction History
        </h3>
        {transactions && transactions.items.length > 0 ? (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-200 text-left">
                    <th className="pb-2 pr-4 font-medium text-gray-500">Date</th>
                    <th className="pb-2 pr-4 font-medium text-gray-500">Type</th>
                    <th className="pb-2 pr-4 font-medium text-gray-500">Description</th>
                    <th className="pb-2 pr-4 font-medium text-gray-500 text-right">Amount</th>
                    <th className="pb-2 font-medium text-gray-500 text-right">Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {transactions.items.map((tx: CreditTransaction) => {
                    const style = txTypeStyles[tx.type] ?? txTypeStyles.adjustment
                    const TxIcon = style.icon
                    const isPositive = tx.amount > 0
                    return (
                      <tr key={tx.id}>
                        <td className="py-2.5 pr-4 text-gray-600">
                          {new Date(tx.created_at).toLocaleDateString()}
                        </td>
                        <td className="py-2.5 pr-4">
                          <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium', style.bg)}>
                            <TxIcon className="h-3 w-3" />
                            {tx.type.replace('_', ' ')}
                          </span>
                        </td>
                        <td className="py-2.5 pr-4 text-gray-600">{tx.description ?? '-'}</td>
                        <td className={cn('py-2.5 pr-4 text-right font-medium', isPositive ? 'text-green-600' : 'text-red-600')}>
                          {isPositive ? '+' : ''}{tx.amount}
                        </td>
                        <td className="py-2.5 text-right font-medium text-gray-900">{tx.balance_after}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            {/* Pagination */}
            {transactions.total_pages > 1 && (
              <div className="mt-4 flex items-center justify-between">
                <span className="text-xs text-gray-500">
                  Page {transactions.page} of {transactions.total_pages}
                </span>
                <div className="flex gap-2">
                  <button
                    onClick={() => setTxPage((p) => Math.max(1, p - 1))}
                    disabled={txPage <= 1}
                    className="rounded-md border border-gray-200 p-1.5 text-gray-500 hover:bg-gray-50 disabled:opacity-30"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => setTxPage((p) => Math.min(transactions.total_pages, p + 1))}
                    disabled={txPage >= transactions.total_pages}
                    className="rounded-md border border-gray-200 p-1.5 text-gray-500 hover:bg-gray-50 disabled:opacity-30"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}
          </>
        ) : (
          <p className="text-sm text-gray-500">No transactions yet.</p>
        )}
      </div>

      {/* Section 4: Available Plans */}
      <div>
        <h3 className="mb-4 text-lg font-semibold text-gray-900">Available Plans</h3>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {sortedPlans.map((plan: Plan) => {
            const isCurrent = plan.id === subscription?.plan_id
            const isEnterprise = plan.is_custom

            return (
              <div
                key={plan.id}
                className={cn(
                  'rounded-xl border-2 p-6 shadow-sm',
                  isCurrent
                    ? 'border-indigo-600 bg-white'
                    : isEnterprise
                      ? 'border-gray-800 bg-gray-900'
                      : 'border-gray-200 bg-white'
                )}
              >
                <div className="flex items-center gap-2">
                  {isEnterprise && <Shield className="h-5 w-5 text-amber-400" />}
                  <h4 className={cn('text-xl font-bold', isEnterprise ? 'text-white' : 'text-gray-900')}>
                    {plan.name}
                  </h4>
                  {isCurrent && (
                    <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-medium text-indigo-700">
                      Current
                    </span>
                  )}
                </div>
                {plan.description && (
                  <p className={cn('mt-1 text-sm', isEnterprise ? 'text-gray-400' : 'text-gray-500')}>
                    {plan.description}
                  </p>
                )}

                {isEnterprise ? (
                  <p className="mt-3 text-2xl font-bold text-white">Custom Pricing</p>
                ) : (
                  <p className={cn('mt-3 text-3xl font-bold', isEnterprise ? 'text-white' : 'text-gray-900')}>
                    {getPlanPrice(plan)}
                    <span className={cn('text-base font-normal', isEnterprise ? 'text-gray-400' : 'text-gray-500')}>/mo</span>
                  </p>
                )}

                <ul className={cn('mt-4 space-y-2 text-sm', isEnterprise ? 'text-gray-300' : 'text-gray-600')}>
                  <li>Up to {plan.max_doctors} doctor{plan.max_doctors !== 1 ? 's' : ''}</li>
                  <li>{plan.max_receptionists} AI receptionist{plan.max_receptionists !== 1 ? 's' : ''}</li>
                  <li>{isEnterprise ? 'Custom' : plan.included_credits} credits/mo included</li>
                  {plan.features && Object.entries(plan.features).map(([key, val]) => (
                    val ? <li key={key}>{key.replace(/_/g, ' ')}</li> : null
                  ))}
                </ul>

                {isEnterprise ? (
                  <a
                    href="mailto:sales@clinicbot.com"
                    className="mt-6 block w-full rounded-lg border-2 border-amber-400 bg-transparent px-4 py-2.5 text-center text-sm font-medium text-amber-400 hover:bg-amber-400 hover:text-gray-900 transition-colors"
                  >
                    Contact Sales
                  </a>
                ) : (
                  <button
                    onClick={() => !isCurrent && upgradeMutation.mutate(plan.id)}
                    disabled={isCurrent || upgradeMutation.isPending}
                    className={cn(
                      'mt-6 w-full rounded-lg px-4 py-2.5 text-sm font-medium transition-colors',
                      isCurrent
                        ? 'bg-gray-100 text-gray-500 cursor-default'
                        : 'bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50'
                    )}
                  >
                    {isCurrent ? 'Current Plan' : upgradeMutation.isPending ? 'Upgrading...' : 'Upgrade'}
                  </button>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

function AISettingsTab() {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
      <div className="flex flex-col items-center justify-center py-10 text-gray-400">
        <Bot className="mb-3 h-12 w-12" />
        <h3 className="text-lg font-semibold text-gray-900">AI Settings</h3>
        <p className="mt-1 text-sm text-gray-500">
          Custom greetings, tone settings, and AI behavior configuration coming soon.
        </p>
      </div>
    </div>
  )
}
