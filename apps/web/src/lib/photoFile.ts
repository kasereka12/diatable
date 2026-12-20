// Photos the storage buckets accept (migration 20261240). The server refuses
// anything else; checking here first tells the user why, before the upload.

const PHOTO_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

export const PHOTO_MAX_BYTES = 10 * 1024 * 1024
export const AVATAR_MAX_BYTES = 5 * 1024 * 1024

/** A JPEG, PNG or WebP file within the size limit. */
export function isAllowedPhoto(file: File, maxBytes = PHOTO_MAX_BYTES): boolean {
  return file.type in PHOTO_TYPES && file.size > 0 && file.size <= maxBytes
}

/** File extension from the real type, never from the name the user gave. */
export function photoExt(file: File): string {
  return PHOTO_TYPES[file.type] ?? 'jpg'
}
