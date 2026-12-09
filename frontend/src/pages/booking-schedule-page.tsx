import { useEffect, useMemo, useRef } from "react"
import { Loader2Icon } from "lucide-react"
import { ru as ruCalendarLocale } from "react-day-picker/locale"
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router"

import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { toast } from "@/components/ui/toast"
import type { AvailableSlot } from "@/generated/types.gen"
import { formatPlainDate, parsePlainDate, formatSlotTime } from "@/lib/plain-date"
import {
  useBookingWindow,
  useMeetingTypeAvailability,
  usePublicMeetingTypes,
  type AvailabilityState,
} from "@/pages/booking-route-data"
import {
  BookingPageShell,
  CalendarSkeleton,
  CatalogSkeleton,
  LoadErrorCard,
  PanelCard,
  ZoneNote,
} from "@/pages/booking-page-shared"
import {
  formatDateLabel,
  formPath,
  isValidPlainDate,
  parseMeetingTypeId,
  STALE_WINDOW_MESSAGE,
  TYPE_REMOVED_MESSAGE,
} from "@/pages/booking-route-utils"

type RouteNotice = {
  bookingNotice?: string
  unavailableDate?: string
} | null

export function BookingSchedulePage() {
  const { meetingTypeId: routeMeetingTypeId } = useParams()
  const meetingTypeId = parseMeetingTypeId(routeMeetingTypeId)
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const routeNotice = location.state as RouteNotice
  const notice = routeNotice?.bookingNotice ?? null
  const unavailableDate = routeNotice?.unavailableDate ?? null
  const handledAvailabilityError = useRef<string | null>(null)

  const { state: typesState, retry: retryTypes } = usePublicMeetingTypes(meetingTypeId !== null)
  const meetingType =
    typesState.kind === "ready"
      ? typesState.meetingTypes.find((type) => type.id === meetingTypeId)
      : undefined
  const { state: windowState, retry: retryWindow } = useBookingWindow(meetingType !== undefined)
  const dateValue = searchParams.get("date")
  const validDate =
    dateValue !== null &&
    dateValue !== unavailableDate &&
    isValidPlainDate(dateValue) &&
    windowState.kind === "ready" &&
    windowState.bookingWindow.selectableDates.includes(dateValue)
      ? dateValue
      : null
  const { state: availabilityState, retry: retryAvailability } = useMeetingTypeAvailability(
    meetingType?.id ?? null,
    validDate,
  )
  useEffect(() => {
    if (meetingTypeId === null) {
      navigate("/booking", {
        replace: true,
        state: { bookingNotice: TYPE_REMOVED_MESSAGE },
      })
    }
  }, [meetingTypeId, navigate])

  useEffect(() => {
    if (typesState.kind === "ready" && meetingTypeId !== null && meetingType === undefined) {
      toast.add({ title: TYPE_REMOVED_MESSAGE, type: "info" })
      navigate("/booking", { replace: true })
    }
  }, [meetingType, meetingTypeId, navigate, typesState.kind])

  useEffect(() => {
    if (windowState.kind !== "ready" || dateValue === null || dateValue === unavailableDate) {
      return
    }

    if (
      !isValidPlainDate(dateValue) ||
      !windowState.bookingWindow.selectableDates.includes(dateValue)
    ) {
      navigate(
        { pathname: location.pathname, search: location.search },
        {
          replace: true,
          state: { bookingNotice: STALE_WINDOW_MESSAGE, unavailableDate: dateValue },
        },
      )
    }
  }, [dateValue, location.pathname, location.search, navigate, unavailableDate, windowState])

  useEffect(() => {
    if (availabilityState.kind !== "error") {
      handledAvailabilityError.current = null
      return
    }

    const errorToken = `${dateValue ?? ""}:${availabilityState.code ?? "unknown"}`
    if (handledAvailabilityError.current === errorToken) {
      return
    }
    handledAvailabilityError.current = errorToken

    if (availabilityState.code === "MEETING_TYPE_NOT_FOUND") {
      toast.add({ title: TYPE_REMOVED_MESSAGE, type: "info" })
      navigate("/booking", { replace: true })
      return
    }

    if (availabilityState.code === "VALIDATION_ERROR") {
      if (dateValue !== null) {
        navigate(
          { pathname: location.pathname, search: location.search },
          {
            replace: true,
            state: { bookingNotice: STALE_WINDOW_MESSAGE, unavailableDate: dateValue },
          },
        )
      }
      retryWindow()
    }
  }, [
    availabilityState,
    dateValue,
    location.pathname,
    location.search,
    navigate,
    retryWindow,
    validDate,
  ])

  const selectedDate = useMemo(
    () => (validDate === null ? undefined : parsePlainDate(validDate)),
    [validDate],
  )
  const bookingWindow = windowState.kind === "ready" ? windowState.bookingWindow : null
  const slotsState: AvailabilityState =
    dateValue === null || dateValue === unavailableDate
      ? { kind: "idle" }
      : validDate === null && windowState.kind !== "ready"
        ? { kind: "loading" }
        : availabilityState

  const handleBackToCatalog = () => navigate("/booking")

  const handleDateSelect = (day: Date | undefined) => {
    if (day === undefined) {
      return
    }
    setSearchParams({ date: formatPlainDate(day) }, { state: null })
  }

  const handleSelectSlot = (slot: AvailableSlot) => {
    if (meetingTypeId === null) {
      return
    }
    navigate(formPath(meetingTypeId, slot.start))
  }

  const handleRetryAvailability = () => {
    if (meetingType === undefined || validDate === null) {
      return
    }
    retryAvailability()
  }

  if (meetingTypeId === null) {
    return null
  }

  return (
    <BookingPageShell title="Договориться о встрече">
      <section aria-labelledby="date-time-step" className="mt-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="date-time-step" className="text-xl font-semibold tracking-[-0.01em]">
            Выберите дату и время
          </h2>
          <Button variant="outline" onClick={handleBackToCatalog}>
            Сменить тип
          </Button>
        </div>

        {typesState.kind === "loading" && <CatalogSkeleton />}
        {typesState.kind === "error" && (
          <LoadErrorCard title="Не удалось загрузить типы встреч" onRetry={retryTypes} />
        )}
        {meetingType !== undefined && (
          <p className="mt-3 text-sm text-[#666a62]">
            {meetingType.name} · {meetingType.durationMinutes} минут
          </p>
        )}

        {notice !== null && (
          <p
            role="status"
            className="mt-4 rounded-xl border border-[#e7e5df] bg-white px-4 py-3 text-sm text-[#4c5149]"
          >
            {notice}
          </p>
        )}

        {meetingType !== undefined && (
          <div className="mt-6 grid gap-8 lg:grid-cols-2">
            <div>
              {windowState.kind === "loading" && <CalendarSkeleton />}
              {windowState.kind === "error" && (
                <LoadErrorCard title="Не удалось загрузить календарь" onRetry={retryWindow} />
              )}
              {bookingWindow !== null && (
                <>
                  <Calendar
                    mode="single"
                    locale={ruCalendarLocale}
                    selected={selectedDate}
                    onSelect={handleDateSelect}
                    defaultMonth={parsePlainDate(bookingWindow.startDate)}
                    startMonth={parsePlainDate(bookingWindow.startDate)}
                    endMonth={parsePlainDate(bookingWindow.endDate)}
                    disabled={(day) =>
                      !bookingWindow.selectableDates.includes(formatPlainDate(day))
                    }
                    className="rounded-2xl border border-[#d6d8d1] bg-white p-4"
                  />
                  <p className="mt-3 text-sm text-[#8a8f85]">
                    Запись открыта с {formatDateLabel(bookingWindow.startDate)} по{" "}
                    {formatDateLabel(bookingWindow.endDate)} — выберите будний день.
                  </p>
                </>
              )}
            </div>

            <SlotsPanel
              state={slotsState}
              windowTimeZone={bookingWindow?.timeZone ?? null}
              onSelectSlot={handleSelectSlot}
              onRetry={handleRetryAvailability}
            />
          </div>
        )}
      </section>
    </BookingPageShell>
  )
}

function SlotsPanel({
  state,
  windowTimeZone,
  onSelectSlot,
  onRetry,
}: {
  state: AvailabilityState
  windowTimeZone: string | null
  onSelectSlot: (slot: AvailableSlot) => void
  onRetry: () => void
}) {
  const timeZone = state.kind === "ready" ? state.availability.timeZone : windowTimeZone

  if (state.kind === "idle") {
    return (
      <PanelCard>
        <p className="font-medium">Свободное время</p>
        <p className="mt-2 text-sm leading-6 text-[#666a62]">
          Выберите дату в календаре, чтобы увидеть доступные слоты.
        </p>
        <div className="mt-4">
          <ZoneNote timeZone={timeZone} />
        </div>
      </PanelCard>
    )
  }

  if (state.kind === "loading") {
    return (
      <PanelCard>
        <div role="status" aria-busy="true" className="flex items-center gap-3 text-sm">
          <Loader2Icon className="size-4 animate-spin" aria-hidden="true" />
          Загружаем свободное время…
        </div>
      </PanelCard>
    )
  }

  if (state.kind === "error") {
    return (
      <PanelCard>
        <p className="font-medium">Не удалось загрузить свободное время</p>
        <p className="mt-2 text-sm leading-6 text-[#666a62]">
          Проверьте подключение и попробуйте снова.
        </p>
        <Button variant="outline" className="mt-5" onClick={onRetry}>
          Повторить
        </Button>
      </PanelCard>
    )
  }

  if (state.kind === "ready" && state.availability.slots.length === 0) {
    return (
      <PanelCard>
        <p className="font-medium">На этот день свободного времени нет</p>
        <p className="mt-2 text-sm leading-6 text-[#666a62]">Выберите другой день в календаре.</p>
        <div className="mt-4">
          <ZoneNote timeZone={timeZone} />
        </div>
      </PanelCard>
    )
  }

  return (
    <PanelCard>
      <p className="font-medium">Выберите время</p>
      <div className="mt-1">
        <ZoneNote timeZone={timeZone} />
      </div>
      <ul className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {state.availability.slots.map((slot) => (
          <li key={slot.start}>
            <Button
              variant="outline"
              onClick={() => onSelectSlot(slot)}
              aria-label={`Выбрать время ${formatSlotTime(slot.start)}–${formatSlotTime(slot.end)}`}
            >
              {formatSlotTime(slot.start)}–{formatSlotTime(slot.end)}
            </Button>
          </li>
        ))}
      </ul>
    </PanelCard>
  )
}
