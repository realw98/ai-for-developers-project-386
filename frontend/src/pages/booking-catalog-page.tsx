import { useCallback } from "react"
import { Link, useLocation, useNavigate } from "react-router"

import { Button } from "@/components/ui/button"
import type { PublicMeetingType } from "@/generated/types.gen"
import { usePublicMeetingTypes } from "@/pages/booking-route-data"
import { CatalogSkeleton, BookingPageShell, LoadErrorCard } from "@/pages/booking-page-shared"
import { schedulePath } from "@/pages/booking-route-utils"

export function BookingCatalogPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const notice = (location.state as { bookingNotice?: string } | null)?.bookingNotice
  const { state, retry } = usePublicMeetingTypes()
  const handleSelect = useCallback(
    (meetingType: PublicMeetingType) => navigate(schedulePath(meetingType.id)),
    [navigate],
  )

  return (
    <BookingPageShell title="Договориться о встрече">
      <section aria-labelledby="meeting-type-catalog" className="mt-10">
        <h2 id="meeting-type-catalog" className="text-xl font-semibold tracking-[-0.01em]">
          Выберите тип встречи
        </h2>
        {notice !== undefined && (
          <p
            role="status"
            className="mt-4 rounded-xl border border-[#e7e5df] bg-white px-4 py-3 text-sm text-[#4c5149]"
          >
            {notice}
          </p>
        )}

        {state.kind === "loading" && <CatalogSkeleton />}

        {state.kind === "error" && (
          <LoadErrorCard title="Не удалось загрузить типы встреч" onRetry={retry} />
        )}

        {state.kind === "ready" &&
          (state.meetingTypes.length === 0 ? (
            <CatalogEmpty />
          ) : (
            <ul className="mt-6 space-y-4">
              {state.meetingTypes.map((meetingType) => (
                <CatalogCard
                  key={meetingType.id}
                  meetingType={meetingType}
                  onSelect={() => handleSelect(meetingType)}
                />
              ))}
            </ul>
          ))}
      </section>
    </BookingPageShell>
  )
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
