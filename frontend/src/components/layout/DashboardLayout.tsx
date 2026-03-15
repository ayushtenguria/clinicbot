import { useEffect } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import Sidebar from './Sidebar'
import Header from './Header'
import { useAuthStore } from '../../stores/authStore'

const pageTitles: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/appointments': 'Appointments',
  '/patients': 'Patients',
  '/conversations': 'Conversations',
  '/doctors': 'Doctors',
  '/analytics': 'Analytics',
  '/settings': 'Settings',
}

export default function DashboardLayout() {
  const location = useLocation()
  const navigate = useNavigate()
  const { isAuthenticated, initialize } = useAuthStore()

  useEffect(() => {
    initialize()
  }, [initialize])

  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/login', { replace: true })
    }
  }, [isAuthenticated, navigate])

  const pathBase = '/' + (location.pathname.split('/')[1] || 'dashboard')
  const title = pageTitles[pathBase] || 'ClinicBot'

  return (
    <div className="flex h-screen bg-gray-50">
      <Sidebar />
      <div className="flex flex-1 flex-col overflow-hidden">
        <Header title={title} />
        <main className="flex-1 overflow-y-auto p-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
