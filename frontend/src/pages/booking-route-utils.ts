import { format } from "date-fns"
import { ru } from "date-fns/locale"

import { formatPlainDate, parsePlainDate } from "@/lib/plain-date"

export const STALE_WINDOW_MESSAGE = "Окно записи изменилось. Выберите дату заново."
export const TYPE_REMOVED_MESSAGE = "Этот тип встречи больше не доступен. Выберите другой."
export const SLOT_TAKEN_MESSAGE = "Это время уже заняли. Выберите другое время."
export const INVALID_SLOT_MESSAGE = "Выбранное время больше недоступно. Выберите другой слот."

export function parseMeetingTypeId(value: string | undefined): number | null {
  if (value === undefined || !/^[1-9]\d*$/.test(value)) {
    return null
  }

  const meetingTypeId = Number(value)
  return Number.isSafeInteger(meetingTypeId) && meetingTypeId > 0 ? meetingTypeId : null
}

export function isValidPlainDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && formatPlainDate(parsePlainDate(value)) === value
}

export function isValidSlotStart(value: string | null): value is string {
  return (
    value !== null &&
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value) &&
    isValidPlainDate(value.slice(0, 10))
  )
}

export function schedulePath(meetingTypeId: number, date?: string): string {
  return `/booking/${meetingTypeId}/schedule${date === undefined ? "" : `?date=${date}`}`
}

export function formPath(meetingTypeId: number, slotStart: string): string {
  return `/booking/${meetingTypeId}/form?start=${encodeURIComponent(slotStart)}`
}

export function formatDateLabel(plainDate: string): string {
  return format(parsePlainDate(plainDate), "d MMMM", { locale: ru })
}

export function formatBookingDate(plainDate: string): string {
  return format(parsePlainDate(plainDate), "d MMMM, EEEE", { locale: ru })
}
