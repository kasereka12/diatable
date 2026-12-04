// Delivery slots for "order for later": 30-minute windows, today and
// tomorrow, inside the restaurant's opening hours and far enough ahead for
// the kitchen and the ride. Hours use the same French strings as
// scheduleParser ("Lun–Sam : 11h30 – 22h00", "Tous les jours : 10h – 23h"…).

const DAY_MAP: Record<string, number> = {
  lun: 1, lundi: 1, mar: 2, mardi: 2, mer: 3, mercredi: 3, jeu: 4, jeudi: 4,
  ven: 5, vendredi: 5, sam: 6, samedi: 6, dim: 0, dimanche: 0,
}

function minutes(str: string): number | null {
  const m = str.trim().match(/^(\d{1,2})h(\d{0,2})$/i)
  return m ? parseInt(m[1]) * 60 + (m[2] ? parseInt(m[2]) : 0) : null
}

function days(str: string): number[] | null {
  const s = str.trim().toLowerCase()
  if (/tous\s*(les)?\s*jours/.test(s)) return [0, 1, 2, 3, 4, 5, 6]
  if (/week[ -]?ends?\s*(uniquement)?/.test(s)) return [6, 0]
  const range = s.match(/^([a-z]+)\s*(?:[–-]|au)\s*([a-z]+)$/)
  if (range) {
    const start = DAY_MAP[range[1]]
    const end = DAY_MAP[range[2]]
    if (start === undefined || end === undefined) return null
    const out: number[] = []
    for (let d = start, i = 0; i <= 6; i++, d = (d + 1) % 7) { out.push(d); if (d === end) break }
    return out
  }
  const single = DAY_MAP[s]
  return single !== undefined ? [single] : null
}

/**
 * Opening windows (minutes from midnight) on a given weekday, or null when
 * the hours cannot be read. A window past midnight ends at 24:00 here.
 */
export function openWindowsOn(hours: string | null | undefined, weekday: number): [number, number][] | null {
  if (!hours || !hours.trim()) return null
  const out: [number, number][] = []
  let parsed = false
  for (const seg of hours.split(/[/\n;]+/)) {
    const time = seg.match(/(\d{1,2}h\d{0,2})\s*[–-]\s*(\d{1,2}h\d{0,2})/i)
    if (!time) continue
    const open = minutes(time[1])
    const close = minutes(time[2])
    if (open === null || close === null) continue
    parsed = true
    const dayPart = seg.slice(0, time.index).replace(/[:·]/g, '').trim()
    const list = (dayPart ? days(dayPart) : null) ?? [0, 1, 2, 3, 4, 5, 6]
    if (list.includes(weekday)) out.push([open, close <= open ? 24 * 60 : close])
  }
  return parsed ? out : null
}

export interface DeliverySlot {
  /** 0 today, 1 tomorrow. */
  day: 0 | 1
  start: Date
  end: Date
}

/** Default window when the restaurant's hours cannot be read. */
const FALLBACK: [number, number][] = [[11 * 60, 22 * 60]]
const STEP = 30

/**
 * Slots of 30 minutes for today and tomorrow. A slot is offered when it
 * starts at least `leadMin` from now (preparation + ride) and fits inside an
 * opening window.
 */
export function deliverySlots(hours: string | null | undefined, leadMin: number, now = new Date()): DeliverySlot[] {
  const earliest = now.getTime() + Math.max(20, leadMin) * 60_000
  const slots: DeliverySlot[] = []
  for (const day of [0, 1] as const) {
    const base = new Date(now)
    base.setHours(0, 0, 0, 0)
    base.setDate(base.getDate() + day)
    const windows = openWindowsOn(hours, base.getDay()) ?? FALLBACK
    for (const [open, close] of windows) {
      const first = Math.ceil(open / STEP) * STEP
      for (let m = first; m + STEP <= close; m += STEP) {
        const start = new Date(base.getTime() + m * 60_000)
        if (start.getTime() < earliest) continue
        slots.push({ day, start, end: new Date(start.getTime() + STEP * 60_000) })
      }
    }
  }
  return slots.sort((a, b) => a.start.getTime() - b.start.getTime())
}
