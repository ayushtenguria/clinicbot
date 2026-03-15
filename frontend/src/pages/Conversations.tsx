import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { MessageSquare, Loader2, ChevronLeft, ChevronRight, CheckCircle2, ArrowLeft } from 'lucide-react'
import { cn } from '../lib/utils'
import { getConversations, getConversation, updateConversationStatus } from '../api/conversations'
import { format } from 'date-fns'
import type { Conversation, ConversationDetail } from '../types'

const statusFilters = ['all', 'active', 'resolved'] as const
type StatusFilter = (typeof statusFilters)[number]

export default function Conversations() {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [page, setPage] = useState(1)
  const [showChat, setShowChat] = useState(false)
  const queryClient = useQueryClient()

  const { data: listData, isLoading: listLoading } = useQuery({
    queryKey: ['conversations', statusFilter, page],
    queryFn: () =>
      getConversations({
        page,
        page_size: 20,
        status: statusFilter === 'all' ? undefined : statusFilter,
      }),
  })

  const { data: detail, isLoading: detailLoading } = useQuery<ConversationDetail>({
    queryKey: ['conversation', selectedId],
    queryFn: () => getConversation(selectedId!),
    enabled: !!selectedId,
  })

  const resolveMutation = useMutation({
    mutationFn: (id: string) => updateConversationStatus(id, 'resolved'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['conversations'] })
      queryClient.invalidateQueries({ queryKey: ['conversation', selectedId] })
    },
  })

  const conversations = listData?.items ?? []
  const totalPages = listData?.total_pages ?? 1

  function selectConversation(conv: Conversation) {
    setSelectedId(conv.id)
    setShowChat(true)
  }

  function formatTime(dateStr: string) {
    try {
      return format(new Date(dateStr), 'MMM d, h:mm a')
    } catch {
      return dateStr
    }
  }

  function formatMessageTime(dateStr: string) {
    try {
      return format(new Date(dateStr), 'h:mm a')
    } catch {
      return ''
    }
  }

  // Conversation list panel
  const listPanel = (
    <div className={cn(
      'flex flex-col border-r border-gray-200 bg-white',
      showChat ? 'hidden lg:flex' : 'flex',
      'lg:w-1/3 w-full h-full'
    )}>
      {/* Status filter */}
      <div className="flex gap-1 border-b border-gray-200 p-3">
        {statusFilters.map((s) => (
          <button
            key={s}
            onClick={() => { setStatusFilter(s); setPage(1) }}
            className={cn(
              'rounded-lg px-3 py-1.5 text-sm font-medium capitalize transition-colors',
              statusFilter === s
                ? 'bg-indigo-100 text-indigo-700'
                : 'text-gray-500 hover:bg-gray-100 hover:text-gray-700'
            )}
          >
            {s}
          </button>
        ))}
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto">
        {listLoading ? (
          <div className="flex items-center justify-center py-10">
            <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
          </div>
        ) : conversations.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 text-gray-400">
            <MessageSquare className="mb-2 h-8 w-8" />
            <p className="text-sm">No conversations found.</p>
          </div>
        ) : (
          conversations.map((conv) => (
            <button
              key={conv.id}
              onClick={() => selectConversation(conv)}
              className={cn(
                'w-full border-b border-gray-100 px-4 py-3 text-left transition-colors hover:bg-gray-50',
                selectedId === conv.id && 'bg-indigo-50'
              )}
            >
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-gray-900 truncate">
                  {conv.patient?.name || conv.whatsapp_number}
                </p>
                <span
                  className={cn(
                    'ml-2 shrink-0 rounded-full px-2 py-0.5 text-xs font-medium',
                    conv.status === 'active'
                      ? 'bg-green-50 text-green-700'
                      : 'bg-gray-100 text-gray-600'
                  )}
                >
                  {conv.status}
                </span>
              </div>
              <p className="mt-1 text-xs text-gray-500 truncate">
                {conv.summary || 'No summary available'}
              </p>
              <p className="mt-1 text-xs text-gray-400">
                {formatTime(conv.updated_at || conv.created_at)}
              </p>
            </button>
          ))
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-gray-200 px-4 py-2">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1}
            className="rounded p-1 text-gray-500 hover:bg-gray-100 disabled:opacity-30"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <span className="text-xs text-gray-500">
            Page {page} of {totalPages}
          </span>
          <button
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page >= totalPages}
            className="rounded p-1 text-gray-500 hover:bg-gray-100 disabled:opacity-30"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
      )}
    </div>
  )

  // Chat transcript panel
  const chatPanel = (
    <div className={cn(
      'flex flex-col bg-gray-50',
      showChat ? 'flex' : 'hidden lg:flex',
      'lg:w-2/3 w-full h-full'
    )}>
      {!selectedId ? (
        <div className="flex flex-1 flex-col items-center justify-center text-gray-400">
          <MessageSquare className="mb-3 h-12 w-12" />
          <p className="text-sm">Select a conversation to view</p>
        </div>
      ) : detailLoading ? (
        <div className="flex flex-1 items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
        </div>
      ) : detail ? (
        <>
          {/* Chat header */}
          <div className="flex items-center justify-between border-b border-gray-200 bg-white px-4 py-3">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setShowChat(false)}
                className="rounded p-1 text-gray-500 hover:bg-gray-100 lg:hidden"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
              <div>
                <p className="text-sm font-semibold text-gray-900">
                  {detail.patient_name || detail.whatsapp_number}
                </p>
                <p className="text-xs text-gray-500">{detail.whatsapp_number}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  'rounded-full px-2.5 py-1 text-xs font-medium',
                  detail.status === 'active'
                    ? 'bg-green-50 text-green-700'
                    : 'bg-gray-100 text-gray-600'
                )}
              >
                {detail.status}
              </span>
              {detail.status === 'active' && (
                <button
                  onClick={() => resolveMutation.mutate(detail.id)}
                  disabled={resolveMutation.isPending}
                  className="flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  {resolveMutation.isPending ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-3 w-3" />
                  )}
                  Resolve
                </button>
              )}
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
            {detail.messages.length === 0 ? (
              <p className="text-center text-sm text-gray-400">No messages yet.</p>
            ) : (
              detail.messages.map((msg) => {
                const isUser = msg.role === 'user'
                return (
                  <div
                    key={msg.id}
                    className={cn('flex', isUser ? 'justify-end' : 'justify-start')}
                  >
                    <div
                      className={cn(
                        'max-w-[75%] px-4 py-2.5',
                        isUser
                          ? 'bg-green-100 text-green-900 rounded-2xl rounded-br-md'
                          : 'bg-white border border-gray-200 text-gray-900 rounded-2xl rounded-bl-md'
                      )}
                    >
                      <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                      <p
                        className={cn(
                          'mt-1 text-[10px]',
                          isUser ? 'text-green-600 text-right' : 'text-gray-400'
                        )}
                      >
                        {formatMessageTime(msg.created_at)}
                      </p>
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </>
      ) : null}
    </div>
  )

  return (
    <div className="flex h-[calc(100vh-8rem)] overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
      {listPanel}
      {chatPanel}
    </div>
  )
}
