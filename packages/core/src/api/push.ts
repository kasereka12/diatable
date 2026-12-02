import type { DiaTableClient } from './client'

// Push tokens of the mobile app (table push_tokens). Writes go through two
// SECURITY DEFINER functions so a phone that changes account moves its
// token to the new user (see migration 20261206_push_tokens.sql).

type PushRpc = {
  rpc: (fn: 'register_push_token' | 'unregister_push_token', args: Record<string, string>) => PromiseLike<{ error: Error | null }>
}
const rpc = (client: DiaTableClient) => client as unknown as PushRpc

export async function registerPushToken(client: DiaTableClient, token: string, platform: 'ios' | 'android'): Promise<void> {
  const { error } = await rpc(client).rpc('register_push_token', { p_token: token, p_platform: platform })
  if (error) throw error
}

export async function unregisterPushToken(client: DiaTableClient, token: string): Promise<void> {
  const { error } = await rpc(client).rpc('unregister_push_token', { p_token: token })
  if (error) throw error
}
