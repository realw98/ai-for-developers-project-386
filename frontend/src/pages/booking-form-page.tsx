import { useCallback, useEffect } from "react"
import { format } from "date-fns"
import { ru } from "date-fns/locale"
import { useNavigate, useParams, useSearchParams } from "react-router"
import { toast } from "@/components/ui/toast"
import { BookingForm } from "@/components/booking-form"
import { Button } from "@/components/ui/button"
import type { AvailableSlot, BookingConfirmation, PublicMeetingType } from "@/generated/types.gen"
import { formatSlotTime, parsePlainDate } from "@/lib/plain-date"
import { BookingPageShell, BookingFormSkeleton, LoadErrorCard } from "@/pages/booking-page-shared"
import { useBookingFlow } from "@/pages/booking-flow-context"
import {
  useBookingWindow,
  useMeetingTypeAvailability,
  usePublicMeetingTypes,
} from "@/pages/booking-route-data"
import {
  INVALID_SLOT_MESSAGE,
  isValidPlainDate,
  isValidSlotStart,
  parseMeetingTypeId,
  schedulePath,
  SLOT_TAKEN_MESSAGE,
  STALE_WINDOW_MESSAGE,
  TYPE_REMOVED_MESSAGE,
} from "@/pages/booking-route-utils"

export function BookingFormPage() {
  const { meetingTypeId: routeMeetingTypeId } = useParams()
  const meetingTypeId = parseMeetingTypeId(routeMeetingTypeId)
  const [searchParams] = useSearchParams()
  const requestedStart = searchParams.get("start")
  const validStart = isValidSlotStart(requestedStart) ? requestedStart : null
  const dateValue = validStart?.slice(0, 10) ?? null
  const navigate = useNavigate()
  const { guestName, guestEmail, setGuestName, setGuestEmail, setConfirmation } = useBookingFlow()
  const { state: typesState, retry: retryTypes } = usePublicMeetingTypes(meetingTypeId !== null)
  const meetingType =
    typesState.kind === "ready"
      ? typesState.meetingTypes.find((type) => type.id === meetingTypeId)
      : undefined
  const { state: windowState, retry: retryWindow } = useBookingWindow(
    meetingType !== undefined && validStart !== null,
  )
  const validDate =
    dateValue !== null &&
    windowState.kind === "ready" &&
    windowState.bookingWindow.selectableDates.includes(dateValue)
      ? dateValue
      : null
  const { state: availabilityState, retry: retryAvailability } = useMeetingTypeAvailability(
    meetingType?.id ?? null,
    validDate,
  )
  const slot =
    availabilityState.kind === "ready"
      ? availabilityState.availability.slots.find(
          (availableSlot) => availableSlot.start === requestedStart,
        )
      : undefined

  useEffect(() => {
    if (meetingTypeId === null) {
      navigate("/booking", { replace: true })
    }
  }, [meetingTypeId, navigate])

  useEffect(() => {
    if (typesState.kind === "ready" && meetingTypeId !== null && meetingType === undefined) {
      toast.add({ title: TYPE_REMOVED_MESSAGE, type: "info" })
      navigate("/booking", { replace: true })
    }
  }, [meetingType, meetingTypeId, navigate, typesState.kind])

  const returnToSchedule = useCallback(
    (date: string | null, message: string) => {
      if (meetingTypeId === null) {
        navigate("/booking", { replace: true })
        return
      }

      navigate(schedulePath(meetingTypeId, date ?? undefined), {
        replace: true,
        state: { bookingNotice: message },
      })
    },
    [meetingTypeId, navigate],
  )

  useEffect(() => {
    if (meetingType === undefined || typesState.kind !== "ready") {
      return
    }

    if (!validStart) {
      const possibleDate = requestedStart?.slice(0, 10)
      returnToSchedule(
        possibleDate !== undefined && isValidPlainDate(possibleDate) ? possibleDate : null,
        INVALID_SLOT_MESSAGE,
      )
      return
    }

    if (windowState.kind === "ready" && validDate === null) {
      returnToSchedule(null, STALE_WINDOW_MESSAGE)
    }
  }, [
    meetingType,
    requestedStart,
    returnToSchedule,
    typesState.kind,
    validDate,
    validStart,
    windowState.kind,
  ])

  useEffect(() => {
    if (availabilityState.kind === "ready" && slot === undefined && dateValue !== null) {
      returnToSchedule(dateValue, INVALID_SLOT_MESSAGE)
    }
  }, [availabilityState.kind, dateValue, returnToSchedule, slot])

  useEffect(() => {
    if (availabilityState.kind !== "error") {
      return
    }

    if (availabilityState.code === "MEETING_TYPE_NOT_FOUND") {
      toast.add({ title: TYPE_REMOVED_MESSAGE, type: "info" })
      navigate("/booking", { replace: true })
      return
    }

    if (availabilityState.code === "VALIDATION_ERROR") {
      returnToSchedule(null, STALE_WINDOW_MESSAGE)
    }
  }, [availabilityState, navigate, returnToSchedule])

  const handleBooked = (confirmation: BookingConfirmation) => {
    setConfirmation(confirmation)
    navigate("/booking/confirmation")
  }

  const handleSlotTaken = () => {
    toast.add({ title: SLOT_TAKEN_MESSAGE, type: "warning" })
    if (meetingTypeId !== null && dateValue !== null) {
      navigate(schedulePath(meetingTypeId, dateValue))
    }
  }

  const handleTypeRemoved = () => {
    toast.add({ title: TYPE_REMOVED_MESSAGE, type: "info" })
    navigate("/booking", { replace: true })
  }

  if (meetingTypeId === null) {
    return null
  }

  if (typesState.kind === "loading" || typesState.kind === "idle") {
    return (
      <BookingPageShell title="Договориться о встрече">
        <BookingFormSkeleton />
      </BookingPageShell>
    )
  }

  if (typesState.kind === "error") {
    return (
      <BookingPageShell title="Договориться о встрече">
        <LoadErrorCard title="Не удалось загрузить типы встреч" onRetry={retryTypes} />
      </BookingPageShell>
    )
  }

  if (meetingType === undefined) {
    return null
  }

  if (!validStart) {
    return (
      <BookingPageShell title="Договориться о встрече">
        <BookingFormSkeleton />
      </BookingPageShell>
    )
  }

  if (windowState.kind === "loading" || windowState.kind === "idle") {
    return (
      <BookingPageShell title="Договориться о встрече">
        <BookingFormSkeleton />
      </BookingPageShell>
    )
  }

  if (windowState.kind === "error") {
    return (
      <BookingPageShell title="Договориться о встрече">
        <LoadErrorCard title="Не удалось загрузить календарь" onRetry={retryWindow} />
      </BookingPageShell>
    )
  }

  if (validDate === null) {
    return (
      <BookingPageShell title="Договориться о встрече">
        <BookingFormSkeleton />
      </BookingPageShell>
    )
  }

  if (availabilityState.kind === "loading" || availabilityState.kind === "idle") {
    return (
      <BookingPageShell title="Договориться о встрече">
        <BookingFormSkeleton />
      </BookingPageShell>
    )
  }

  if (availabilityState.kind === "error") {
    return (
      <BookingPageShell title="Договориться о встрече">
        <LoadErrorCard title="Не удалось загрузить выбранное время" onRetry={retryAvailability} />
      </BookingPageShell>
    )
  }

  if (slot === undefined) {
    return (
      <BookingPageShell title="Договориться о встрече">
        <BookingFormSkeleton />
      </BookingPageShell>
    )
  }

  return (
    <BookingPageShell title="Договориться о встрече">
      <BookingSummary
        meetingType={meetingType}
        slot={slot}
        day={parsePlainDate(validDate)}
        timeZone={availabilityState.availability.timeZone}
        onBack={() => navigate(schedulePath(meetingType.id, validDate))}
        onSlotTaken={handleSlotTaken}
        onTypeRemoved={handleTypeRemoved}
        onBooked={handleBooked}
        guestName={guestName}
        guestEmail={guestEmail}
        onGuestNameChange={setGuestName}
        onGuestEmailChange={setGuestEmail}
      />
    </BookingPageShell>
  )
}

function BookingSummary({
  meetingType,
  slot,
  day,
  timeZone,
  onBack,
  guestName,
  guestEmail,
  onGuestNameChange,
  onGuestEmailChange,
  onBooked,
  onSlotTaken,
  onTypeRemoved,
}: {
  meetingType: PublicMeetingType
  slot: AvailableSlot
  day: Date
  timeZone: string | null
  onBack: () => void
  guestName: string
  guestEmail: string
  onGuestNameChange: (value: string) => void
  onGuestEmailChange: (value: string) => void
  onBooked: (confirmation: BookingConfirmation) => void
  onSlotTaken: () => void
  onTypeRemoved: () => void
}) {
  return (
    <section
      aria-labelledby="booking-summary"
      className="mt-10 rounded-2xl border border-[#d6d8d1] bg-white p-6"
    >
      <h3 id="booking-summary" className="text-lg font-semibold tracking-[-0.01em]">
        Бронирование
      </h3>
      <p className="mt-1 text-sm text-[#666a62]">Проверьте выбранное время встречи.</p>

      <dl className="mt-5 space-y-3 text-sm">
        <div className="flex gap-2">
          <dt className="text-[#8a8f85]">Тип встречи</dt>
          <dd className="font-medium">{meetingType.name}</dd>
        </div>
        <div className="flex gap-2">
          <dt className="text-[#8a8f85]">Длительность</dt>
          <dd className="font-medium">{meetingType.durationMinutes} минут</dd>
        </div>
        <div className="flex gap-2">
          <dt className="text-[#8a8f85]">Дата</dt>
          <dd className="font-medium">{format(day, "d MMMM, EEEE", { locale: ru })}</dd>
        </div>
        <div className="flex gap-2">
          <dt className="text-[#8a8f85]">Время</dt>
          <dd className="font-medium">
            {formatSlotTime(slot.start)}–{formatSlotTime(slot.end)}
          </dd>
        </div>
        <div className="flex gap-2">
          <dt className="text-[#8a8f85]">Часовой пояс</dt>
          <dd className="font-medium">{timeZone}</dd>
        </div>
      </dl>

      <BookingForm
        meetingType={meetingType}
        slot={slot}
        guestName={guestName}
        guestEmail={guestEmail}
        onGuestNameChange={onGuestNameChange}
        onGuestEmailChange={onGuestEmailChange}
        onBooked={onBooked}
        onSlotTaken={onSlotTaken}
        onTypeRemoved={onTypeRemoved}
      />

      <Button variant="outline" className="mt-5" onClick={onBack}>
        ← Выбрать другое время
      </Button>
    </section>
  )
}
