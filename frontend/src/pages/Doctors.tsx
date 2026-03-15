import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Plus,
  Stethoscope,
  Pencil,
  Trash2,
  X,
  Loader2,
  Phone,
  Mail,
} from 'lucide-react'
import { cn } from '../lib/utils'
import * as doctorsApi from '../api/doctors'
import type { Doctor } from '../types'

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

interface DoctorFormData {
  name: string
  specialization: string
  qualification: string
  phone_number: string
  email: string
  bio: string
  consultation_duration_minutes: number
  consultation_fee: number
  max_daily_appointments: number
  schedules: { day_of_week: number; start_time: string; end_time: string; is_active: boolean }[]
}

const emptyForm: DoctorFormData = {
  name: '',
  specialization: '',
  qualification: '',
  phone_number: '',
  email: '',
  bio: '',
  consultation_duration_minutes: 30,
  consultation_fee: 0,
  max_daily_appointments: 20,
  schedules: [],
}

export default function Doctors() {
  const [showModal, setShowModal] = useState(false)
  const [editingDoctor, setEditingDoctor] = useState<Doctor | null>(null)
  const [form, setForm] = useState<DoctorFormData>(emptyForm)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const queryClient = useQueryClient()

  const { data, isLoading } = useQuery({
    queryKey: ['doctors'],
    queryFn: () => doctorsApi.getDoctors(1, 100),
  })

  const createMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) => doctorsApi.createDoctor(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['doctors'] })
      closeModal()
    },
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Record<string, unknown> }) =>
      doctorsApi.updateDoctor(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['doctors'] })
      closeModal()
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => doctorsApi.deleteDoctor(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['doctors'] })
      setDeleteId(null)
    },
  })

  function openAdd() {
    setEditingDoctor(null)
    setForm(emptyForm)
    setShowModal(true)
  }

  function openEdit(doctor: Doctor) {
    setEditingDoctor(doctor)
    setForm({
      name: doctor.name,
      specialization: doctor.specialization || '',
      qualification: doctor.qualification || '',
      phone_number: doctor.phone_number || '',
      email: doctor.email || '',
      bio: doctor.bio || '',
      consultation_duration_minutes: doctor.consultation_duration_minutes,
      consultation_fee: doctor.consultation_fee || 0,
      max_daily_appointments: doctor.max_daily_appointments,
      schedules: doctor.schedules?.map((s) => ({
        day_of_week: s.day_of_week,
        start_time: s.start_time,
        end_time: s.end_time,
        is_active: s.is_active,
      })) || [],
    })
    setShowModal(true)
  }

  function closeModal() {
    setShowModal(false)
    setEditingDoctor(null)
    setForm(emptyForm)
  }

  function toggleDay(dayIndex: number) {
    const existing = form.schedules.find((s) => s.day_of_week === dayIndex)
    if (existing) {
      setForm({
        ...form,
        schedules: form.schedules.filter((s) => s.day_of_week !== dayIndex),
      })
    } else {
      setForm({
        ...form,
        schedules: [
          ...form.schedules,
          { day_of_week: dayIndex, start_time: '09:00', end_time: '17:00', is_active: true },
        ],
      })
    }
  }

  function updateScheduleTime(dayIndex: number, field: 'start_time' | 'end_time', value: string) {
    setForm({
      ...form,
      schedules: form.schedules.map((s) =>
        s.day_of_week === dayIndex ? { ...s, [field]: value } : s,
      ),
    })
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const payload = {
      name: form.name,
      specialization: form.specialization || undefined,
      qualification: form.qualification || undefined,
      phone_number: form.phone_number || undefined,
      email: form.email || undefined,
      bio: form.bio || undefined,
      consultation_duration_minutes: form.consultation_duration_minutes,
      consultation_fee: form.consultation_fee || undefined,
      max_daily_appointments: form.max_daily_appointments,
      schedules: form.schedules,
    }
    if (editingDoctor) {
      updateMutation.mutate({ id: editingDoctor.id, payload })
    } else {
      createMutation.mutate(payload)
    }
  }

  const doctors = data?.items || []
  const isSaving = createMutation.isPending || updateMutation.isPending

  const inputClass =
    'block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder-gray-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20'

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-gray-900">Doctors</h2>
        <button
          onClick={openAdd}
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          Add Doctor
        </button>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
        </div>
      ) : doctors.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-gray-200 bg-white py-20 shadow-sm">
          <Stethoscope className="mb-4 h-12 w-12 text-gray-300" />
          <h3 className="text-lg font-semibold text-gray-900">No doctors yet</h3>
          <p className="mt-1 text-sm text-gray-500">Add your first doctor to get started.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {doctors.map((doctor) => (
            <div
              key={doctor.id}
              className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm"
            >
              <div className="mb-3 flex items-start justify-between">
                <div>
                  <h3 className="font-semibold text-gray-900">{doctor.name}</h3>
                  {doctor.specialization && (
                    <p className="text-sm text-gray-500">{doctor.specialization}</p>
                  )}
                </div>
                <span
                  className={cn(
                    'rounded-full px-2.5 py-0.5 text-xs font-medium',
                    doctor.is_active
                      ? 'bg-green-50 text-green-700'
                      : 'bg-gray-100 text-gray-500',
                  )}
                >
                  {doctor.is_active ? 'Active' : 'Inactive'}
                </span>
              </div>

              <div className="mb-4 space-y-1.5 text-sm text-gray-600">
                {doctor.phone_number && (
                  <div className="flex items-center gap-2">
                    <Phone className="h-3.5 w-3.5 text-gray-400" />
                    {doctor.phone_number}
                  </div>
                )}
                {doctor.email && (
                  <div className="flex items-center gap-2">
                    <Mail className="h-3.5 w-3.5 text-gray-400" />
                    {doctor.email}
                  </div>
                )}
                {doctor.consultation_fee != null && doctor.consultation_fee > 0 && (
                  <p className="text-indigo-600 font-medium">
                    Fee: ${doctor.consultation_fee}
                  </p>
                )}
              </div>

              <div className="flex gap-2 border-t border-gray-100 pt-3">
                <button
                  onClick={() => openEdit(doctor)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit
                </button>
                <button
                  onClick={() => setDeleteId(doctor.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Delete Confirmation */}
      {deleteId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-semibold text-gray-900">Delete Doctor</h3>
            <p className="mt-2 text-sm text-gray-500">
              Are you sure you want to delete this doctor? This action cannot be undone.
            </p>
            <div className="mt-4 flex justify-end gap-3">
              <button
                onClick={() => setDeleteId(null)}
                className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={() => deleteMutation.mutate(deleteId)}
                disabled={deleteMutation.isPending}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
              >
                {deleteMutation.isPending ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add/Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 backdrop-blur-sm py-8">
          <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl">
            <div className="mb-5 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-gray-900">
                {editingDoctor ? 'Edit Doctor' : 'Add Doctor'}
              </h3>
              <button onClick={closeModal} className="text-gray-400 hover:text-gray-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <label className="mb-1 block text-sm font-medium text-gray-700">Name *</label>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className={inputClass}
                    placeholder="Dr. John Smith"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    Specialization
                  </label>
                  <input
                    value={form.specialization}
                    onChange={(e) => setForm({ ...form, specialization: e.target.value })}
                    className={inputClass}
                    placeholder="Cardiology"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    Qualification
                  </label>
                  <input
                    value={form.qualification}
                    onChange={(e) => setForm({ ...form, qualification: e.target.value })}
                    className={inputClass}
                    placeholder="MBBS, MD"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">Phone</label>
                  <input
                    value={form.phone_number}
                    onChange={(e) => setForm({ ...form, phone_number: e.target.value })}
                    className={inputClass}
                    placeholder="+91 98765 43210"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">Email</label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className={inputClass}
                    placeholder="doctor@clinic.com"
                  />
                </div>
                <div className="col-span-2">
                  <label className="mb-1 block text-sm font-medium text-gray-700">Bio</label>
                  <textarea
                    value={form.bio}
                    onChange={(e) => setForm({ ...form, bio: e.target.value })}
                    rows={2}
                    className={inputClass}
                    placeholder="Brief description..."
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    Duration (min)
                  </label>
                  <input
                    type="number"
                    min={5}
                    value={form.consultation_duration_minutes}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        consultation_duration_minutes: parseInt(e.target.value) || 30,
                      })
                    }
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">Fee ($)</label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={form.consultation_fee}
                    onChange={(e) =>
                      setForm({ ...form, consultation_fee: parseFloat(e.target.value) || 0 })
                    }
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    Max Daily Appts
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={form.max_daily_appointments}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        max_daily_appointments: parseInt(e.target.value) || 20,
                      })
                    }
                    className={inputClass}
                  />
                </div>
              </div>

              {/* Weekly Schedule */}
              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700">
                  Weekly Schedule
                </label>
                <div className="space-y-2">
                  {DAYS.map((day, idx) => {
                    const sched = form.schedules.find((s) => s.day_of_week === idx)
                    return (
                      <div key={day} className="flex items-center gap-3">
                        <label className="flex w-24 items-center gap-2 text-sm">
                          <input
                            type="checkbox"
                            checked={!!sched}
                            onChange={() => toggleDay(idx)}
                            className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                          />
                          {day.slice(0, 3)}
                        </label>
                        {sched && (
                          <>
                            <input
                              type="time"
                              value={sched.start_time}
                              onChange={(e) =>
                                updateScheduleTime(idx, 'start_time', e.target.value)
                              }
                              className="rounded-lg border border-gray-300 px-2 py-1.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                            />
                            <span className="text-gray-400">to</span>
                            <input
                              type="time"
                              value={sched.end_time}
                              onChange={(e) =>
                                updateScheduleTime(idx, 'end_time', e.target.value)
                              }
                              className="rounded-lg border border-gray-300 px-2 py-1.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                            />
                          </>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>

              <div className="flex justify-end gap-3 border-t border-gray-100 pt-4">
                <button
                  type="button"
                  onClick={closeModal}
                  className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  {isSaving ? 'Saving...' : editingDoctor ? 'Update' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
