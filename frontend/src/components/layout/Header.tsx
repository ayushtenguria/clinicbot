import { useAuthStore } from '../../stores/authStore'
import { cn } from '../../lib/utils'

interface HeaderProps {
  title: string
}

const roleBadgeColors: Record<string, string> = {
  super_admin: 'bg-purple-100 text-purple-700',
  clinic_admin: 'bg-blue-100 text-blue-700',
  doctor: 'bg-green-100 text-green-700',
}

export default function Header({ title }: HeaderProps) {
  const user = useAuthStore((s) => s.user)

  return (
    <header className="flex h-16 items-center justify-between border-b border-gray-200 bg-white px-6">
      <h1 className="text-xl font-semibold text-gray-900">{title}</h1>
      {user && (
        <div className="flex items-center gap-3">
          <span className="text-sm text-gray-600">{user.full_name}</span>
          <span
            className={cn(
              'rounded-full px-2.5 py-0.5 text-xs font-medium capitalize',
              roleBadgeColors[user.role] || 'bg-gray-100 text-gray-700',
            )}
          >
            {user.role.replace('_', ' ')}
          </span>
        </div>
      )}
    </header>
  )
}
