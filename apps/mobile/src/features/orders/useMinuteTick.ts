import { useEffect, useState } from 'react'

/** The current time, refreshed every minute (live arrival times move with it). */
export function useMinuteTick(enabled = true): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    if (!enabled) return
    const id = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(id)
  }, [enabled])
  return now
}
