import { useCallback, useEffect, useRef, useState, type ReactNode } from "react"
import { Link, useNavigate } from "react-router"
import { format } from "date-fns"
import { ru } from "date-fns/locale"
import { CircleCheckIcon, Loader2Icon } from "lucide-react"
import { ru as ruCalendarLocale } from "react-day-picker/locale"

import { BookingForm } from "@/components/booking-form"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { toast } from "@/components/ui/toast"
import type {
  AvailableSlot,
  BookingConfirmation,
  BookingWindow,
  PublicMeetingType,
} from "@/generated/types.gen"
import { getBookingWindow, getMeetingTypeAvailability, listPublicMeetingTypes } from "@/lib/api"
import { formatPlainDate, formatSlotTime, parsePlainDate } from "@/lib/plain-date"

type CatalogState = "loading" | "error" | "ready"
type WindowState = "loading" | "error" | "ready"

type SlotsState =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "ready"; slots: AvailableSlot[]; timeZone: string }
  | { kind: "empty"; timeZone: string }
  | { kind: "error" }

const STALE_WINDOW_MESSAGE = "Окно записи изменилось. Выберите дату заново."
const TYPE_REMOVED_MESSAGE = "Этот тип встречи больше не доступен. Выберите другой."
const SLOT_TAKEN_MESSAGE = "Это время уже заняли. Выберите другое время."

export function BookingPage() {
  const navigate = useNavigate()
  const [meetingTypes, setMeetingTypes] = useState<PublicMeetingType[]>([])
  const [catalogState, setCatalogState] = useState<CatalogState>("loading")
  const [selectedType, setSelectedType] = useState<PublicMeetingType | null>(null)
  const [bookingWindow, setBookingWindow] = useState<BookingWindow | null>(null)
  const [windowState, setWindowState] = useState<WindowState>("loading")
  const [selectedDate, setSelectedDate] = useState<Date | null>(null)
  const [slotsState, setSlotsState] = useState<SlotsState>({ kind: "idle" })
  const [selectedSlot, setSelectedSlot] = useState<AvailableSlot | null>(null)
  const [staleWindowNotice, setStaleWindowNotice] = useState<string | null>(null)
  const [slotTakenNotice, setSlotTakenNotice] = useState<string | null>(null)
  const [guestName, setGuestName] = useState("")
  const [guestEmail, setGuestEmail] = useState("")
  const [confirmation, setConfirmation] = useState<BookingConfirmation | null>(null)
  const availabilityRequestSeq = useRef(0)

  const loadMeetingTypes = useCallback(async () => {
    setCatalogState("loading")
    const { data, response } = await listPublicMeetingTypes()

    if (!response?.ok || data === undefined) {
      setCatalogState("error")
      return
    }

    setMeetingTypes(data)
    setCatalogState("ready")
  }, [])

  useEffect(() => {
    void loadMeetingTypes()
  }, [loadMeetingTypes])

  const loadWindow = useCallback(async () => {
    setWindowState("loading")
    const { data, response } = await getBookingWindow()

    if (!response?.ok || data === undefined) {
      setWindowState("error")
      return
    }

    setBookingWindow(data)
    setWindowState("ready")
  }, [])

  useEffect(() => {
    if (selectedType === null || bookingWindow !== null) {
      return
    }
    void loadWindow()
  }, [selectedType, bookingWindow, loadWindow])

  const resetSchedulingState = useCallback(() => {
    availabilityRequestSeq.current += 1
    setSelectedDate(null)
    setSelectedSlot(null)
    setSlotsState({ kind: "idle" })
    setStaleWindowNotice(null)
    setSlotTakenNotice(null)
  }, [])

  const returnToCatalogWithTypeRemoved = useCallback(() => {
    toast.add({ title: TYPE_REMOVED_MESSAGE, type: "info" })
    setSelectedType(null)
    resetSchedulingState()
    void loadMeetingTypes()
  }, [loadMeetingTypes, resetSchedulingState])

  const loadSlots = useCallback(
    async (typeId: number, dateValue: string) => {
      const seq = ++availabilityRequestSeq.current
      setSlotsState({ kind: "loading" })

      const { data, error } = await getMeetingTypeAvailability({
        path: { id: typeId },
        query: { date: dateValue },
      })

      if (seq !== availabilityRequestSeq.current) {
        return
      }

      if (data !== undefined) {
        if (data.slots.length > 0) {
          setSlotsState({ kind: "ready", slots: data.slots, timeZone: data.timeZone })
        } else {
          setSlotsState({ kind: "empty", timeZone: data.timeZone })
        }
        return
      }

      if (error?.code === "MEETING_TYPE_NOT_FOUND") {
        returnToCatalogWithTypeRemoved()
        return
      }

      if (error?.code === "VALIDATION_ERROR") {
        resetSchedulingState()
        setStaleWindowNotice(STALE_WINDOW_MESSAGE)
        void loadWindow()
        return
      }

      setSlotsState({ kind: "error" })
    },
    [loadWindow, resetSchedulingState, returnToCatalogWithTypeRemoved],
  )

  const handleSelectType = (meetingType: PublicMeetingType) => {
    setSelectedType(meetingType)
    resetSchedulingState()
  }

  const handleBackToCatalog = () => {
    setSelectedType(null)
    resetSchedulingState()
  }

  const handleDateSelect = (day: Date | undefined) => {
    if (day === undefined || selectedType === null) {
      return
    }

    setSelectedDate(day)
    setSelectedSlot(null)
    setStaleWindowNotice(null)
    setSlotTakenNotice(null)
    void loadSlots(selectedType.id, formatPlainDate(day))
  }

  const handleSlotTaken = () => {
    setSlotTakenNotice(SLOT_TAKEN_MESSAGE)
    setSelectedSlot(null)
    if (selectedType !== null && selectedDate !== null) {
      void loadSlots(selectedType.id, formatPlainDate(selectedDate))
    }
  }

  const handleBooked = (booked: BookingConfirmation) => {
    setConfirmation(booked)
  }

  if (confirmation !== null) {
    return (
      <main className="min-h-screen w-full bg-[#f7f6f2] px-6 py-12 text-[#20251f] sm:px-10 lg:px-16">
        <div className="mx-auto w-full max-w-5xl">
          <Link
            className="text-sm font-medium text-[#666a62] transition-colors hover:text-[#30352e]"
            to="/"
          >
            <span aria-hidden="true">←</span> На главную
          </Link>

          <p className="mt-6 text-xs font-semibold tracking-[0.2em] text-[#687362] uppercase sm:text-sm">
            Запись на встречу
          </p>
          <h1 className="mt-4 text-4xl leading-tight font-semibold tracking-[-0.04em] sm:text-5xl">
            Встреча забронирована
          </h1>

          <ConfirmationCard
            confirmation={confirmation}
            onGoHome={() => navigate("/", { state: { bookingSuccess: true } })}
          />
        </div>
      </main>
    )
  }

  return (
    <main className="min-h-screen w-full bg-[#f7f6f2] px-6 py-12 text-[#20251f] sm:px-10 lg:px-16">
      <div className="mx-auto w-full max-w-5xl">
        <Link
          className="text-sm font-medium text-[#666a62] transition-colors hover:text-[#30352e]"
          to="/"
        >
          <span aria-hidden="true">←</span> На главную
        </Link>

        <p className="mt-6 text-xs font-semibold tracking-[0.2em] text-[#687362] uppercase sm:text-sm">
          Запись на встречу
        </p>
        <h1 className="mt-4 text-4xl leading-tight font-semibold tracking-[-0.04em] sm:text-5xl">
          Договориться о встрече
        </h1>

        {selectedType === null ? (
          <section aria-labelledby="meeting-type-catalog" className="mt-10">
            <h2 id="meeting-type-catalog" className="text-xl font-semibold tracking-[-0.01em]">
              Выберите тип встречи
            </h2>

            {catalogState === "loading" && <CatalogSkeleton />}

            {catalogState === "error" && (
              <LoadErrorCard
                title="Не удалось загрузить типы встреч"
                onRetry={() => void loadMeetingTypes()}
              />
            )}

            {catalogState === "ready" &&
              (meetingTypes.length === 0 ? (
                <CatalogEmpty />
              ) : (
                <ul className="mt-6 space-y-4">
                  {meetingTypes.map((meetingType) => (
                    <CatalogCard
                      key={meetingType.id}
                      meetingType={meetingType}
                      onSelect={() => handleSelectType(meetingType)}
                    />
                  ))}
                </ul>
              ))}
          </section>
        ) : (
          <section aria-labelledby="date-time-step" className="mt-10">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="date-time-step" className="text-xl font-semibold tracking-[-0.01em]">
                Выберите дату и время
              </h2>
              <Button variant="outline" onClick={handleBackToCatalog}>
                Сменить тип
              </Button>
            </div>
            <p className="mt-3 text-sm text-[#666a62]">
              {selectedType.name} · {selectedType.durationMinutes} минут
            </p>

            {staleWindowNotice !== null && (
              <p
                role="status"
                className="mt-4 rounded-xl border border-[#e7e5df] bg-white px-4 py-3 text-sm text-[#4c5149]"
              >
                {staleWindowNotice}
              </p>
            )}

            <div className="mt-6 grid gap-8 lg:grid-cols-2">
              <div>
                {windowState === "loading" && <CalendarSkeleton />}

                {windowState === "error" && (
                  <LoadErrorCard
                    title="Не удалось загрузить календарь"
                    onRetry={() => void loadWindow()}
                  />
                )}

                {windowState === "ready" && bookingWindow !== null && (
                  <>
                    <Calendar
                      mode="single"
                      locale={ruCalendarLocale}
                      selected={selectedDate ?? undefined}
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

              <div>
                {slotTakenNotice !== null && selectedSlot === null && (
                  <p
                    role="status"
                    className="mb-4 rounded-xl border border-[#e7e5df] bg-white px-4 py-3 text-sm text-[#4c5149]"
                  >
                    {slotTakenNotice}
                  </p>
                )}
                {selectedSlot !== null && selectedType !== null && selectedDate !== null ? (
                  <BookingSummary
                    meetingType={selectedType}
                    slot={selectedSlot}
                    day={selectedDate}
                    timeZone={slotsTimeZone(slotsState) ?? bookingWindow?.timeZone ?? null}
                    onBack={() => setSelectedSlot(null)}
                    onSlotTaken={handleSlotTaken}
                    onTypeRemoved={returnToCatalogWithTypeRemoved}
                    onBooked={handleBooked}
                    guestName={guestName}
                    guestEmail={guestEmail}
                    onGuestNameChange={setGuestName}
                    onGuestEmailChange={setGuestEmail}
                  />
                ) : (
                  <SlotsPanel
                    state={slotsState}
                    windowTimeZone={bookingWindow?.timeZone ?? null}
                    onSelectSlot={(slot) => {
                      setSlotTakenNotice(null)
                      setSelectedSlot(slot)
                    }}
                    onRetry={() => {
                      if (selectedType !== null && selectedDate !== null) {
                        void loadSlots(selectedType.id, formatPlainDate(selectedDate))
                      }
                    }}
                  />
                )}
              </div>
            </div>
          </section>
        )}
      </div>
    </main>
  )
}

function slotsTimeZone(state: SlotsState): string | null {
  if (state.kind === "ready" || state.kind === "empty") {
    return state.timeZone
  }
  return null
}

function formatDateLabel(plainDate: string): string {
  return format(parsePlainDate(plainDate), "d MMMM", { locale: ru })
}

function CatalogCard({
  meetingType,
  onSelect,
}: {
  meetingType: PublicMeetingType
  onSelect: () => void
}) {
  return (
    <li className="rounded-2xl border border-[#d6d8d1] bg-white p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h3 className="text-lg font-semibold tracking-[-0.01em]">{meetingType.name}</h3>
        <div className="flex items-center gap-3">
          <span className="rounded-full border border-[#dde4d8] bg-[#eef1ea] px-2.5 py-0.5 text-xs font-medium text-[#4c5149]">
            {meetingType.durationMinutes} минут
          </span>
          <Button onClick={onSelect}>Выбрать</Button>
        </div>
      </div>
      <p className="mt-3 leading-7 whitespace-pre-line text-[#666a62]">{meetingType.description}</p>
    </li>
  )
}

function CatalogEmpty() {
  return (
    <section className="mt-6 rounded-2xl border border-[#d6d8d1] bg-white p-10 text-center">
      <h3 className="text-lg font-semibold">Нет доступных типов встреч</h3>
      <p className="mt-2 text-sm leading-6 text-[#666a62]">
        Владелец пока не опубликовал ни одного типа встречи. Загляните позже.
      </p>
      <Link
        className="mt-6 inline-flex min-h-10 items-center rounded-full border border-[#d6d8d1] px-5 py-2 text-sm font-medium text-[#30352e] transition-colors hover:bg-[#f0efe9] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#252a23]"
        to="/"
      >
        Вернуться на главную
      </Link>
    </section>
  )
}

function CatalogSkeleton() {
  return (
    <div role="status" aria-busy="true" className="mt-6 space-y-4">
      <span className="sr-only">Загружаем типы встреч…</span>
      {[0, 1, 2].map((row) => (
        <div
          key={row}
          className="h-24 animate-pulse rounded-2xl border border-[#e7e5df] bg-white"
        />
      ))}
    </div>
  )
}

function CalendarSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      className="h-[22rem] animate-pulse rounded-2xl border border-[#e7e5df] bg-white"
    >
      <span className="sr-only">Загружаем календарь…</span>
    </div>
  )
}

function LoadErrorCard({ title, onRetry }: { title: string; onRetry: () => void }) {
  return (
    <section className="mt-6 rounded-2xl border border-[#d6d8d1] bg-white p-8 text-center">
      <h3 className="text-lg font-semibold">{title}</h3>
      <p className="mt-2 text-sm text-[#666a62]">Проверьте подключение и попробуйте снова.</p>
      <Button variant="outline" className="mt-5" onClick={onRetry}>
        Повторить
      </Button>
    </section>
  )
}

function ZoneNote({ timeZone }: { timeZone: string | null }) {
  if (timeZone === null) {
    return null
  }

  return <p className="text-sm text-[#8a8f85]">Время указано в часовом поясе {timeZone}</p>
}

function SlotsPanel({
  state,
  windowTimeZone,
  onSelectSlot,
  onRetry,
}: {
  state: SlotsState
  windowTimeZone: string | null
  onSelectSlot: (slot: AvailableSlot) => void
  onRetry: () => void
}) {
  const timeZone =
    state.kind === "ready" || state.kind === "empty" ? state.timeZone : windowTimeZone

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

  if (state.kind === "empty") {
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

  return (
    <PanelCard>
      <p className="font-medium">Выберите время</p>
      <div className="mt-1">
        <ZoneNote timeZone={timeZone} />
      </div>
      <ul className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {state.slots.map((slot) => (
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
      className="rounded-2xl border border-[#d6d8d1] bg-white p-6"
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

function ConfirmationCard({
  confirmation,
  onGoHome,
}: {
  confirmation: BookingConfirmation
  onGoHome: () => void
}) {
  const day = parsePlainDate(confirmation.start.slice(0, 10))

  return (
    <section
      aria-labelledby="booking-confirmation"
      className="mt-10 rounded-2xl border border-[#d6d8d1] bg-white p-8"
    >
      <div className="flex items-center gap-3">
        <CircleCheckIcon className="size-6 text-[#4c8c4a]" aria-hidden="true" />
        <p className="text-sm text-[#666a62]">Мы сохранили вашу запись. До встречи!</p>
      </div>

      <h2 id="booking-confirmation" className="mt-5 text-xl font-semibold tracking-[-0.01em]">
        Детали встречи
      </h2>

      <dl className="mt-5 space-y-3 text-sm">
        <div className="flex gap-2">
          <dt className="text-[#8a8f85]">Тип встречи</dt>
          <dd className="font-medium">{confirmation.meetingTypeName}</dd>
        </div>
        <div className="flex gap-2">
          <dt className="text-[#8a8f85]">Дата</dt>
          <dd className="font-medium">{format(day, "d MMMM, EEEE", { locale: ru })}</dd>
        </div>
        <div className="flex gap-2">
          <dt className="text-[#8a8f85]">Время</dt>
          <dd className="font-medium">
            {formatSlotTime(confirmation.start)}–{formatSlotTime(confirmation.end)}
          </dd>
        </div>
        <div className="flex gap-2">
          <dt className="text-[#8a8f85]">Часовой пояс</dt>
          <dd className="font-medium">{confirmation.timeZone}</dd>
        </div>
      </dl>

      <Button className="mt-8" onClick={onGoHome}>
        На главную
      </Button>
    </section>
  )
}

function PanelCard({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-[#d6d8d1] bg-white p-6">
      <div className="flex min-h-40 flex-col justify-center">{children}</div>
    </div>
  )
}
