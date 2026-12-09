import { useEffect } from "react"
import { format } from "date-fns"
import { ru } from "date-fns/locale"
import { CircleCheckIcon } from "lucide-react"
import { useNavigate } from "react-router"

import { Button } from "@/components/ui/button"
import type { BookingConfirmation } from "@/generated/types.gen"
import { BookingPageShell } from "@/pages/booking-page-shared"
import { useBookingFlow } from "@/pages/booking-flow-context"
import { formatSlotTime, parsePlainDate } from "@/lib/plain-date"

export function BookingConfirmationPage() {
  const navigate = useNavigate()
  const { confirmation } = useBookingFlow()

  useEffect(() => {
    if (confirmation === null) {
      navigate("/booking", { replace: true })
    }
  }, [confirmation, navigate])

  if (confirmation === null) {
    return null
  }

  return (
    <BookingPageShell title="Встреча забронирована">
      <ConfirmationCard
        confirmation={confirmation}
        onGoHome={() => navigate("/", { state: { bookingSuccess: true } })}
      />
    </BookingPageShell>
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
