import type { DiaTableClient } from './client'
import { contactSchema } from '../validation/schemas'

export interface ContactInput {
  name: string
  email: string
  /** The subject label, as the web stores it. */
  reason: string
  message: string
}

/** "Contact us" form: one row in contact_messages (insert-only for the public), read by the admins. */
export async function sendContactMessage(client: DiaTableClient, input: ContactInput): Promise<void> {
  const parsed = contactSchema.safeParse(input)
  if (!parsed.success) throw new Error('invalid')
  const table = client.from('contact_messages') as unknown as { insert: (row: Record<string, unknown>) => PromiseLike<{ error: Error | null }> }
  const { error } = await table.insert({
    name: parsed.data.name.trim(),
    email: parsed.data.email.trim(),
    reason: parsed.data.reason || null,
    message: parsed.data.message.trim(),
  })
  if (error) throw error
}
