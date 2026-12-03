/**
 * Cuisine labels may start with a flag emoji ("🇸🇳 Sénégalaise"). Windows
 * shows flags as two letters ("SN"), so the home strips them.
 */
export function plainCuisineLabel(label: string | null | undefined): string {
  return (label ?? '').replace(/[\u{1F1E6}-\u{1F1FF}]/gu, '').trim()
}
