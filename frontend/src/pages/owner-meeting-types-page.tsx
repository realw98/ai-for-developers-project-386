import { useCallback, useEffect, useState } from "react"
import { Link } from "react-router"

import { MeetingTypeForm } from "@/components/meeting-type-form"
import { OwnerNav } from "@/components/owner-nav"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { toast } from "@/components/ui/toast"
import type { OwnerMeetingType } from "@/generated/types.gen"
import { listOwnerMeetingTypes, removeMeetingType } from "@/lib/api"

type LoadState = "loading" | "error" | "ready"
type RemoveOutcome = "removed" | "missing" | "error"

const REMOVED_TOAST_TITLE = "Тип встречи удалён"
const ALREADY_REMOVED_TOAST_TITLE = "Тип встречи уже удалён"
const REMOVE_FAILURE_TITLE = "Не удалось удалить тип встречи"
const REMOVE_FAILURE_DESCRIPTION = "Проверьте подключение и попробуйте ещё раз."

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

  // The list is only updated after a confirmed server response, so a
  // failed request never produces a false "removed" state.
  const handleRemove = useCallback(
    async (meetingType: OwnerMeetingType): Promise<RemoveOutcome> => {
      const { response } = await removeMeetingType({ path: { id: meetingType.id } })

      if (response?.ok) {
        toast.add({ title: REMOVED_TOAST_TITLE, type: "success" })
        void loadMeetingTypes()
        return "removed"
      }

      if (response?.status === 404) {
        toast.add({ title: ALREADY_REMOVED_TOAST_TITLE, type: "info" })
        void loadMeetingTypes()
        return "missing"
      }

      toast.add({
        title: REMOVE_FAILURE_TITLE,
        description: REMOVE_FAILURE_DESCRIPTION,
        type: "error",
      })
      return "error"
    },
    [loadMeetingTypes],
  )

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
                    <MeetingTypeCard
                      key={meetingType.id}
                      meetingType={meetingType}
                      onRemove={handleRemove}
                    />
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

function MeetingTypeCard({
  meetingType,
  onRemove,
}: {
  meetingType: OwnerMeetingType
  onRemove?: (meetingType: OwnerMeetingType) => Promise<RemoveOutcome>
}) {
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [removing, setRemoving] = useState(false)

  const handleConfirm = async () => {
    if (onRemove === undefined) {
      return
    }

    setRemoving(true)
    const outcome = await onRemove(meetingType)
    setRemoving(false)

    // A temporary failure keeps the dialog open, so the owner can retry
    // the removal with one more click once the server recovers.
    if (outcome !== "error") {
      setConfirmOpen(false)
    }
  }

  return (
    <li className="rounded-2xl border border-[#d6d8d1] bg-white p-6">
      <div className="flex flex-wrap items-center gap-3">
        <h3 className="text-lg font-semibold tracking-[-0.01em]">{meetingType.name}</h3>
        {meetingType.status === "removed" ? (
          <span className="rounded-full border border-[#e7e5df] px-2.5 py-0.5 text-xs font-medium text-[#8a8f85]">
            Удалён
          </span>
        ) : (
          <>
            <span className="rounded-full border border-[#dde4d8] bg-[#eef1ea] px-2.5 py-0.5 text-xs font-medium text-[#4c5149]">
              {meetingType.durationMinutes} минут
            </span>
            <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
              <AlertDialogTrigger render={<Button variant="outline" size="sm" />}>
                Удалить
              </AlertDialogTrigger>
              <AlertDialogContent aria-labelledby="remove-meeting-type-title">
                <AlertDialogHeader>
                  <AlertDialogTitle
                    id="remove-meeting-type-title"
                    className="text-left sm:text-left"
                  >
                    Удалить тип встречи «{meetingType.name}»?
                  </AlertDialogTitle>
                  <AlertDialogDescription className="text-left sm:text-left">
                    Тип исчезнет из каталога гостей, и восстановить его будет нельзя. Уже
                    забронированные встречи останутся в расписании.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel disabled={removing}>Отмена</AlertDialogCancel>
                  <AlertDialogAction
                    variant="destructive"
                    disabled={removing}
                    onClick={() => void handleConfirm()}
                  >
                    {removing ? "Удаляем…" : "Удалить безвозвратно"}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </>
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
