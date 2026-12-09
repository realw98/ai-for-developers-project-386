import { afterEach, beforeAll, describe, it, expect, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"

import { client } from "@/generated/client.gen"
import { AppRouter } from "@/app/router"
import { Toaster } from "@/components/ui/toast"

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  })

// 2026-06-01 is a Monday; the window covers two full working weeks.
const bookingWindow = {
  timeZone: "Asia/Novosibirsk",
  startDate: "2026-06-01",
  endDate: "2026-06-14",
  selectableDates: [
    "2026-06-01",
    "2026-06-02",
    "2026-06-03",
    "2026-06-04",
    "2026-06-05",
    "2026-06-08",
    "2026-06-09",
    "2026-06-10",
    "2026-06-11",
    "2026-06-12",
  ],
}

describe("booking landing page", () => {
  beforeAll(() => {
    client.setConfig({ baseUrl: "http://localhost/api" })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it("explains the service and navigates to the booking page", async () => {
    const user = userEvent.setup()
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify([
              {
                id: 1,
                name: "Знакомственный звонок",
                description: "Первая встреча для знакомства",
                durationMinutes: 30,
              },
            ]),
            { status: 200, headers: { "content-type": "application/json" } },
          ),
      ),
    )
    render(<AppRouter />)

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Договориться о встрече — просто",
      }),
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        "Сервис помогает выбрать подходящий формат встречи и удобное время в календаре.",
      ),
    ).toBeInTheDocument()

    await user.click(screen.getByRole("link", { name: "Записаться" }))

    expect(
      await screen.findByRole("heading", { level: 1, name: "Договориться о встрече" }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole("heading", { level: 2, name: "Выберите тип встречи" }),
    ).toBeInTheDocument()
    expect(
      await screen.findByRole("heading", { level: 3, name: "Знакомственный звонок" }),
    ).toBeInTheDocument()
  })

  it("shows a success toast on home after a completed booking", async () => {
    const user = userEvent.setup()
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: Request) => {
        const url = new URL(input.url)
        if (url.pathname === "/api/meeting-types") {
          return jsonResponse([
            {
              id: 1,
              name: "Знакомственный звонок",
              description: "Первая встреча для знакомства",
              durationMinutes: 30,
            },
          ])
        }
        if (url.pathname === "/api/booking-window") {
          return jsonResponse(bookingWindow)
        }
        if (url.pathname === "/api/meeting-types/1/availability") {
          return jsonResponse({
            date: "2026-06-11",
            timeZone: "Asia/Novosibirsk",
            slots: [{ start: "2026-06-11T09:30:00+07:00", end: "2026-06-11T10:00:00+07:00" }],
          })
        }
        if (url.pathname === "/api/bookings") {
          return jsonResponse(
            {
              id: 7,
              meetingTypeName: "Знакомственный звонок",
              start: "2026-06-11T09:30:00+07:00",
              end: "2026-06-11T10:00:00+07:00",
              timeZone: "Asia/Novosibirsk",
            },
            201,
          )
        }
        throw new Error(`Unexpected request: ${input.url}`)
      }),
    )
    // The router test above leaves jsdom on /booking; come back home first.
    window.history.replaceState({}, "", "/")
    render(
      <Toaster>
        <AppRouter />
      </Toaster>,
    )

    await user.click(screen.getByRole("link", { name: "Записаться" }))
    await user.click(await screen.findByRole("button", { name: "Выбрать" }))
    await screen.findByText("Запись открыта с 1 июня по 14 июня — выберите будний день.")
    await user.click(screen.getByRole("button", { name: /(^|\D)11 июня 2026/ }))
    await user.click(await screen.findByRole("button", { name: /09:30–10:00/ }))
    await user.type(screen.getByLabelText("Имя"), "Иван Петров")
    await user.type(screen.getByLabelText("Email"), "ivan@example.com")
    await user.click(screen.getByRole("button", { name: "Забронировать" }))

    expect(
      await screen.findByRole("heading", { level: 1, name: "Встреча забронирована" }),
    ).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "На главную" }))

    expect(
      await screen.findByRole("heading", { level: 1, name: "Договориться о встрече — просто" }),
    ).toBeInTheDocument()
    expect(await screen.findByText("Встреча забронирована")).toBeInTheDocument()
  })
})
