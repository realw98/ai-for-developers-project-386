import { useState } from "react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import type { AvailableSlot, BookingConfirmation, PublicMeetingType } from "@/generated/types.gen"
import { createBooking } from "@/lib/api"

const SUBMIT_FAILURE_MESSAGE = "Не удалось забронировать встречу. Попробуйте ещё раз."

type FieldErrors = {
  guestName?: string
  guestEmail?: string
}

type BookingFormProps = {
  meetingType: PublicMeetingType
  slot: AvailableSlot
  guestName: string
  guestEmail: string
  onGuestNameChange: (value: string) => void
  onGuestEmailChange: (value: string) => void
  onBooked: (confirmation: BookingConfirmation) => void
  onSlotTaken: () => void
  onTypeRemoved: () => void
}

export function BookingForm({
  meetingType,
  slot,
  guestName,
  guestEmail,
  onGuestNameChange,
  onGuestEmailChange,
  onBooked,
  onSlotTaken,
  onTypeRemoved,
}: BookingFormProps) {
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const validate = (): FieldErrors => {
    const errors: FieldErrors = {}

    if (guestName.trim().length < 1) {
      errors.guestName = "Введите имя (1–120 символов)."
    } else if (guestName.trim().length > 120) {
      errors.guestName = "Имя не должно превышать 120 символов."
    }

    if (guestEmail.trim().length < 1) {
      errors.guestEmail = "Введите email."
    } else if (guestEmail.trim().length > 254) {
      errors.guestEmail = "Email не должен превышать 254 символа."
    }

    return errors
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const errors = validate()
    setFieldErrors(errors)
    setSubmitError(null)
    if (Object.keys(errors).length > 0) {
      return
    }

    setSubmitting(true)
    const { data, error } = await createBooking({
      body: {
        meetingTypeId: meetingType.id,
        start: slot.start,
        guestName: guestName.trim(),
        guestEmail: guestEmail.trim(),
      },
    })
    setSubmitting(false)

    if (data) {
      onBooked(data)
      return
    }

    if (error === undefined) {
      setSubmitError(SUBMIT_FAILURE_MESSAGE)
      return
    }

    switch (error.code) {
      case "SLOT_UNAVAILABLE":
        onSlotTaken()
        return
      case "MEETING_TYPE_NOT_FOUND":
        onTypeRemoved()
        return
      case "BOOKING_TEMPORARILY_UNAVAILABLE":
        // The form and the chosen slot stay as they are; the guest retries
        // by hand instead of the client retrying the booking silently.
        setSubmitError(error.message)
        return
      case "VALIDATION_ERROR": {
        const serverFieldErrors: FieldErrors = {}
        let hasFormFields = false
        for (const fieldError of error.fieldErrors ?? []) {
          if (fieldError.field === "guestName" || fieldError.field === "guestEmail") {
            serverFieldErrors[fieldError.field] = fieldError.message
            hasFormFields = true
          }
        }
        if (hasFormFields) {
          setFieldErrors(serverFieldErrors)
          return
        }
        setSubmitError(error.message)
        return
      }
    }
  }

  return (
    <form
      aria-label="Данные гостя"
      className="mt-6 border-t border-[#e7e5df] pt-6"
      noValidate
      onSubmit={(event) => void handleSubmit(event)}
    >
      <div className="space-y-5">
        <div className="space-y-2">
          <Label htmlFor="booking-guest-name">Имя</Label>
          <Input
            id="booking-guest-name"
            name="guestName"
            placeholder="Как к вам обращаться"
            value={guestName}
            aria-invalid={fieldErrors.guestName !== undefined}
            aria-describedby={
              fieldErrors.guestName !== undefined ? "booking-guest-name-error" : undefined
            }
            onChange={(event) => onGuestNameChange(event.target.value)}
          />
          {fieldErrors.guestName !== undefined ? (
            <p id="booking-guest-name-error" className="text-sm text-destructive">
              {fieldErrors.guestName}
            </p>
          ) : (
            <p className="text-sm text-[#8a8f85]">1–120 символов</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="booking-guest-email">Email</Label>
          <Input
            id="booking-guest-email"
            name="guestEmail"
            type="email"
            placeholder="Для подтверждения и связи"
            value={guestEmail}
            aria-invalid={fieldErrors.guestEmail !== undefined}
            aria-describedby={
              fieldErrors.guestEmail !== undefined ? "booking-guest-email-error" : undefined
            }
            onChange={(event) => onGuestEmailChange(event.target.value)}
          />
          {fieldErrors.guestEmail !== undefined ? (
            <p id="booking-guest-email-error" className="text-sm text-destructive">
              {fieldErrors.guestEmail}
            </p>
          ) : (
            <p className="text-sm text-[#8a8f85]">Владелец календаря свяжется с вами по нему</p>
          )}
        </div>
      </div>

      {submitError !== null && (
        <p role="alert" className="mt-5 text-sm text-destructive">
          {submitError}
        </p>
      )}

      <Button type="submit" className="mt-6" disabled={submitting}>
        {submitting ? "Бронируем…" : "Забронировать"}
      </Button>
    </form>
  )
}
