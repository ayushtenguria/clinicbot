import { useState, useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import FullCalendar from '@fullcalendar/react'
import dayGridPlugin from '@fullcalendar/daygrid'
import timeGridPlugin from '@fullcalendar/timegrid'
import interactionPlugin from '@fullcalendar/interaction'
import {
  Plus,
  Calendar,
  List,
  X,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Check,
  XCircle,
  AlertTriangle,
} from 'lucide-react'
import { cn } from '../lib/utils'
import * as appointmentsApi from '../api/appointments'
import * as doctorsApi from '../api/doctors'
import * as patientsApi from '../api/patients'
import type { Appointment, Doctor, Patient, TimeSlot } from '../types'

const STATUS_COLORS: Record<string, string> = {
  scheduled: 'bg-blue-50 text-blue-700',
  confirmed: 'bg-green-50 text-green-700',
  completed: 'bg-gray-100 text-gray-600',
  cancelled: 'bg-red-50 text-red-700',
  no_show: 'bg-amber-50 text-amber-700',
}

const CALENDAR_COLORS: Record<string, string> = {
  scheduled: '#3b82f6',
  confirmed: '#22c55e',
  completed: '#9ca3af',
  cancelled: '#ef4444',
  no_show: '#f59e0b',
}

export default function Appointments() {
  const [view, setView] = useState<'list' | 'calendar'>('list')
  const [page, setPage] = useState(1)
  const [filterDoctor, setFilterDoctor] = useState('')
  const [filterStatus, setFilterStatus] = useState('')
  const [filterDate, setFilterDate] = useState('')
  const [showBookModal, setShowBookModal] = useState(false)
  const [cancelId, setCancelId] = useState<string | null>(null)
  const [cancelReason, setCancelReason] = useState('')
  const queryClient = useQueryClient()
  const pageSize = 20

  // Book form state
  const [bookDoctorId, setBookDoctorId] = useState('')
  const [bookDate, setBookDate] = useState('')
  const [bookSlot, setBookSlot] = useState('')
  const [bookPatientId, setBookPatientId] = useState('')
  const [bookReason, setBookReason] = useState('')
  const [patientSearch, setPatientSearch] = useState('')

  // Calendar date range
  const [calendarStart, setCalendarStart] = useState(() => {
    const d = new Date()
    d.setDate(1)
    return d.toISOString().split('T')[0]
  })
  const [calendarEnd, setCalendarEnd] = useState(() => {
    const d = new Date()
    d.setMonth(d.getMonth() + 1, 0)
    return d.toISOString().split('T')[0]
  })

  const { data: appointmentsData, isLoading } = useQuery({
    queryKey: ['appointments', page, filterDoctor, filterStatus, filterDate],
    queryFn: () =>
      appointmentsApi.getAppointments({
        page,
        page_size: pageSize,
        doctor_id: filterDoctor || undefined,
        status: filterStatus || undefined,
        date: filterDate || undefined,
      }),
  })

  const { data: doctorsData } = useQuery({
    queryKey: ['doctors-list'],
    queryFn: () => doctorsApi.getDoctors(1, 100),
  })

  const { data: calendarEvents } = useQuery({
    queryKey: ['calendar-events', calendarStart, calendarEnd, filterDoctor],
    queryFn: () =>
      appointmentsApi.getCalendarEvents(calendarStart, calendarEnd, filterDoctor || undefined),
    enabled: view === 'calendar',
  })

  const { data: slotsData, isLoading: slotsLoading } = useQuery({
    queryKey: ['slots', bookDoctorId, bookDate],
    queryFn: () => doctorsApi.getAvailableSlots(bookDoctorId, bookDate),
    enabled: !!bookDoctorId && !!bookDate,
  })

  const { data: patientsData } = useQuery({
    queryKey: ['patients-search', patientSearch],
    queryFn: () => patientsApi.getPatients({ page: 1, page_size: 50, search: patientSearch || undefined }),
    enabled: showBookModal,
  })

  const createMutation = useMutation({
    mutationFn: (payload: Partial<Appointment>) => appointmentsApi.createAppointment(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['appointments'] })
      queryClient.invalidateQueries({ queryKey: ['calendar-events'] })
      closeBookModal()
    },
  })

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: Appointment['status'] }) =>
      appointmentsApi.updateStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['appointments'] })
      queryClient.invalidateQueries({ queryKey: ['calendar-events'] })
    },
  })

  const cancelMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason?: string }) =>
      appointmentsApi.cancelAppointment(id, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['appointments'] })
      queryClient.invalidateQueries({ queryKey: ['calendar-events'] })
      setCancelId(null)
      setCancelReason('')
    },
  })

  function closeBookModal() {
    setShowBookModal(false)
    setBookDoctorId('')
    setBookDate('')
    setBookSlot('')
    setBookPatientId('')
    setBookReason('')
    setPatientSearch('')
  }

  function handleBook(e: React.FormEvent) {
    e.preventDefault()
    if (!bookDoctorId || !bookDate || !bookSlot || !bookPatientId) return
    createMutation.mutate({
      doctor_id: bookDoctorId,
      patient_id: bookPatientId,
      appointment_date: bookDate,
      start_time: bookSlot,
      reason: bookReason || undefined,
      source: 'dashboard',
    })
  }

  const appointments = appointmentsData?.items || []
  const totalPages = appointmentsData?.total_pages || 1
  const doctors: Doctor[] = doctorsData?.items || []
  const patients: Patient[] = patientsData?.items || []
  const slots: TimeSlot[] = slotsData || []

  const calendarEventsFormatted = useMemo(
    () =>
      (calendarEvents || []).map((ev) => ({
        id: ev.id,
        title: ev.title,
        start: ev.start,
        end: ev.end,
        backgroundColor: CALENDAR_COLORS[ev.status] || '#6b7280',
        borderColor: CALENDAR_COLORS[ev.status] || '#6b7280',
        extendedProps: { status: ev.status, doctor_name: ev.doctor_name, patient_name: ev.patient_name },
      })),
    [calendarEvents],
  )

  function getDoctorName(id: string) {
    return doctors.find((d) => d.id === id)?.name || id
  }

  function getPatientName(appt: Appointment) {
    return appt.patient_name || appt.patient?.name || 'Unknown Patient'
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-gray-900">Appointments</h2>
        <div className="flex items-center gap-3">
          <div className="flex rounded-lg border border-gray-300 bg-white">
            <button
              onClick={() => setView('list')}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-l-lg px-3 py-1.5 text-sm font-medium',
                view === 'list' ? 'bg-indigo-50 text-indigo-700' : 'text-gray-600 hover:bg-gray-50',
              )}
            >
              <List className="h-4 w-4" />
              List
            </button>
            <button
              onClick={() => setView('calendar')}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-r-lg px-3 py-1.5 text-sm font-medium',
                view === 'calendar' ? 'bg-indigo-50 text-indigo-700' : 'text-gray-600 hover:bg-gray-50',
              )}
            >
              <Calendar className="h-4 w-4" />
              Calendar
            </button>
          </div>
          <button
            onClick={() => setShowBookModal(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            Book Appointment
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <select
          value={filterDoctor}
          onChange={(e) => { setFilterDoctor(e.target.value); setPage(1) }}
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
        >
          <option value="">All Doctors</option>
          {doctors.map((d) => (
            <option key={d.id} value={d.id}>{d.name}</option>
          ))}
        </select>
        <select
          value={filterStatus}
          onChange={(e) => { setFilterStatus(e.target.value); setPage(1) }}
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
        >
          <option value="">All Statuses</option>
          <option value="scheduled">Scheduled</option>
          <option value="confirmed">Confirmed</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
          <option value="no_show">No Show</option>
        </select>
        <input
          type="date"
          value={filterDate}
          onChange={(e) => { setFilterDate(e.target.value); setPage(1) }}
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
        />
        {(filterDoctor || filterStatus || filterDate) && (
          <button
            onClick={() => { setFilterDoctor(''); setFilterStatus(''); setFilterDate(''); setPage(1) }}
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-600 hover:bg-gray-50"
          >
            Clear
          </button>
        )}
      </div>

      {view === 'list' ? (
        <>
          {isLoading ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
            </div>
          ) : appointments.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-gray-200 bg-white py-20 shadow-sm">
              <Calendar className="mb-4 h-12 w-12 text-gray-300" />
              <h3 className="text-lg font-semibold text-gray-900">No appointments found</h3>
              <p className="mt-1 text-sm text-gray-500">Book your first appointment to get started.</p>
            </div>
          ) : (
            <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-200 bg-gray-50">
                      <th className="px-4 py-3 text-left font-medium text-gray-600">Date</th>
                      <th className="px-4 py-3 text-left font-medium text-gray-600">Time</th>
                      <th className="px-4 py-3 text-left font-medium text-gray-600">Patient</th>
                      <th className="px-4 py-3 text-left font-medium text-gray-600">Doctor</th>
                      <th className="px-4 py-3 text-left font-medium text-gray-600">Status</th>
                      <th className="px-4 py-3 text-left font-medium text-gray-600">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {appointments.map((appt) => (
                      <tr key={appt.id} className="hover:bg-gray-50">
                        <td className="px-4 py-3 text-gray-900">{appt.appointment_date}</td>
                        <td className="px-4 py-3 text-gray-600">
                          {appt.start_time?.slice(0, 5)} - {appt.end_time?.slice(0, 5)}
                        </td>
                        <td className="px-4 py-3 font-medium text-gray-900">{getPatientName(appt)}</td>
                        <td className="px-4 py-3 text-gray-600">
                          {appt.doctor_name || appt.doctor?.name || getDoctorName(appt.doctor_id)}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={cn(
                              'rounded-full px-2.5 py-0.5 text-xs font-medium capitalize',
                              STATUS_COLORS[appt.status] || 'bg-gray-100 text-gray-600',
                            )}
                          >
                            {appt.status.replace('_', ' ')}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex gap-1">
                            {(appt.status === 'scheduled' || appt.status === 'confirmed') && (
                              <>
                                <button
                                  onClick={() => statusMutation.mutate({ id: appt.id, status: 'completed' })}
                                  title="Complete"
                                  className="rounded p-1 text-gray-400 hover:bg-green-50 hover:text-green-600"
                                >
                                  <Check className="h-4 w-4" />
                                </button>
                                <button
                                  onClick={() => setCancelId(appt.id)}
                                  title="Cancel"
                                  className="rounded p-1 text-gray-400 hover:bg-red-50 hover:text-red-600"
                                >
                                  <XCircle className="h-4 w-4" />
                                </button>
                                <button
                                  onClick={() => statusMutation.mutate({ id: appt.id, status: 'no_show' })}
                                  title="No Show"
                                  className="rounded p-1 text-gray-400 hover:bg-amber-50 hover:text-amber-600"
                                >
                                  <AlertTriangle className="h-4 w-4" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {totalPages > 1 && (
                <div className="flex items-center justify-between border-t border-gray-200 px-4 py-3">
                  <p className="text-sm text-gray-500">
                    Page {appointmentsData?.page || 1} of {totalPages}
                  </p>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      disabled={page <= 1}
                      className="inline-flex items-center gap-1 rounded-lg border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                    >
                      <ChevronLeft className="h-4 w-4" />
                      Prev
                    </button>
                    <button
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      disabled={page >= totalPages}
                      className="inline-flex items-center gap-1 rounded-lg border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                    >
                      Next
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      ) : (
        <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
          <FullCalendar
            plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
            initialView="dayGridMonth"
            headerToolbar={{
              left: 'prev,next today',
              center: 'title',
              right: 'dayGridMonth,timeGridWeek,timeGridDay',
            }}
            events={calendarEventsFormatted}
            height="auto"
            datesSet={(info) => {
              setCalendarStart(info.startStr.split('T')[0])
              setCalendarEnd(info.endStr.split('T')[0])
            }}
          />
        </div>
      )}

      {/* Cancel Modal */}
      {cancelId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-semibold text-gray-900">Cancel Appointment</h3>
            <div className="mt-3">
              <label className="mb-1 block text-sm font-medium text-gray-700">Reason (optional)</label>
              <textarea
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                rows={3}
                className="block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder-gray-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                placeholder="Reason for cancellation..."
              />
            </div>
            <div className="mt-4 flex justify-end gap-3">
              <button
                onClick={() => { setCancelId(null); setCancelReason('') }}
                className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Keep
              </button>
              <button
                onClick={() => cancelMutation.mutate({ id: cancelId, reason: cancelReason || undefined })}
                disabled={cancelMutation.isPending}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
              >
                {cancelMutation.isPending ? 'Cancelling...' : 'Cancel Appointment'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Book Appointment Modal */}
      {showBookModal && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 backdrop-blur-sm py-8">
          <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl">
            <div className="mb-5 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-gray-900">Book Appointment</h3>
              <button onClick={closeBookModal} className="text-gray-400 hover:text-gray-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleBook} className="space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Doctor *</label>
                <select
                  required
                  value={bookDoctorId}
                  onChange={(e) => { setBookDoctorId(e.target.value); setBookSlot('') }}
                  className="block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                >
                  <option value="">Select Doctor</option>
                  {doctors.filter((d) => d.is_active).map((d) => (
                    <option key={d.id} value={d.id}>{d.name}{d.specialization ? ` - ${d.specialization}` : ''}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Date *</label>
                <input
                  type="date"
                  required
                  value={bookDate}
                  onChange={(e) => { setBookDate(e.target.value); setBookSlot('') }}
                  className="block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              {bookDoctorId && bookDate && (
                <div>
                  <label className="mb-2 block text-sm font-medium text-gray-700">
                    Available Slots *
                  </label>
                  {slotsLoading ? (
                    <div className="flex items-center gap-2 text-sm text-gray-500">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Loading slots...
                    </div>
                  ) : slots.length === 0 ? (
                    <p className="text-sm text-gray-500">No available slots for this date.</p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {slots.map((slot) => (
                        <button
                          key={slot.start_time}
                          type="button"
                          disabled={!slot.available}
                          onClick={() => setBookSlot(slot.start_time)}
                          className={cn(
                            'rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors',
                            !slot.available
                              ? 'border-gray-200 bg-gray-50 text-gray-300 cursor-not-allowed'
                              : bookSlot === slot.start_time
                                ? 'border-indigo-500 bg-indigo-50 text-indigo-700'
                                : 'border-gray-300 text-gray-700 hover:border-indigo-300 hover:bg-indigo-50/50',
                          )}
                        >
                          {slot.start_time.slice(0, 5)}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Patient *</label>
                <input
                  value={patientSearch}
                  onChange={(e) => setPatientSearch(e.target.value)}
                  placeholder="Search patients..."
                  className="mb-2 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder-gray-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
                {patients.length > 0 && (
                  <div className="max-h-40 overflow-y-auto rounded-lg border border-gray-200">
                    {patients.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setBookPatientId(p.id)}
                        className={cn(
                          'flex w-full items-center justify-between px-3 py-2 text-sm hover:bg-gray-50',
                          bookPatientId === p.id ? 'bg-indigo-50 text-indigo-700' : 'text-gray-700',
                        )}
                      >
                        <span>{p.name}</span>
                        <span className="text-xs text-gray-400">{p.phone_number}</span>
                      </button>
                    ))}
                  </div>
                )}
                {bookPatientId && (
                  <p className="mt-1 text-xs text-green-600">
                    Selected: {patients.find((p) => p.id === bookPatientId)?.name || bookPatientId}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Reason</label>
                <input
                  value={bookReason}
                  onChange={(e) => setBookReason(e.target.value)}
                  className="block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder-gray-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  placeholder="Consultation, Follow-up, etc."
                />
              </div>

              <div className="flex justify-end gap-3 border-t border-gray-100 pt-4">
                <button
                  type="button"
                  onClick={closeBookModal}
                  className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending || !bookDoctorId || !bookDate || !bookSlot || !bookPatientId}
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  {createMutation.isPending ? 'Booking...' : 'Book'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
