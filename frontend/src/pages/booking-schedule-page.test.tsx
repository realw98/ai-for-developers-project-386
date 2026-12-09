import { afterEach, beforeAll, describe, expect, it, vi } from "vitest"
import { screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"

import type { MeetingTypeAvailability } from "@/generated/types.gen"
import * as bookingTestSupport from "@/pages/booking-test-support"

describe("booking schedule page", () => {
  beforeAll(() => bookingTestSupport.configureBookingApiClient())

  afterEach(() => vi.unstubAllGlobals())

  it("disables weekends and dates outside the window", async () => {
    const user = userEvent.setup()
    bookingTestSupport.stubFetch(({ url }) => {
      if (url === "/api/meeting-types") {
        return bookingTestSupport.jsonResponse([bookingTestSupport.publicType()])
      }
      if (url === "/api/booking-window") {
        return bookingTestSupport.jsonResponse(bookingTestSupport.bookingWindow)
      }
      throw new Error(`Unexpected request: ${url}`)
    })
    bookingTestSupport.mountBookingRoutes()

    await bookingTestSupport.selectFirstType(user)

    expect(screen.getByRole("button", { name: bookingTestSupport.dayButtonName(4) })).toBeEnabled()
    expect(screen.getByRole("button", { name: bookingTestSupport.dayButtonName(6) })).toBeDisabled()
    expect(screen.getByRole("button", { name: bookingTestSupport.dayButtonName(7) })).toBeDisabled()
    expect(
      screen.getByRole("button", { name: bookingTestSupport.dayButtonName(15) }),
    ).toBeDisabled()
  })

  it("uses the API selectable dates to enable calendar days", async () => {
    const user = userEvent.setup()
    bookingTestSupport.stubFetch(({ url }) => {
      if (url === "/api/meeting-types") {
        return bookingTestSupport.jsonResponse([bookingTestSupport.publicType()])
      }
      if (url === "/api/booking-window") {
        return bookingTestSupport.jsonResponse({
          ...bookingTestSupport.bookingWindow,
          selectableDates: ["2026-06-02", "2026-06-04"],
        })
      }
      throw new Error(`Unexpected request: ${url}`)
    })
    bookingTestSupport.mountBookingRoutes()

    await bookingTestSupport.selectFirstType(user)

    expect(screen.getByRole("button", { name: bookingTestSupport.dayButtonName(2) })).toBeEnabled()
    expect(screen.getByRole("button", { name: bookingTestSupport.dayButtonName(3) })).toBeDisabled()
    expect(screen.getByRole("button", { name: bookingTestSupport.dayButtonName(4) })).toBeEnabled()
    expect(screen.getByRole("button", { name: bookingTestSupport.dayButtonName(5) })).toBeDisabled()
  })

  it("loads slots for the selected date and shows them in the owner timezone", async () => {
    const user = userEvent.setup()
    const fetchMock = bookingTestSupport.stubFetch(({ url, query }) => {
      if (url === "/api/meeting-types") {
        return bookingTestSupport.jsonResponse([bookingTestSupport.publicType()])
      }
      if (url === "/api/booking-window") {
        return bookingTestSupport.jsonResponse(bookingTestSupport.bookingWindow)
      }
      if (url === "/api/meeting-types/1/availability") {
        expect(query.get("date")).toBe("2026-06-11")
        return bookingTestSupport.jsonResponse(bookingTestSupport.availability())
      }
      throw new Error(`Unexpected request: ${url}`)
    })
    bookingTestSupport.mountBookingRoutes()

    await bookingTestSupport.selectFirstType(user)
    await user.click(screen.getByRole("button", { name: bookingTestSupport.dayButtonName(11) }))

    expect(
      await screen.findByRole("button", { name: bookingTestSupport.slotButtonName("09:00–09:30") }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole("button", { name: bookingTestSupport.slotButtonName("09:30–10:00") }),
    ).toBeInTheDocument()
    expect(screen.getByText("Время указано в часовом поясе Asia/Novosibirsk")).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith(
      expect.objectContaining({
        url: "http://localhost/api/meeting-types/1/availability?date=2026-06-11",
      }),
    )
  })

  it("shows the agreed empty state when the day has no slots", async () => {
    const user = userEvent.setup()
    bookingTestSupport.stubFetch(({ url }) => {
      if (url === "/api/meeting-types") {
        return bookingTestSupport.jsonResponse([bookingTestSupport.publicType()])
      }
      if (url === "/api/booking-window") {
        return bookingTestSupport.jsonResponse(bookingTestSupport.bookingWindow)
      }
      if (url === "/api/meeting-types/1/availability") {
        return bookingTestSupport.jsonResponse(bookingTestSupport.availability({ slots: [] }))
      }
      throw new Error(`Unexpected request: ${url}`)
    })
    bookingTestSupport.mountBookingRoutes()

    await bookingTestSupport.selectFirstType(user)
    await user.click(screen.getByRole("button", { name: bookingTestSupport.dayButtonName(11) }))

    expect(await screen.findByText("На этот день свободного времени нет")).toBeInTheDocument()
  })

  it("shows a slot load error and retries on demand", async () => {
    const user = userEvent.setup()
    let failures = 1
    bookingTestSupport.stubFetch(({ url }) => {
      if (url === "/api/meeting-types") {
        return bookingTestSupport.jsonResponse([bookingTestSupport.publicType()])
      }
      if (url === "/api/booking-window") {
        return bookingTestSupport.jsonResponse(bookingTestSupport.bookingWindow)
      }
      if (url === "/api/meeting-types/1/availability") {
        if (failures > 0) {
          failures -= 1
          return new Response("boom", { status: 500 })
        }
        return bookingTestSupport.jsonResponse(bookingTestSupport.availability())
      }
      throw new Error(`Unexpected request: ${url}`)
    })
    bookingTestSupport.mountBookingRoutes()

    await bookingTestSupport.selectFirstType(user)
    await user.click(screen.getByRole("button", { name: bookingTestSupport.dayButtonName(11) }))

    expect(await screen.findByText("Не удалось загрузить свободное время")).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Повторить" }))

    expect(
      await screen.findByRole("button", { name: bookingTestSupport.slotButtonName("09:00–09:30") }),
    ).toBeInTheDocument()
  })

  it("ignores stale availability responses", async () => {
    const user = userEvent.setup()
    const slowResponse: { resolve?: (body: MeetingTypeAvailability) => void } = {}
    bookingTestSupport.stubFetch(({ url, query }) => {
      if (url === "/api/meeting-types") {
        return bookingTestSupport.jsonResponse([bookingTestSupport.publicType()])
      }
      if (url === "/api/booking-window") {
        return bookingTestSupport.jsonResponse(bookingTestSupport.bookingWindow)
      }
      if (url === "/api/meeting-types/1/availability") {
        const date = query.get("date")
        if (date === "2026-06-10") {
          return new Promise<Response>((resolve) => {
            slowResponse.resolve = (body) => resolve(bookingTestSupport.jsonResponse(body))
          })
        }
        return bookingTestSupport.jsonResponse(
          bookingTestSupport.availability({
            date: date ?? "2026-06-11",
            slots: [{ start: "2026-06-11T14:00:00+07:00", end: "2026-06-11T14:30:00+07:00" }],
          }),
        )
      }
      throw new Error(`Unexpected request: ${url}`)
    })
    bookingTestSupport.mountBookingRoutes()

    await bookingTestSupport.selectFirstType(user)
    await user.click(screen.getByRole("button", { name: bookingTestSupport.dayButtonName(10) }))
    await user.click(screen.getByRole("button", { name: bookingTestSupport.dayButtonName(11) }))

    expect(
      await screen.findByRole("button", { name: bookingTestSupport.slotButtonName("14:00–14:30") }),
    ).toBeInTheDocument()

    slowResponse.resolve?.(
      bookingTestSupport.availability({
        date: "2026-06-10",
        slots: [{ start: "2026-06-10T09:00:00+07:00", end: "2026-06-10T09:30:00+07:00" }],
      }),
    )

    await waitFor(() => {
      expect(
        screen.queryByRole("button", { name: bookingTestSupport.slotButtonName("09:00–09:30") }),
      ).not.toBeInTheDocument()
    })
    expect(
      screen.getByRole("button", { name: bookingTestSupport.slotButtonName("14:00–14:30") }),
    ).toBeInTheDocument()
  })

  it("returns to the catalog with a notice when the type is gone", async () => {
    const user = userEvent.setup()
    bookingTestSupport.stubFetch(({ url }) => {
      if (url === "/api/meeting-types") {
        return bookingTestSupport.jsonResponse([bookingTestSupport.publicType()])
      }
      if (url === "/api/booking-window") {
        return bookingTestSupport.jsonResponse(bookingTestSupport.bookingWindow)
      }
      if (url === "/api/meeting-types/1/availability") {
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

    expect(
      await screen.findByText("Этот тип встречи больше не доступен. Выберите другой."),
    ).toBeInTheDocument()
    expect(
      await screen.findByRole("heading", { level: 2, name: "Выберите тип встречи" }),
    ).toBeInTheDocument()
  })

  it("refreshes the window and asks to pick a date again on a stale window error", async () => {
    const user = userEvent.setup()
    let windowRequests = 0
    bookingTestSupport.stubFetch(({ url }) => {
      if (url === "/api/meeting-types") {
        return bookingTestSupport.jsonResponse([bookingTestSupport.publicType()])
      }
      if (url === "/api/booking-window") {
        windowRequests += 1
        return bookingTestSupport.jsonResponse(bookingTestSupport.bookingWindow)
      }
      if (url === "/api/meeting-types/1/availability") {
        return bookingTestSupport.jsonResponse(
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
    bookingTestSupport.mountBookingRoutes()

    await bookingTestSupport.selectFirstType(user)
    await user.click(screen.getByRole("button", { name: bookingTestSupport.dayButtonName(11) }))

    expect(
      await screen.findByText("Окно записи изменилось. Выберите дату заново."),
    ).toBeInTheDocument()
    expect(
      await screen.findByText("Выберите дату в календаре, чтобы увидеть доступные слоты."),
    ).toBeInTheDocument()
    expect(windowRequests).toBe(2)
  })
})
