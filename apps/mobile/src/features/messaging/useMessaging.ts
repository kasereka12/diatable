import { useEffect } from 'react'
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

  const send = useMutation({
    mutationFn: (text: string) => sendMessage(supabase, conversationId, userId as string, text),
    // Realtime normally delivers the new message; refetch covers a dropped socket.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: messagesKey }),
  })

  return { userId, conversation, messages, send }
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
