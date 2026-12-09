import { afterEach, beforeAll, describe, expect, it, vi } from "vitest"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MemoryRouter, useLocation } from "react-router"

import { client } from "@/generated/client.gen"
import { AppRoutes } from "@/app/router"
import type {
  BookingConfirmation,
  BookingWindow,
  CreateBookingRequest,
  MeetingTypeAvailability,
  PublicMeetingType,
} from "@/generated/types.gen"
import { Toaster } from "@/components/ui/toast"

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  })

const publicType = (overrides: Partial<PublicMeetingType> = {}): PublicMeetingType => ({
  id: 1,
  name: "Знакомственный звонок",
  description: "Первая встреча для знакомства",
  durationMinutes: 30,
  ...overrides,
})

// 2026-06-01 is a Monday; the window covers two full working weeks.
const bookingWindow: BookingWindow = {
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

const availability = (
  overrides: Partial<MeetingTypeAvailability> = {},
): MeetingTypeAvailability => ({
  date: "2026-06-11",
  timeZone: "Asia/Novosibirsk",
  slots: [
    { start: "2026-06-11T09:00:00+07:00", end: "2026-06-11T09:30:00+07:00" },
    { start: "2026-06-11T09:30:00+07:00", end: "2026-06-11T10:00:00+07:00" },
    { start: "2026-06-11T10:00:00+07:00", end: "2026-06-11T10:30:00+07:00" },
  ],
  ...overrides,
})

type RequestHandler = (options: {
  url: string
  method: string
  query: URLSearchParams
  body?: unknown
}) => Response | Promise<Response>

function stubFetch(handler: RequestHandler) {
  const fetchMock = vi.fn(async (input: Request) => {
    const url = new URL(input.url)
    const body =
      input.method === "POST"
        ? await input
            .clone()
            .json()
            .catch(() => undefined)
        : undefined
    return handler({
      url: url.pathname,
      method: input.method,
      query: url.searchParams,
      body,
    })
  })

  vi.stubGlobal("fetch", fetchMock)

  return fetchMock
}

function CurrentLocation() {
  const location = useLocation()

  return (
    <output aria-label="Current URL">
      {location.pathname}
      {location.search}
    </output>
  )
}

function renderPage() {
  return render(
    <Toaster>
      <MemoryRouter initialEntries={["/booking"]}>
        <CurrentLocation />
        <AppRoutes />
      </MemoryRouter>
    </Toaster>,
  )
}

async function selectFirstType(user: ReturnType<typeof userEvent.setup>) {
  const select = await screen.findByRole("button", { name: "Выбрать" })
  await user.click(select)
  await screen.findByText("Запись открыта с 1 июня по 14 июня — выберите будний день.")
}

const dayButtonName = (day: number) => new RegExp(`(^|\\D)${day} июня 2026`)
const slotButtonName = (label: string) => new RegExp(label)

describe("booking page", () => {
  beforeAll(() => {
    client.setConfig({ baseUrl: "http://localhost/api" })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it("shows the catalog with description and duration and enters the calendar step", async () => {
    const user = userEvent.setup()
    const fetchMock = stubFetch(({ url }) => {
      if (url === "/api/meeting-types") {
        return jsonResponse([publicType({ id: 2, name: "Разбор кода", durationMinutes: 45 })])
      }
      if (url === "/api/booking-window") {
        return jsonResponse(bookingWindow)
      }
      throw new Error(`Unexpected request: ${url}`)
    })
    renderPage()

    expect(
      await screen.findByRole("heading", { level: 3, name: "Разбор кода" }),
    ).toBeInTheDocument()
    expect(screen.getByText("Первая встреча для знакомства")).toBeInTheDocument()
    expect(screen.getByText("45 минут")).toBeInTheDocument()

    await selectFirstType(user)

    expect(fetchMock).toHaveBeenCalledWith(
      expect.objectContaining({ url: "http://localhost/api/booking-window" }),
    )
  })

  it("shows a catalog load error and retries on demand", async () => {
    const user = userEvent.setup()
    let failures = 1
    stubFetch(({ url }) => {
      if (url !== "/api/meeting-types") {
        throw new Error(`Unexpected request: ${url}`)
      }
      if (failures > 0) {
        failures -= 1
        return new Response("boom", { status: 500 })
      }
      return jsonResponse([publicType()])
    })
    renderPage()

    expect(await screen.findByText("Не удалось загрузить типы встреч")).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Повторить" }))

    expect(
      await screen.findByRole("heading", { level: 3, name: "Знакомственный звонок" }),
    ).toBeInTheDocument()
  })

  it("shows the empty catalog state", async () => {
    stubFetch(({ url }) => {
      if (url === "/api/meeting-types") {
        return jsonResponse([])
      }
      throw new Error(`Unexpected request: ${url}`)
    })
    renderPage()

    expect(await screen.findByText("Нет доступных типов встреч")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Вернуться на главную" })).toBeInTheDocument()
  })

  it("disables weekends and dates outside the window", async () => {
    const user = userEvent.setup()
    stubFetch(({ url }) => {
      if (url === "/api/meeting-types") {
        return jsonResponse([publicType()])
      }
      if (url === "/api/booking-window") {
        return jsonResponse(bookingWindow)
      }
      throw new Error(`Unexpected request: ${url}`)
    })
    renderPage()

    await selectFirstType(user)

    expect(screen.getByRole("button", { name: dayButtonName(4) })).toBeEnabled()
    expect(screen.getByRole("button", { name: dayButtonName(6) })).toBeDisabled()
    expect(screen.getByRole("button", { name: dayButtonName(7) })).toBeDisabled()
    expect(screen.getByRole("button", { name: dayButtonName(15) })).toBeDisabled()
  })

  it("uses the API selectable dates to enable calendar days", async () => {
    const user = userEvent.setup()
    stubFetch(({ url }) => {
      if (url === "/api/meeting-types") {
        return jsonResponse([publicType()])
      }
      if (url === "/api/booking-window") {
        return jsonResponse({
          ...bookingWindow,
          selectableDates: ["2026-06-02", "2026-06-04"],
        })
      }
      throw new Error(`Unexpected request: ${url}`)
    })
    renderPage()

    await selectFirstType(user)

    expect(screen.getByRole("button", { name: dayButtonName(2) })).toBeEnabled()
    expect(screen.getByRole("button", { name: dayButtonName(3) })).toBeDisabled()
    expect(screen.getByRole("button", { name: dayButtonName(4) })).toBeEnabled()
    expect(screen.getByRole("button", { name: dayButtonName(5) })).toBeDisabled()
  })

  it("loads slots for the selected date and shows them in the owner timezone", async () => {
    const user = userEvent.setup()
    const fetchMock = stubFetch(({ url, query }) => {
      if (url === "/api/meeting-types") {
        return jsonResponse([publicType()])
      }
      if (url === "/api/booking-window") {
        return jsonResponse(bookingWindow)
      }
      if (url === "/api/meeting-types/1/availability") {
        expect(query.get("date")).toBe("2026-06-11")
        return jsonResponse(availability())
      }
      throw new Error(`Unexpected request: ${url}`)
    })
    renderPage()

    await selectFirstType(user)
    await user.click(screen.getByRole("button", { name: dayButtonName(11) }))

    expect(
      await screen.findByRole("button", { name: slotButtonName("09:00–09:30") }),
    ).toBeInTheDocument()
    expect(screen.getByRole("button", { name: slotButtonName("09:30–10:00") })).toBeInTheDocument()
    expect(screen.getByText("Время указано в часовом поясе Asia/Novosibirsk")).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith(
      expect.objectContaining({
        url: "http://localhost/api/meeting-types/1/availability?date=2026-06-11",
      }),
    )
  })

  it("shows the agreed empty state when the day has no slots", async () => {
    const user = userEvent.setup()
    stubFetch(({ url }) => {
      if (url === "/api/meeting-types") {
        return jsonResponse([publicType()])
      }
      if (url === "/api/booking-window") {
        return jsonResponse(bookingWindow)
      }
      if (url === "/api/meeting-types/1/availability") {
        return jsonResponse(availability({ slots: [] }))
      }
      throw new Error(`Unexpected request: ${url}`)
    })
    renderPage()

    await selectFirstType(user)
    await user.click(screen.getByRole("button", { name: dayButtonName(11) }))

    expect(await screen.findByText("На этот день свободного времени нет")).toBeInTheDocument()
  })

  it("shows a slot load error and retries on demand", async () => {
    const user = userEvent.setup()
    let failures = 1
    stubFetch(({ url }) => {
      if (url === "/api/meeting-types") {
        return jsonResponse([publicType()])
      }
      if (url === "/api/booking-window") {
        return jsonResponse(bookingWindow)
      }
      if (url === "/api/meeting-types/1/availability") {
        if (failures > 0) {
          failures -= 1
          return new Response("boom", { status: 500 })
        }
        return jsonResponse(availability())
      }
      throw new Error(`Unexpected request: ${url}`)
    })
    renderPage()

    await selectFirstType(user)
    await user.click(screen.getByRole("button", { name: dayButtonName(11) }))

    expect(await screen.findByText("Не удалось загрузить свободное время")).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Повторить" }))

    expect(
      await screen.findByRole("button", { name: slotButtonName("09:00–09:30") }),
    ).toBeInTheDocument()
  })

  it("ignores stale availability responses", async () => {
    const user = userEvent.setup()
    const slowResponse: { resolve?: (body: MeetingTypeAvailability) => void } = {}
    stubFetch(({ url, query }) => {
      if (url === "/api/meeting-types") {
        return jsonResponse([publicType()])
      }
      if (url === "/api/booking-window") {
        return jsonResponse(bookingWindow)
      }
      if (url === "/api/meeting-types/1/availability") {
        const date = query.get("date")
        if (date === "2026-06-10") {
          return new Promise<Response>((resolve) => {
            slowResponse.resolve = (body) => resolve(jsonResponse(body))
          })
        }
        return jsonResponse(
          availability({
            date: date ?? "2026-06-11",
            slots: [{ start: "2026-06-11T14:00:00+07:00", end: "2026-06-11T14:30:00+07:00" }],
          }),
        )
      }
      throw new Error(`Unexpected request: ${url}`)
    })
    renderPage()

    await selectFirstType(user)
    await user.click(screen.getByRole("button", { name: dayButtonName(10) }))
    await user.click(screen.getByRole("button", { name: dayButtonName(11) }))

    expect(
      await screen.findByRole("button", { name: slotButtonName("14:00–14:30") }),
    ).toBeInTheDocument()

    slowResponse.resolve?.(
      availability({
        date: "2026-06-10",
        slots: [{ start: "2026-06-10T09:00:00+07:00", end: "2026-06-10T09:30:00+07:00" }],
      }),
    )

    await waitFor(() => {
      expect(
        screen.queryByRole("button", { name: slotButtonName("09:00–09:30") }),
      ).not.toBeInTheDocument()
    })
    expect(screen.getByRole("button", { name: slotButtonName("14:00–14:30") })).toBeInTheDocument()
  })

  it("shows the booking form with the selected time and returns to slots", async () => {
    const user = userEvent.setup()
    stubFetch(({ url }) => {
      if (url === "/api/meeting-types") {
        return jsonResponse([publicType()])
      }
      if (url === "/api/booking-window") {
        return jsonResponse(bookingWindow)
      }
      if (url === "/api/meeting-types/1/availability") {
        return jsonResponse(availability())
      }
      throw new Error(`Unexpected request: ${url}`)
    })
    renderPage()

    await selectFirstType(user)
    await user.click(screen.getByRole("button", { name: dayButtonName(11) }))
    await user.click(await screen.findByRole("button", { name: slotButtonName("09:30–10:00") }))

    expect(
      await screen.findByRole("heading", { level: 3, name: "Бронирование" }),
    ).toBeInTheDocument()
    expect(screen.getByText("Знакомственный звонок")).toBeInTheDocument()
    expect(screen.getByText("11 июня, четверг")).toBeInTheDocument()
    expect(screen.getByText("09:30–10:00")).toBeInTheDocument()
    expect(screen.getByText("Asia/Novosibirsk")).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "← Выбрать другое время" }))

    expect(screen.getByRole("button", { name: slotButtonName("09:00–09:30") })).toBeInTheDocument()
  })

  it("returns to the catalog with a notice when the type is gone", async () => {
    const user = userEvent.setup()
    let catalogRequests = 0
    stubFetch(({ url }) => {
      if (url === "/api/meeting-types") {
        catalogRequests += 1
        return jsonResponse([publicType()])
      }
      if (url === "/api/booking-window") {
        return jsonResponse(bookingWindow)
      }
      if (url === "/api/meeting-types/1/availability") {
        return jsonResponse(
          { code: "MEETING_TYPE_NOT_FOUND", message: "Тип встречи не найден или удалён." },
          404,
        )
      }
      throw new Error(`Unexpected request: ${url}`)
    })
    renderPage()

    await selectFirstType(user)
    await user.click(screen.getByRole("button", { name: dayButtonName(11) }))

    expect(
      await screen.findByText("Этот тип встречи больше не доступен. Выберите другой."),
    ).toBeInTheDocument()
    expect(
      await screen.findByRole("heading", { level: 2, name: "Выберите тип встречи" }),
    ).toBeInTheDocument()
    expect(catalogRequests).toBe(2)
  })

  it("refreshes the window and asks to pick a date again on a stale window error", async () => {
    const user = userEvent.setup()
    let windowRequests = 0
    stubFetch(({ url }) => {
      if (url === "/api/meeting-types") {
        return jsonResponse([publicType()])
      }
      if (url === "/api/booking-window") {
        windowRequests += 1
        return jsonResponse(bookingWindow)
      }
      if (url === "/api/meeting-types/1/availability") {
        return jsonResponse(
          {
            code: "VALIDATION_ERROR",
            message: "Проверьте корректность выбора даты.",
            fieldErrors: [{ field: "date", message: "Выберите будний день внутри окна записи." }],
          },
          400,
        )
      }
      throw new Error(`Unexpected request: ${url}`)
    })
    renderPage()

    await selectFirstType(user)
    await user.click(screen.getByRole("button", { name: dayButtonName(11) }))

    expect(
      await screen.findByText("Окно записи изменилось. Выберите дату заново."),
    ).toBeInTheDocument()
    expect(
      screen.getByText("Выберите дату в календаре, чтобы увидеть доступные слоты."),
    ).toBeInTheDocument()
    expect(windowRequests).toBe(2)
  })

  const confirmation: BookingConfirmation = {
    id: 7,
    meetingTypeName: "Знакомственный звонок",
    start: "2026-06-11T09:30:00+07:00",
    end: "2026-06-11T10:00:00+07:00",
    timeZone: "Asia/Novosibirsk",
  }

  const fillGuestForm = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.type(screen.getByLabelText("Имя"), "Иван Петров")
    await user.type(screen.getByLabelText("Email"), "ivan@example.com")
  }

  it("books the selected slot and shows the confirmation", async () => {
    const user = userEvent.setup()
    const fetchMock = stubFetch(({ url, method, body }) => {
      if (url === "/api/meeting-types") {
        return jsonResponse([publicType()])
      }
      if (url === "/api/booking-window") {
        return jsonResponse(bookingWindow)
      }
      if (url === "/api/meeting-types/1/availability") {
        return jsonResponse(availability())
      }
      if (url === "/api/bookings" && method === "POST") {
        expect(body).toEqual({
          meetingTypeId: 1,
          start: "2026-06-11T09:30:00+07:00",
          guestName: "Иван Петров",
          guestEmail: "ivan@example.com",
        } satisfies CreateBookingRequest)
        return jsonResponse(confirmation, 201)
      }
      throw new Error(`Unexpected request: ${url}`)
    })
    renderPage()

    await selectFirstType(user)
    await user.click(screen.getByRole("button", { name: dayButtonName(11) }))
    await user.click(await screen.findByRole("button", { name: slotButtonName("09:30–10:00") }))
    await fillGuestForm(user)
    await user.click(screen.getByRole("button", { name: "Забронировать" }))

    expect(
      await screen.findByRole("heading", { level: 1, name: "Встреча забронирована" }),
    ).toBeInTheDocument()
    expect(screen.getByRole("heading", { level: 2, name: "Детали встречи" })).toBeInTheDocument()
    expect(screen.getByText("Знакомственный звонок")).toBeInTheDocument()
    expect(screen.getByText("11 июня, четверг")).toBeInTheDocument()
    expect(screen.getByText("09:30–10:00")).toBeInTheDocument()
    expect(screen.getByText("Asia/Novosibirsk")).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(4)
  })

  it("shows required field errors without sending the request", async () => {
    const user = userEvent.setup()
    const fetchMock = stubFetch(({ url }) => {
      if (url === "/api/meeting-types") {
        return jsonResponse([publicType()])
      }
      if (url === "/api/booking-window") {
        return jsonResponse(bookingWindow)
      }
      if (url === "/api/meeting-types/1/availability") {
        return jsonResponse(availability())
      }
      throw new Error(`Unexpected request: ${url}`)
    })
    renderPage()

    await selectFirstType(user)
    await user.click(screen.getByRole("button", { name: dayButtonName(11) }))
    await user.click(await screen.findByRole("button", { name: slotButtonName("09:30–10:00") }))
    await user.click(screen.getByRole("button", { name: "Забронировать" }))

    expect(await screen.findByText("Введите имя (1–120 символов).")).toBeInTheDocument()
    expect(screen.getByText("Введите email.")).toBeInTheDocument()

    const requestedUrls = fetchMock.mock.calls.map((call) => new URL(call[0].url).pathname)
    expect(requestedUrls).not.toContain("/api/bookings")
  })

  it("shows server field errors and keeps the entered values", async () => {
    const user = userEvent.setup()
    stubFetch(({ url, method }) => {
      if (url === "/api/meeting-types") {
        return jsonResponse([publicType()])
      }
      if (url === "/api/booking-window") {
        return jsonResponse(bookingWindow)
      }
      if (url === "/api/meeting-types/1/availability") {
        return jsonResponse(availability())
      }
      if (url === "/api/bookings" && method === "POST") {
        return jsonResponse(
          {
            code: "VALIDATION_ERROR",
            message: "Проверьте корректность заполнения полей.",
            fieldErrors: [
              { field: "guestName", message: "Имя должно быть строкой от 1 до 120 символов." },
              { field: "guestEmail", message: "Укажите корректный email." },
            ],
          },
          400,
        )
      }
      throw new Error(`Unexpected request: ${url}`)
    })
    renderPage()

    await selectFirstType(user)
    await user.click(screen.getByRole("button", { name: dayButtonName(11) }))
    await user.click(await screen.findByRole("button", { name: slotButtonName("09:30–10:00") }))
    await user.type(screen.getByLabelText("Имя"), "Иван Петров")
    await user.type(screen.getByLabelText("Email"), "не-email")
    await user.click(screen.getByRole("button", { name: "Забронировать" }))

    expect(
      await screen.findByText("Имя должно быть строкой от 1 до 120 символов."),
    ).toBeInTheDocument()
    expect(screen.getByText("Укажите корректный email.")).toBeInTheDocument()
    expect(screen.getByLabelText("Имя")).toHaveValue("Иван Петров")
    expect(screen.getByLabelText("Email")).toHaveValue("не-email")
  })

  it("returns to the same date with a toast on a conflict and keeps guest data", async () => {
    const user = userEvent.setup()
    let availabilityRequests = 0
    const availabilityDates: (string | null)[] = []
    let bookingRequests = 0
    stubFetch(({ url, method, query }) => {
      if (url === "/api/meeting-types") {
        return jsonResponse([publicType()])
      }
      if (url === "/api/booking-window") {
        return jsonResponse(bookingWindow)
      }
      if (url === "/api/meeting-types/1/availability") {
        availabilityRequests += 1
        availabilityDates.push(query.get("date"))
        if (availabilityRequests > 1) {
          return jsonResponse(
            availability({
              slots: availability().slots.filter(
                (slot) => slot.start !== "2026-06-11T09:30:00+07:00",
              ),
            }),
          )
        }
        return jsonResponse(availability())
      }
      if (url === "/api/bookings" && method === "POST") {
        bookingRequests += 1
        return jsonResponse(
          { code: "SLOT_UNAVAILABLE", message: "Это время уже занято. Выберите другое." },
          409,
        )
      }
      throw new Error(`Unexpected request: ${url}`)
    })
    renderPage()

    await selectFirstType(user)
    await user.click(screen.getByRole("button", { name: dayButtonName(11) }))
    await user.click(await screen.findByRole("button", { name: slotButtonName("09:30–10:00") }))
    await fillGuestForm(user)
    await user.click(screen.getByRole("button", { name: "Забронировать" }))

    expect(
      await screen.findByText("Это время уже заняли. Выберите другое время.", {
        selector: '[data-slot="toast-title"]',
      }),
    ).toBeInTheDocument()
    await waitFor(() =>
      expect(screen.getByLabelText("Current URL").textContent).toBe(
        "/booking/1/schedule?date=2026-06-11",
      ),
    )
    await waitFor(() => expect(availabilityRequests).toBe(2))
    expect(screen.getByRole("button", { name: slotButtonName("09:00–09:30") })).toBeInTheDocument()
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: slotButtonName("09:30–10:00") })).toBeNull(),
    )
    expect(availabilityDates).toEqual(["2026-06-11", "2026-06-11"])
    expect(bookingRequests).toBe(1)

    await user.click(screen.getByRole("button", { name: slotButtonName("10:00–10:30") }))

    await waitFor(() =>
      expect(screen.getByLabelText("Current URL").textContent).toBe(
        "/booking/1/form?start=2026-06-11T10%3A00%3A00%2B07%3A00",
      ),
    )
    expect(await screen.findByLabelText("Имя")).toHaveValue("Иван Петров")
    expect(screen.getByLabelText("Email")).toHaveValue("ivan@example.com")
  })

  it("offers a manual retry after a temporary failure", async () => {
    const user = userEvent.setup()
    let bookingRequests = 0
    stubFetch(({ url, method }) => {
      if (url === "/api/meeting-types") {
        return jsonResponse([publicType()])
      }
      if (url === "/api/booking-window") {
        return jsonResponse(bookingWindow)
      }
      if (url === "/api/meeting-types/1/availability") {
        return jsonResponse(availability())
      }
      if (url === "/api/bookings" && method === "POST") {
        bookingRequests += 1
        if (bookingRequests === 1) {
          return jsonResponse(
            {
              code: "BOOKING_TEMPORARILY_UNAVAILABLE",
              message: "Сервер сейчас перегружен. Повторите бронирование через некоторое время.",
            },
            503,
          )
        }
        return jsonResponse(confirmation, 201)
      }
      throw new Error(`Unexpected request: ${url}`)
    })
    renderPage()

    await selectFirstType(user)
    await user.click(screen.getByRole("button", { name: dayButtonName(11) }))
    await user.click(await screen.findByRole("button", { name: slotButtonName("09:30–10:00") }))
    await fillGuestForm(user)
    await user.click(screen.getByRole("button", { name: "Забронировать" }))

    expect(
      await screen.findByText(
        "Сервер сейчас перегружен. Повторите бронирование через некоторое время.",
      ),
    ).toBeInTheDocument()
    expect(screen.getByLabelText("Current URL").textContent).toBe(
      "/booking/1/form?start=2026-06-11T09%3A30%3A00%2B07%3A00",
    )
    expect(screen.getByText("09:30–10:00")).toBeInTheDocument()
    expect(screen.getByLabelText("Имя")).toHaveValue("Иван Петров")
    expect(screen.getByLabelText("Email")).toHaveValue("ivan@example.com")
    expect(bookingRequests).toBe(1)
    expect(screen.getByRole("button", { name: "Забронировать" })).toBeEnabled()

    await user.click(screen.getByRole("button", { name: "Забронировать" }))

    expect(
      await screen.findByRole("heading", { level: 1, name: "Встреча забронирована" }),
    ).toBeInTheDocument()
    expect(screen.getByLabelText("Current URL").textContent).toBe("/booking/confirmation")
  })

  it("returns to the catalog with a notice when the type is removed during submit", async () => {
    const user = userEvent.setup()
    let catalogRequests = 0
    stubFetch(({ url, method }) => {
      if (url === "/api/meeting-types") {
        catalogRequests += 1
        return jsonResponse([publicType()])
      }
      if (url === "/api/booking-window") {
        return jsonResponse(bookingWindow)
      }
      if (url === "/api/meeting-types/1/availability") {
        return jsonResponse(availability())
      }
      if (url === "/api/bookings" && method === "POST") {
        return jsonResponse(
          { code: "MEETING_TYPE_NOT_FOUND", message: "Тип встречи не найден или удалён." },
          404,
        )
      }
      throw new Error(`Unexpected request: ${url}`)
    })
    renderPage()

    await selectFirstType(user)
    await user.click(screen.getByRole("button", { name: dayButtonName(11) }))
    await user.click(await screen.findByRole("button", { name: slotButtonName("09:30–10:00") }))
    await fillGuestForm(user)
    await user.click(screen.getByRole("button", { name: "Забронировать" }))

    expect(
      await screen.findByText("Этот тип встречи больше не доступен. Выберите другой."),
    ).toBeInTheDocument()
    expect(
      await screen.findByRole("heading", { level: 2, name: "Выберите тип встречи" }),
    ).toBeInTheDocument()
    expect(catalogRequests).toBe(2)
  })
})
