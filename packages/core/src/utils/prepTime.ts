// Preparation time windows (minutes). A dish has a window once the vendor
// has entered both its min and max; a restaurant's window is computed in the
// database from its dishes (fastest min – slowest max). Unknown: null, and
// the apps show no time rather than a made-up one.

// A type (not an interface) so it can be passed as i18n interpolation values.
export type PrepWindow = {
  min: number
  max: number
}

/** The window from a min/max pair, or null when either bound is missing. */
export function prepWindow(min: number | null | undefined, max: number | null | undefined): PrepWindow | null {
  if (min == null || max == null || min <= 0 || max < min) return null
  return { min, max }
}

/**
 * Window of an order: the dishes are cooked in parallel, so the order is
 * ready when its slowest dish is (largest min – largest max). Dishes without
 * a window are skipped; none known: null.
 */
export function orderPrepWindow(dishes: { prep_time_min: number | null; prep_time_max: number | null }[]): PrepWindow | null {
  const known = dishes.map(d => prepWindow(d.prep_time_min, d.prep_time_max)).filter((w): w is PrepWindow => w !== null)
  if (known.length === 0) return null
  return {
    min: Math.max(...known.map(w => w.min)),
    max: Math.max(...known.map(w => w.max)),
  }
}

/** Adds the same number of minutes (travel time) to both bounds. */
export function shiftWindow(window: PrepWindow, minutes: number): PrepWindow {
  return { min: window.min + minutes, max: window.max + minutes }
}
