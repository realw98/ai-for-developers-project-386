import { useCallback, useEffect, useState } from "react"
import { Link } from "react-router"

import { MeetingTypeForm } from "@/components/meeting-type-form"
import { OwnerNav } from "@/components/owner-nav"
import { Button } from "@/components/ui/button"
import { toast } from "@/components/ui/toast"
import type { OwnerMeetingType } from "@/generated/types.gen"
import { listOwnerMeetingTypes } from "@/lib/api"

type LoadState = "loading" | "error" | "ready"

export function OwnerMeetingTypesPage() {
  const [meetingTypes, setMeetingTypes] = useState<OwnerMeetingType[]>([])
  const [loadState, setLoadState] = useState<LoadState>("loading")
  const [formOpen, setFormOpen] = useState(false)

  const loadMeetingTypes = useCallback(async () => {
    const { data, response } = await listOwnerMeetingTypes()

    if (!response?.ok || data === undefined) {
      setLoadState("error")
      return
    }

    setMeetingTypes(data)
    setLoadState("ready")
  }, [])

  useEffect(() => {
    void loadMeetingTypes()
  }, [loadMeetingTypes])

  const activeTypes = meetingTypes.filter((meetingType) => meetingType.status === "active")
  const removedTypes = meetingTypes.filter((meetingType) => meetingType.status === "removed")

  const handleCreated = () => {
    toast.add({ title: "Тип встречи создан", type: "success" })
    setFormOpen(false)
    void loadMeetingTypes()
  }

  return (
    <main className="min-h-screen w-full bg-[#f7f6f2] px-6 py-12 text-[#20251f] sm:px-10 lg:px-16">
      <div className="mx-auto w-full max-w-3xl">
        <Link
          className="text-sm font-medium text-[#666a62] transition-colors hover:text-[#30352e]"
          to="/"
        >
          <span aria-hidden="true">←</span> На главную
        </Link>

        <p className="mt-6 text-xs font-semibold tracking-[0.2em] text-[#687362] uppercase sm:text-sm">
          Администрирование
        </p>
        <OwnerNav active="/owner/meeting-types" />
        <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-4xl leading-tight font-semibold tracking-[-0.04em] sm:text-5xl">
            Типы встреч
          </h1>
          {!formOpen && <Button onClick={() => setFormOpen(true)}>Новый тип встречи</Button>}
        </div>
        <p className="mt-5 text-base leading-7 text-[#666a62]">
          Создавайте предложения, которые гости увидят в каталоге и смогут забронировать.
        </p>

        {formOpen && (
          <MeetingTypeForm onCreated={handleCreated} onClose={() => setFormOpen(false)} />
        )}

        {loadState === "loading" && <MeetingTypesSkeleton />}

        {loadState === "error" && (
          <section className="mt-8 rounded-2xl border border-[#d6d8d1] bg-white p-8 text-center">
            <h2 className="text-lg font-semibold">Не удалось загрузить типы встреч</h2>
            <p className="mt-2 text-sm text-[#666a62]">Проверьте подключение и попробуйте снова.</p>
            <Button
              variant="outline"
              className="mt-5"
              onClick={() => {
                setLoadState("loading")
                void loadMeetingTypes()
              }}
            >
              Повторить
            </Button>
          </section>
        )}

        {loadState === "ready" && (
          <>
            {activeTypes.length === 0 ? (
              <EmptyState onCreate={() => setFormOpen(true)} />
            ) : (
              <section aria-labelledby="active-meeting-types" className="mt-10">
                <h2
                  id="active-meeting-types"
                  className="text-sm font-semibold tracking-[0.15em] text-[#687362] uppercase"
                >
                  Активные
                </h2>
                <ul className="mt-4 space-y-4">
                  {activeTypes.map((meetingType) => (
                    <MeetingTypeCard key={meetingType.id} meetingType={meetingType} />
                  ))}
                </ul>
              </section>
            )}

            {removedTypes.length > 0 && (
              <section aria-labelledby="removed-meeting-types" className="mt-10">
                <h2
                  id="removed-meeting-types"
                  className="text-sm font-semibold tracking-[0.15em] text-[#687362] uppercase"
                >
                  Удалённые
                </h2>
                <ul className="mt-4 space-y-4">
                  {removedTypes.map((meetingType) => (
                    <MeetingTypeCard key={meetingType.id} meetingType={meetingType} />
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
      </div>
    </main>
  )
}

function MeetingTypeCard({ meetingType }: { meetingType: OwnerMeetingType }) {
  return (
    <li className="rounded-2xl border border-[#d6d8d1] bg-white p-6">
      <div className="flex flex-wrap items-center gap-3">
        <h3 className="text-lg font-semibold tracking-[-0.01em]">{meetingType.name}</h3>
        {meetingType.status === "removed" ? (
          <span className="rounded-full border border-[#e7e5df] px-2.5 py-0.5 text-xs font-medium text-[#8a8f85]">
            Удалён
          </span>
        ) : (
          <span className="rounded-full border border-[#dde4d8] bg-[#eef1ea] px-2.5 py-0.5 text-xs font-medium text-[#4c5149]">
            {meetingType.durationMinutes} минут
          </span>
        )}
      </div>
      <p className="mt-2 leading-7 whitespace-pre-line text-[#666a62]">{meetingType.description}</p>
      {meetingType.status === "removed" && (
        <p className="mt-2 text-sm text-[#8a8f85]">
          {meetingType.durationMinutes} минут · недоступен гостям
        </p>
      )}
    </li>
  )
}

function EmptyState({ onCreate }: { onCreate: () => void }) {
  return (
    <section className="mt-10 rounded-2xl border border-[#d6d8d1] bg-white p-10 text-center">
      <h2 className="text-lg font-semibold">Активных типов встреч нет</h2>
      <p className="mt-2 text-sm leading-6 text-[#666a62]">
        Создайте первый тип встречи — он появится в каталоге гостей.
      </p>
      <Button className="mt-6" onClick={onCreate}>
        Создать тип встречи
      </Button>
    </section>
  )
}

function MeetingTypesSkeleton() {
  return (
    <div role="status" aria-busy="true" className="mt-10 space-y-4">
      <span className="sr-only">Загрузка типов встреч…</span>
      {[0, 1, 2].map((row) => (
        <div
          key={row}
          className="h-24 animate-pulse rounded-2xl border border-[#e7e5df] bg-white"
        />
      ))}
    </div>
  )
}
