import { useCallback, useEffect, useMemo, useState } from 'react'
import { randomUUID } from 'expo-crypto'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  fetchConversation,
  fetchConversations,
  fetchMessages,
  fetchUnreadByConversation,
  getOrCreateConversation,
  markConversationRead,
  queryKeys,
  sendMessage,
  type MessageRow,
} from '@diatable/core'
import { useSession } from '@/auth/SessionProvider'
import { supabase } from '@/lib/supabase'

/** Key + fetcher of the inbox, shared with the tab prefetch (client layout). */
export const conversationsQuery = (userId: string | undefined) => ({
  queryKey: queryKeys.conversations(userId),
  queryFn: () => fetchConversations(supabase, userId as string),
})

/** The signed-in user's conversations, most recent first. */
export function useConversations() {
  const { session } = useSession()
  const userId = session?.user.id
  return useQuery({
    ...conversationsQuery(userId),
    enabled: !!userId,
  })
}

/** Unread messages sent to the user: per conversation, and the total (tab badge). */
export function useUnreadMessages() {
  const { session } = useSession()
  const userId = session?.user.id
  const query = useQuery({
    queryKey: queryKeys.unreadMessages(userId),
    queryFn: () => fetchUnreadByConversation(supabase, userId as string),
    enabled: !!userId,
  })
  const byConversation: Record<string, number> = (userId && query.data) || {}
  const total = Object.values(byConversation).reduce((a, b) => a + b, 0)
  return { byConversation, total }
}

/**
 * Inbox listener, mounted once in the client tabs (like the web's
 * MessageContext): any new message the user can see (RLS) refreshes the
 * conversation list and the unread badge.
 */
export function useInboxRealtime() {
  const queryClient = useQueryClient()
  const { session } = useSession()
  const userId = session?.user.id

  useEffect(() => {
    if (!userId) return
    const channel = supabase
      .channel(`inbox-${userId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, () => {
        void queryClient.invalidateQueries({ queryKey: queryKeys.conversations(userId) })
        void queryClient.invalidateQueries({ queryKey: queryKeys.unreadMessages(userId) })
      })
      .subscribe()
    return () => { void supabase.removeChannel(channel) }
  }, [queryClient, userId])
}

/** A message of the chat; mine and not yet confirmed by the server: 'sending' or 'failed'. */
export type ChatMessage = MessageRow & { status?: 'sending' | 'failed' }

/**
 * One conversation: header data, messages (oldest first) kept live through a
 * realtime channel on this conversation, read receipts, and sending.
 */
export function useChat(conversationId: string) {
  const queryClient = useQueryClient()
  const { session } = useSession()
  const userId = session?.user.id
  const messagesKey = queryKeys.messages(conversationId)

  const conversation = useQuery({
    queryKey: queryKeys.conversation(conversationId),
    queryFn: () => fetchConversation(supabase, conversationId),
    enabled: !!userId && !!conversationId,
  })

  const messages = useQuery({
    queryKey: messagesKey,
    queryFn: () => fetchMessages(supabase, conversationId),
    enabled: !!userId && !!conversationId,
  })

  // Mark the other side's messages read when the chat opens and whenever one arrives.
  const lastIncoming = messages.data?.findLast(m => m.sender_id !== userId)?.id
  useEffect(() => {
    if (!userId || !lastIncoming) return
    markConversationRead(supabase, conversationId, userId)
      .then(() => {
        void queryClient.invalidateQueries({ queryKey: queryKeys.unreadMessages(userId) })
        void queryClient.invalidateQueries({ queryKey: queryKeys.conversations(userId) })
      })
      .catch(() => { /* read receipts are best effort */ })
  }, [conversationId, lastIncoming, queryClient, userId])

  // Live messages for this conversation.
  useEffect(() => {
    if (!userId || !conversationId) return
    const key = queryKeys.messages(conversationId)
    const channel = supabase
      .channel(`chat-${conversationId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages', filter: `conversation_id=eq.${conversationId}` },
        payload => {
          const msg = payload.new as MessageRow
          queryClient.setQueryData<MessageRow[]>(key, (old = []) =>
            old.some(m => m.id === msg.id) ? old : [...old, msg])
        },
      )
      .subscribe()
    return () => { void supabase.removeChannel(channel) }
  }, [conversationId, queryClient, userId])

  // Optimistic sending: the bubble shows at once ('sending'), joins the list
  // when the server confirms, or stays as 'failed' with a retry.
  const [outbox, setOutbox] = useState<ChatMessage[]>([])

  const deliver = useCallback((message: ChatMessage) => {
    setOutbox(list => list.map(m => (m.id === message.id ? { ...m, status: 'sending' } : m)))
    sendMessage(supabase, conversationId, message.sender_id as string, message.content, message.id)
      .then(() => {
        queryClient.setQueryData<MessageRow[]>(messagesKey, (old = []) =>
          old.some(m => m.id === message.id) ? old : [...old, { ...message, status: undefined } as MessageRow])
        setOutbox(list => list.filter(m => m.id !== message.id))
        // Realtime normally delivers it too; a refetch covers a dropped socket.
        void queryClient.invalidateQueries({ queryKey: messagesKey })
      })
      .catch(() => setOutbox(list => list.map(m => (m.id === message.id ? { ...m, status: 'failed' } : m))))
  }, [conversationId, messagesKey, queryClient])

  const send = useCallback((text: string) => {
    const content = text.trim()
    if (!content || !userId) return
    const message = {
      id: randomUUID(),
      conversation_id: conversationId,
      sender_id: userId,
      content,
      is_read: false,
      created_at: new Date().toISOString(),
      status: 'sending',
    } as ChatMessage
    setOutbox(list => [...list, message])
    deliver(message)
  }, [conversationId, deliver, userId])

  const retry = useCallback((id: string) => {
    const message = outbox.find(m => m.id === id)
    if (message) deliver(message)
  }, [deliver, outbox])

  /** Server messages, then mine still on their way (oldest first). */
  const list = useMemo<ChatMessage[]>(() => {
    const stored = messages.data ?? []
    return [...stored, ...outbox.filter(o => !stored.some(m => m.id === o.id))]
  }, [messages.data, outbox])

  return { userId, conversation, messages, list, send, retry }
}

/** Opens (or creates) the customer's conversation with a table. */
export function useStartConversation() {
  const { session } = useSession()
  const userId = session?.user.id
  return useMutation({
    mutationFn: (restaurant: { id: string; owner_id: string | null }) =>
      getOrCreateConversation(supabase, userId as string, restaurant),
  })
}
