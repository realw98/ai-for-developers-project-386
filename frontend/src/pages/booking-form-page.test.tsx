import { afterEach, beforeAll, describe, expect, it, vi } from "vitest"
import { screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"

import type { CreateBookingRequest } from "@/generated/types.gen"
import * as bookingTestSupport from "@/pages/booking-test-support"

describe("booking form page", () => {
  beforeAll(() => bookingTestSupport.configureBookingApiClient())

  afterEach(() => vi.unstubAllGlobals())

  it("shows the booking form with the selected time and returns to slots", async () => {
    const user = userEvent.setup()
    bookingTestSupport.stubFetch(({ url }) => {
      if (url === "/api/meeting-types") {
        return bookingTestSupport.jsonResponse([bookingTestSupport.publicType()])
      }
      if (url === "/api/booking-window") {
        return bookingTestSupport.jsonResponse(bookingTestSupport.bookingWindow)
      }
      if (url === "/api/meeting-types/1/availability") {
        return bookingTestSupport.jsonResponse(bookingTestSupport.availability())
      }
      throw new Error(`Unexpected request: ${url}`)
    })
    bookingTestSupport.mountBookingRoutes()

    await bookingTestSupport.selectFirstType(user)
    await user.click(screen.getByRole("button", { name: bookingTestSupport.dayButtonName(11) }))
    await user.click(
      await screen.findByRole("button", { name: bookingTestSupport.slotButtonName("09:30–10:00") }),
    )

    expect(
      await screen.findByRole("heading", { level: 3, name: "Бронирование" }),
    ).toBeInTheDocument()
    expect(screen.getByText("Знакомственный звонок")).toBeInTheDocument()
    expect(screen.getByText("11 июня, четверг")).toBeInTheDocument()
    expect(screen.getByText("09:30–10:00")).toBeInTheDocument()
    expect(screen.getByText("Asia/Novosibirsk")).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "← Выбрать другое время" }))

    expect(
      await screen.findByRole("button", { name: bookingTestSupport.slotButtonName("09:00–09:30") }),
    ).toBeInTheDocument()
  })

  it("books the selected slot and shows the confirmation", async () => {
    const user = userEvent.setup()
    const fetchMock = bookingTestSupport.stubFetch(({ url, method, body }) => {
      if (url === "/api/meeting-types") {
        return bookingTestSupport.jsonResponse([bookingTestSupport.publicType()])
      }
      if (url === "/api/booking-window") {
        return bookingTestSupport.jsonResponse(bookingTestSupport.bookingWindow)
      }
      if (url === "/api/meeting-types/1/availability") {
        return bookingTestSupport.jsonResponse(bookingTestSupport.availability())
      }
      if (url === "/api/bookings" && method === "POST") {
        expect(body).toEqual({
          meetingTypeId: 1,
          start: "2026-06-11T09:30:00+07:00",
          guestName: "Иван Петров",
          guestEmail: "ivan@example.com",
        } satisfies CreateBookingRequest)
        return bookingTestSupport.jsonResponse(bookingTestSupport.confirmation, 201)
      }
      throw new Error(`Unexpected request: ${url}`)
    })
    bookingTestSupport.mountBookingRoutes()

    await bookingTestSupport.selectFirstType(user)
    await user.click(screen.getByRole("button", { name: bookingTestSupport.dayButtonName(11) }))
    await user.click(
      await screen.findByRole("button", { name: bookingTestSupport.slotButtonName("09:30–10:00") }),
    )
    await bookingTestSupport.fillGuestForm(user)
    await user.click(screen.getByRole("button", { name: "Забронировать" }))

    expect(
      await screen.findByRole("heading", { level: 1, name: "Встреча забронирована" }),
    ).toBeInTheDocument()
    expect(screen.getByRole("heading", { level: 2, name: "Детали встречи" })).toBeInTheDocument()
    expect(screen.getByText("Знакомственный звонок")).toBeInTheDocument()
    expect(screen.getByText("11 июня, четверг")).toBeInTheDocument()
    expect(screen.getByText("09:30–10:00")).toBeInTheDocument()
    expect(screen.getByText("Asia/Novosibirsk")).toBeInTheDocument()
    expect(
      fetchMock.mock.calls.filter(([request]) => new URL(request.url).pathname === "/api/bookings"),
    ).toHaveLength(1)
  })

  it("shows required field errors without sending the request", async () => {
    const user = userEvent.setup()
    const fetchMock = bookingTestSupport.stubFetch(({ url }) => {
      if (url === "/api/meeting-types") {
        return bookingTestSupport.jsonResponse([bookingTestSupport.publicType()])
      }
      if (url === "/api/booking-window") {
        return bookingTestSupport.jsonResponse(bookingTestSupport.bookingWindow)
      }
      if (url === "/api/meeting-types/1/availability") {
        return bookingTestSupport.jsonResponse(bookingTestSupport.availability())
      }
      throw new Error(`Unexpected request: ${url}`)
    })
    bookingTestSupport.mountBookingRoutes()

    await bookingTestSupport.selectFirstType(user)
    await user.click(screen.getByRole("button", { name: bookingTestSupport.dayButtonName(11) }))
    await user.click(
      await screen.findByRole("button", { name: bookingTestSupport.slotButtonName("09:30–10:00") }),
    )
    await user.click(await screen.findByRole("button", { name: "Забронировать" }))

    expect(await screen.findByText("Введите имя (1–120 символов).")).toBeInTheDocument()
    expect(screen.getByText("Введите email.")).toBeInTheDocument()

    const requestedUrls = fetchMock.mock.calls.map((call) => new URL(call[0].url).pathname)
    expect(requestedUrls).not.toContain("/api/bookings")
  })

  it("shows server field errors and keeps the entered values", async () => {
    const user = userEvent.setup()
    bookingTestSupport.stubFetch(({ url, method }) => {
      if (url === "/api/meeting-types") {
        return bookingTestSupport.jsonResponse([bookingTestSupport.publicType()])
      }
      if (url === "/api/booking-window") {
        return bookingTestSupport.jsonResponse(bookingTestSupport.bookingWindow)
      }
      if (url === "/api/meeting-types/1/availability") {
        return bookingTestSupport.jsonResponse(bookingTestSupport.availability())
      }
      if (url === "/api/bookings" && method === "POST") {
        return bookingTestSupport.jsonResponse(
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
    bookingTestSupport.mountBookingRoutes()

    await bookingTestSupport.selectFirstType(user)
    await user.click(screen.getByRole("button", { name: bookingTestSupport.dayButtonName(11) }))
    await user.click(
      await screen.findByRole("button", { name: bookingTestSupport.slotButtonName("09:30–10:00") }),
    )
    await user.type(await screen.findByLabelText("Имя"), "Иван Петров")
    await user.type(await screen.findByLabelText("Email"), "не-email")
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
    bookingTestSupport.stubFetch(({ url, method, query }) => {
      if (url === "/api/meeting-types") {
        return bookingTestSupport.jsonResponse([bookingTestSupport.publicType()])
      }
      if (url === "/api/booking-window") {
        return bookingTestSupport.jsonResponse(bookingTestSupport.bookingWindow)
      }
      if (url === "/api/meeting-types/1/availability") {
        availabilityRequests += 1
        availabilityDates.push(query.get("date"))
        if (bookingRequests > 0) {
          return bookingTestSupport.jsonResponse(
            bookingTestSupport.availability({
              slots: bookingTestSupport
                .availability()
                .slots.filter((slot) => slot.start !== "2026-06-11T09:30:00+07:00"),
            }),
          )
        }
        return bookingTestSupport.jsonResponse(bookingTestSupport.availability())
      }
      if (url === "/api/bookings" && method === "POST") {
        bookingRequests += 1
        return bookingTestSupport.jsonResponse(
          { code: "SLOT_UNAVAILABLE", message: "Это время уже занято. Выберите другое." },
          409,
        )
      }
      throw new Error(`Unexpected request: ${url}`)
    })
    bookingTestSupport.mountBookingRoutes()

    await bookingTestSupport.selectFirstType(user)
    await user.click(screen.getByRole("button", { name: bookingTestSupport.dayButtonName(11) }))
    await user.click(
      await screen.findByRole("button", { name: bookingTestSupport.slotButtonName("09:30–10:00") }),
    )
    await bookingTestSupport.fillGuestForm(user)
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
    await waitFor(() => expect(availabilityRequests).toBe(3))
    expect(
      await screen.findByRole("button", { name: bookingTestSupport.slotButtonName("09:00–09:30") }),
    ).toBeInTheDocument()
    await waitFor(() =>
      expect(
        screen.queryByRole("button", { name: bookingTestSupport.slotButtonName("09:30–10:00") }),
      ).toBeNull(),
    )
    expect(availabilityDates).toEqual(["2026-06-11", "2026-06-11", "2026-06-11"])
    expect(bookingRequests).toBe(1)

    await user.click(
      screen.getByRole("button", { name: bookingTestSupport.slotButtonName("10:00–10:30") }),
    )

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
    bookingTestSupport.stubFetch(({ url, method }) => {
      if (url === "/api/meeting-types") {
        return bookingTestSupport.jsonResponse([bookingTestSupport.publicType()])
      }
      if (url === "/api/booking-window") {
        return bookingTestSupport.jsonResponse(bookingTestSupport.bookingWindow)
      }
      if (url === "/api/meeting-types/1/availability") {
        return bookingTestSupport.jsonResponse(bookingTestSupport.availability())
      }
      if (url === "/api/bookings" && method === "POST") {
        bookingRequests += 1
        if (bookingRequests === 1) {
          return bookingTestSupport.jsonResponse(
            {
              code: "BOOKING_TEMPORARILY_UNAVAILABLE",
              message: "Сервер сейчас перегружен. Повторите бронирование через некоторое время.",
            },
            503,
          )
        }
        return bookingTestSupport.jsonResponse(bookingTestSupport.confirmation, 201)
      }
      throw new Error(`Unexpected request: ${url}`)
    })
    bookingTestSupport.mountBookingRoutes()

    await bookingTestSupport.selectFirstType(user)
    await user.click(screen.getByRole("button", { name: bookingTestSupport.dayButtonName(11) }))
    await user.click(
      await screen.findByRole("button", { name: bookingTestSupport.slotButtonName("09:30–10:00") }),
    )
    await bookingTestSupport.fillGuestForm(user)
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
    bookingTestSupport.stubFetch(({ url, method }) => {
      if (url === "/api/meeting-types") {
        return bookingTestSupport.jsonResponse([bookingTestSupport.publicType()])
      }
      if (url === "/api/booking-window") {
        return bookingTestSupport.jsonResponse(bookingTestSupport.bookingWindow)
      }
      if (url === "/api/meeting-types/1/availability") {
        return bookingTestSupport.jsonResponse(bookingTestSupport.availability())
      }
      if (url === "/api/bookings" && method === "POST") {
        return bookingTestSupport.jsonResponse(
          { code: "MEETING_TYPE_NOT_FOUND", message: "Тип встречи не найден или удалён." },
          404,
        )
      }
      throw new Error(`Unexpected request: ${url}`)
    })
    bookingTestSupport.mountBookingRoutes()

    await bookingTestSupport.selectFirstType(user)
    await user.click(screen.getByRole("button", { name: bookingTestSupport.dayButtonName(11) }))
    await user.click(
      await screen.findByRole("button", { name: bookingTestSupport.slotButtonName("09:30–10:00") }),
    )
    await bookingTestSupport.fillGuestForm(user)
    await user.click(screen.getByRole("button", { name: "Забронировать" }))

    expect(
      await screen.findByText("Этот тип встречи больше не доступен. Выберите другой."),
    ).toBeInTheDocument()
    expect(
      await screen.findByRole("heading", { level: 2, name: "Выберите тип встречи" }),
    ).toBeInTheDocument()
  })
})
