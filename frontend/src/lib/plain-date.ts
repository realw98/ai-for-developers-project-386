/** Helpers for the API's plain calendar dates (`YYYY-MM-DD`). */

export function parsePlainDate(value: string): Date {
  const [year, month, day] = value.split("-").map(Number)
  return new Date(year, month - 1, day)
}

export function formatPlainDate(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

/**
 * Extracts `HH:mm` from an RFC 3339 timestamp.
 *
 * Availability timestamps carry the owner's local UTC offset, so the
 * literal time part is already shown in the owner's timezone — no
 * conversion through the guest's device timezone.
 */
export function formatSlotTime(rfc3339: string): string {
  return rfc3339.slice(11, 16)
}
