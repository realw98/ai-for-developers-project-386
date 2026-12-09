import type { ReactNode } from "react"
import { Link } from "react-router"

import { Button } from "@/components/ui/button"

export function BookingPageShell({ title, children }: { title: string; children: ReactNode }) {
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
          {title}
        </h1>
        {children}
      </div>
    </main>
  )
}

export function BookingNotice({ message }: { message: string }) {
  return (
    <p
      role="status"
      className="mt-4 rounded-xl border border-[#e7e5df] bg-white px-4 py-3 text-sm text-[#4c5149]"
    >
      {message}
    </p>
  )
}

export function CatalogSkeleton() {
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

export function CalendarSkeleton() {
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

export function BookingFormSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      className="mt-10 animate-pulse rounded-2xl border border-[#e7e5df] bg-white p-8"
    >
      <span className="sr-only">Загружаем выбранный слот…</span>
      <div className="h-6 w-48 rounded bg-[#e7e5df]" />
      <div className="mt-6 h-24 rounded bg-[#f0efe9]" />
      <div className="mt-6 h-12 rounded bg-[#f0efe9]" />
    </div>
  )
}

export function LoadErrorCard({ title, onRetry }: { title: string; onRetry: () => void }) {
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

export function ZoneNote({ timeZone }: { timeZone: string | null }) {
  if (timeZone === null) {
    return null
  }

  return <p className="text-sm text-[#8a8f85]">Время указано в часовом поясе {timeZone}</p>
}

export function PanelCard({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-[#d6d8d1] bg-white p-6">
      <div className="flex min-h-40 flex-col justify-center">{children}</div>
    </div>
  )
}
