import { Link } from "react-router";

export function BookingPage() {
  return (
    <main className="flex min-h-screen w-full items-center justify-center bg-[#f7f6f2] px-6 py-16 text-center text-[#20251f]">
      <section className="max-w-xl">
        <p className="text-xs font-semibold tracking-[0.2em] text-[#687362] uppercase sm:text-sm">
          Страница записи
        </p>
        <h1 className="mt-6 text-4xl leading-tight font-semibold tracking-[-0.04em] text-[#20251f] sm:text-5xl">
          Запись пока недоступна
        </h1>
        <p className="mt-5 text-lg leading-8 text-[#666a62]">
          Сейчас нельзя выбрать тип встречи или свободное время.
        </p>
        <Link
          className="mt-9 inline-flex min-h-11 items-center gap-2 rounded-full border border-[#d6d8d1] px-6 py-3 text-sm font-medium text-[#30352e] transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#252a23]"
          to="/"
        >
          <span aria-hidden="true">←</span>
          Вернуться на главную
        </Link>
      </section>
    </main>
  );
}
