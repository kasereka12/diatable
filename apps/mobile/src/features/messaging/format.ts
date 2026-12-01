/** Message time: "14:05" today, "Hier" yesterday, "12 nov." before. */
export function formatMessageTime(iso: string, language: string, yesterday: string): string {
  const locale = language === 'en' ? 'en-GB' : 'fr-FR'
  const d = new Date(iso)
  const now = new Date()
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  if (d.getTime() >= startOfToday) return d.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })
  if (d.getTime() >= startOfToday - 86_400_000) return yesterday
  return d.toLocaleDateString(locale, { day: 'numeric', month: 'short' })
}

/** Clock time only, under a chat bubble. */
export function formatClock(iso: string, language: string): string {
  return new Date(iso).toLocaleTimeString(language === 'en' ? 'en-GB' : 'fr-FR', { hour: '2-digit', minute: '2-digit' })
}
