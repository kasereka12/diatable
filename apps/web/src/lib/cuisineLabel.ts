/**
 * Cuisine labels typed by vendors may carry emojis (a flag before
 * "Sénégalaise", a plate before "Autre"). The site shows no emoji (Lucide icons only): they are removed
 * here, flags included (Windows would show them as two letters, "SN").
 */
const EMOJI = /(?:\p{Regional_Indicator}|(?![©®™])\p{Extended_Pictographic}|️|‍)/gu

export function stripEmoji(text: string | null | undefined): string {
  return (text ?? '').replace(EMOJI, '').replace(/\s{2,}/g, ' ').trim()
}

export function plainCuisineLabel(label: string | null | undefined): string {
  return stripEmoji(label)
}
