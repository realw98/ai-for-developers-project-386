import { afterEach, beforeAll, describe, expect, it, vi } from "vitest"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MemoryRouter, useLocation, useNavigate } from "react-router"

import { Toaster } from "@/components/ui/toast"
import { client } from "@/generated/client.gen"
import type {
  BookingWindow,
  MeetingTypeAvailability,
  PublicMeetingType,
} from "@/generated/types.gen"
import { AppRoutes } from "@/app/router"

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  })

const publicType: PublicMeetingType = {
  id: 1,
  name: "Знакомственный звонок",
  description: "Первая встреча для знакомства",
  durationMinutes: 30,
}

const bookingWindow: BookingWindow = {
  timeZone: "Asia/Novosibirsk",
  startDate: "2026-06-01",
  endDate: "2026-06-14",
  selectableDates: ["2026-06-11"],
}

const availability: MeetingTypeAvailability = {
  date: "2026-06-11",
  timeZone: "Asia/Novosibirsk",
  slots: [
    { start: "2026-06-11T09:00:00+07:00", end: "2026-06-11T09:30:00+07:00" },
    { start: "2026-06-11T09:30:00+07:00", end: "2026-06-11T10:00:00+07:00" },
  ],
}

function LocationProbe() {
  const location = useLocation()
  const navigate = useNavigate()

  return (
    <div>
      <output data-testid="current-url">{location.pathname + location.search}</output>
      <button onClick={() => navigate(-1)}>Browser back</button>
      <button onClick={() => navigate(1)}>Browser forward</button>
    </div>
  )
}

function renderApp(initialEntry: string) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Toaster>
        <AppRoutes />
        <LocationProbe />
      </Toaster>
    </MemoryRouter>,
  )
}

function stubBookingApi() {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (request: Request) => {
      const url = new URL(request.url)
      if (url.pathname === "/api/meeting-types") {
        return jsonResponse([publicType])
      }
      if (url.pathname === "/api/booking-window") {
        return jsonResponse(bookingWindow)
      }
      if (url.pathname === "/api/meeting-types/1/availability") {
        return jsonResponse(availability)
      }
      throw new Error(`Unexpected request: ${url.pathname}`)
    }),
  )
}

function currentUrl() {
  return new URL(screen.getByTestId("current-url").textContent ?? "", "http://localhost")
}

describe("guest booking routes", () => {
  beforeAll(() => {
    client.setConfig({ baseUrl: "http://localhost/api" })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it("completes a booking, shows confirmation details, and returns home with a toast", async () => {
    const user = userEvent.setup()
    vi.stubGlobal(
      "fetch",
      vi.fn(async (request: Request) => {
        const url = new URL(request.url)
        if (url.pathname === "/api/meeting-types") {
          return jsonResponse([publicType])
        }
        if (url.pathname === "/api/booking-window") {
          return jsonResponse(bookingWindow)
        }
        if (url.pathname === "/api/meeting-types/1/availability") {
          return jsonResponse(availability)
        }
        if (url.pathname === "/api/bookings" && request.method === "POST") {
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
        throw new Error(`Unexpected request: ${url.pathname}`)
      }),
    )
    renderApp("/booking/1/form?start=2026-06-11T09%3A30%3A00%2B07%3A00")

    expect(await screen.findByRole("heading", { name: "Бронирование" })).toBeInTheDocument()
    await user.type(screen.getByLabelText("Имя"), "Иван Петров")
    await user.type(screen.getByLabelText("Email"), "ivan@example.com")
    await user.click(screen.getByRole("button", { name: "Забронировать" }))

    expect(
      await screen.findByRole("heading", { level: 1, name: "Встреча забронирована" }),
    ).toBeInTheDocument()
    expect(screen.getByRole("heading", { level: 2, name: "Детали встречи" })).toBeInTheDocument()
    expect(screen.getByText("Знакомственный звонок")).toBeInTheDocument()
    expect(screen.getByText("11 июня, четверг")).toBeInTheDocument()
    expect(screen.getByText("09:30–10:00")).toBeInTheDocument()
    expect(screen.getByText("Asia/Novosibirsk")).toBeInTheDocument()
    expect(currentUrl().pathname).toBe("/booking/confirmation")

    await user.click(screen.getByRole("button", { name: "На главную" }))

    expect(
      await screen.findByRole("heading", { level: 1, name: "Договориться о встрече — просто" }),
    ).toBeInTheDocument()
    expect(
      await screen.findByText("Встреча забронирована", {
        selector: '[data-slot="toast-title"]',
      }),
    ).toBeInTheDocument()
    expect(currentUrl().pathname).toBe("/")
  })

  it("redirects direct or refreshed confirmation URLs without success data", async () => {
    stubBookingApi()
    renderApp("/booking/confirmation")

    await waitFor(() => expect(currentUrl().pathname).toBe("/booking"))

    expect(await screen.findByRole("heading", { name: "Выберите тип встречи" })).toBeInTheDocument()
    expect(screen.queryByRole("heading", { name: "Встреча забронирована" })).not.toBeInTheDocument()
  })

  it("keeps the selected meeting type, date, and slot in routes and browser history", async () => {
    const user = userEvent.setup()
    stubBookingApi()
    renderApp("/booking")

    await user.click(await screen.findByRole("button", { name: "Выбрать" }))
    expect(currentUrl().pathname).toBe("/booking/1/schedule")

    await user.click(await screen.findByRole("button", { name: /11 июня 2026/ }))
    expect(currentUrl().searchParams.get("date")).toBe("2026-06-11")

    await user.click(await screen.findByRole("button", { name: /09:30–10:00/ }))
    expect(currentUrl().pathname).toBe("/booking/1/form")
    expect(currentUrl().searchParams.get("start")).toBe("2026-06-11T09:30:00+07:00")
    expect(await screen.findByRole("heading", { name: "Бронирование" })).toBeInTheDocument()
    await user.type(screen.getByLabelText("Имя"), "Иван Петров")
    await user.type(screen.getByLabelText("Email"), "ivan@example.com")

    await user.click(screen.getByRole("button", { name: "Browser back" }))
    expect(currentUrl().pathname).toBe("/booking/1/schedule")
    expect(currentUrl().searchParams.get("date")).toBe("2026-06-11")
    expect(await screen.findByRole("button", { name: /09:30–10:00/ })).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Browser forward" }))
    expect(currentUrl().pathname).toBe("/booking/1/form")
    expect(currentUrl().searchParams.get("start")).toBe("2026-06-11T09:30:00+07:00")
    expect(await screen.findByRole("heading", { name: "Бронирование" })).toBeInTheDocument()
    expect(screen.getByLabelText("Имя")).toHaveValue("Иван Петров")
    expect(screen.getByLabelText("Email")).toHaveValue("ivan@example.com")
  })

  it("restores the selected date and available slots from a direct schedule URL", async () => {
    stubBookingApi()
    renderApp("/booking/1/schedule?date=2026-06-11")

    expect(await screen.findByRole("button", { name: /09:00–09:30/ })).toBeInTheDocument()
    expect(currentUrl().pathname).toBe("/booking/1/schedule")
    expect(currentUrl().searchParams.get("date")).toBe("2026-06-11")
    expect(screen.getByRole("button", { name: /11 июня 2026/ })).toHaveAttribute(
      "data-selected-single",
      "true",
    )
  })

  it("returns to the catalog when a guest changes the meeting type", async () => {
    const user = userEvent.setup()
    stubBookingApi()
    renderApp("/booking")

    await user.click(await screen.findByRole("button", { name: "Выбрать" }))
    await user.click(await screen.findByRole("button", { name: "Сменить тип" }))

    expect(currentUrl().pathname).toBe("/booking")
    expect(await screen.findByRole("heading", { name: "Выберите тип встречи" })).toBeInTheDocument()
  })

  it.each([
    "/booking/not-a-number/schedule",
    "/booking/0/form?start=2026-06-11T09%3A30%3A00%2B07%3A00",
    "/booking/01/schedule",
    "/booking/1e0/schedule",
    "/booking/0x1/form?start=2026-06-11T09%3A30%3A00%2B07%3A00",
  ])("returns an invalid meeting type ID to the catalog with a notice: %s", async (entry) => {
    stubBookingApi()
    renderApp(entry)

    expect(
      await screen.findByText("Этот тип встречи больше не доступен. Выберите другой."),
    ).toBeInTheDocument()
    await waitFor(() => expect(currentUrl().pathname).toBe("/booking"))
    expect(await screen.findByRole("heading", { name: "Выберите тип встречи" })).toBeInTheDocument()
  })

  it("restores the selected slot from a direct form URL", async () => {
    stubBookingApi()
    renderApp("/booking/1/form?start=2026-06-11T09%3A30%3A00%2B07%3A00")

    expect(await screen.findByRole("heading", { name: "Бронирование" })).toBeInTheDocument()
    expect(screen.getByText("09:30–10:00")).toBeInTheDocument()
    expect(screen.getByLabelText("Имя")).toHaveValue("")
    expect(currentUrl().pathname).toBe("/booking/1/form")
    expect(currentUrl().searchParams.get("start")).toBe("2026-06-11T09:30:00+07:00")
  })

  it("returns an invalid slot URL to the schedule with an explanation", async () => {
    stubBookingApi()
    renderApp("/booking/1/form?start=2026-06-11T09%3A45%3A00%2B07%3A00")

    expect(
      await screen.findByText("Выбранное время больше недоступно. Выберите другой слот."),
    ).toBeInTheDocument()
    await waitFor(() => {
      expect(currentUrl().pathname).toBe("/booking/1/schedule")
      expect(currentUrl().searchParams.get("date")).toBe("2026-06-11")
    })
  })
})
