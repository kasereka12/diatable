import type { DiaTableClient } from './client'
import type { Conversation, Message } from '../types/supabase'
import { messageSchema } from '../validation/schemas'

// Customer ↔ table messaging, same tables and rules as the web
// (conversations / messages, RLS: participants only). The notify_new_message
// trigger notifies the other side and updates last_message / last_message_at.

export interface ConversationWithParties extends Conversation {
  restaurant: { id?: string; name: string; image_url: string | null; type?: 'restaurant' | 'homecook' | 'popup'; cuisine_label?: string | null } | null
  customer: { full_name: string | null } | null
  /** Set by the database (migration 20261241): readable by the vendor, unlike the profile. */
  customer_name?: string | null
}

/** Name of the other side of a conversation, as the user sees it. */
export function conversationPartnerName(c: ConversationWithParties, userId: string | null | undefined): string {
  return ((c.customer_id === userId ? c.restaurant?.name : (c.customer_name || c.customer?.full_name)) ?? '').trim()
}

export type MessageRow = Message

export const MESSAGES_PAGE = 200

// The hand-written Database type lacks the Relationships newer supabase-js
// expects, so writes are typed `never` (the web casts the same way).
type Writable = {
  insert: (row: Record<string, unknown>) => { select: (c: string) => { single: () => PromiseLike<{ data: { id: string } | null; error: Error | null }> } } & PromiseLike<{ error: Error | null }>
  update: (row: Record<string, unknown>) => { eq: (c: string, v: string) => { neq: (c: string, v: string) => { eq: (c: string, v: boolean) => PromiseLike<{ error: Error | null }> } } }
}
const writable = (client: DiaTableClient, table: 'conversations' | 'messages') => client.from(table) as unknown as Writable

/** The user's conversations, most recent first. */
export async function fetchConversations(client: DiaTableClient, userId: string): Promise<ConversationWithParties[]> {
  const { data, error } = await client
    .from('conversations')
    .select('*, restaurant:restaurants(id, name, image_url, type, cuisine_label), customer:profiles!conversations_customer_id_fkey(full_name)')
    .or(`customer_id.eq.${userId},vendor_id.eq.${userId}`)
    .order('last_message_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as unknown as ConversationWithParties[]
}

/** One conversation (header of the chat screen). */
export async function fetchConversation(client: DiaTableClient, conversationId: string): Promise<ConversationWithParties | null> {
  const { data, error } = await client
    .from('conversations')
    .select('*, restaurant:restaurants(id, name, image_url, type, cuisine_label), customer:profiles!conversations_customer_id_fkey(full_name)')
    .eq('id', conversationId)
    .maybeSingle()
  if (error) throw error
  return (data as unknown as ConversationWithParties | null) ?? null
}

/** Messages of a conversation, oldest first (last MESSAGES_PAGE). */
export async function fetchMessages(client: DiaTableClient, conversationId: string): Promise<MessageRow[]> {
  const { data, error } = await client
    .from('messages')
    .select('*')
    .eq('conversation_id', conversationId)
    .order('created_at', { ascending: false })
    .limit(MESSAGES_PAGE)
  if (error) throw error
  return ((data ?? []) as MessageRow[]).reverse()
}

/** Sends a message (validated like the web: non-empty, trimmed). */
/**
 * Sends a message. `id` (a UUID made by the app) lets the screen show the
 * bubble before the server answers and match it with the realtime event; a
 * retry with the same id after a lost answer is not stored twice.
 */
export async function sendMessage(client: DiaTableClient, conversationId: string, senderId: string, text: string, id?: string): Promise<void> {
  const parsed = messageSchema.safeParse({ text })
  if (!parsed.success) throw new Error('empty')
  const { error } = await writable(client, 'messages').insert({
    ...(id ? { id } : {}),
    conversation_id: conversationId,
    sender_id: senderId,
    content: parsed.data.text,
  })
  // 23505: this id is already stored (the first try did arrive).
  if (error && !(id && (error as Error & { code?: string }).code === '23505')) throw error
}

/** Marks the other side's messages in this conversation as read. */
export async function markConversationRead(client: DiaTableClient, conversationId: string, userId: string): Promise<void> {
  const { error } = await writable(client, 'messages')
    .update({ is_read: true })
    .eq('conversation_id', conversationId)
    .neq('sender_id', userId)
    .eq('is_read', false)
  if (error) throw error
}

/** Unread messages sent to this user, per conversation id (badge = sum). */
export async function fetchUnreadByConversation(client: DiaTableClient, userId: string): Promise<Record<string, number>> {
  const { data: convs, error } = await client
    .from('conversations')
    .select('id')
    .or(`customer_id.eq.${userId},vendor_id.eq.${userId}`)
  if (error) throw error
  const ids = ((convs ?? []) as { id: string }[]).map(c => c.id)
  if (ids.length === 0) return {}
  const { data, error: unreadError } = await client
    .from('messages')
    .select('conversation_id')
    .neq('sender_id', userId)
    .eq('is_read', false)
    .in('conversation_id', ids)
  if (unreadError) throw unreadError
  const counts: Record<string, number> = {}
  for (const m of (data ?? []) as { conversation_id: string | null }[]) {
    if (m.conversation_id) counts[m.conversation_id] = (counts[m.conversation_id] ?? 0) + 1
  }
  return counts
}

/** The customer's conversation with a table, created on first contact (one per customer + table). */
export async function getOrCreateConversation(
  client: DiaTableClient,
  customerId: string,
  restaurant: { id: string; owner_id: string | null },
): Promise<string> {
  const { data: existing, error } = await client
    .from('conversations')
    .select('id')
    .eq('customer_id', customerId)
    .eq('restaurant_id', restaurant.id)
    .maybeSingle()
  if (error) throw error
  if (existing) return (existing as { id: string }).id
  const { data: created, error: createError } = await writable(client, 'conversations')
    .insert({ customer_id: customerId, vendor_id: restaurant.owner_id, restaurant_id: restaurant.id })
    .select('id')
    .single()
  if (createError || !created) throw createError ?? new Error('conversation')
  return created.id
}
