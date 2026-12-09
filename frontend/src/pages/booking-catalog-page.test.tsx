import { afterEach, beforeAll, describe, expect, it, vi } from "vitest"
import { screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"

import * as bookingTestSupport from "@/pages/booking-test-support"

describe("booking catalog page", () => {
  beforeAll(() => bookingTestSupport.configureBookingApiClient())

  afterEach(() => vi.unstubAllGlobals())

  it("shows the catalog with description and duration and enters the calendar step", async () => {
    const user = userEvent.setup()
    const fetchMock = bookingTestSupport.stubFetch(({ url }) => {
      if (url === "/api/meeting-types") {
        return bookingTestSupport.jsonResponse([
          bookingTestSupport.publicType({ id: 2, name: "Разбор кода", durationMinutes: 45 }),
        ])
      }
      if (url === "/api/booking-window") {
        return bookingTestSupport.jsonResponse(bookingTestSupport.bookingWindow)
      }
      throw new Error(`Unexpected request: ${url}`)
    })
    bookingTestSupport.mountBookingRoutes()

    expect(
      await screen.findByRole("heading", { level: 3, name: "Разбор кода" }),
    ).toBeInTheDocument()
    expect(screen.getByText("Первая встреча для знакомства")).toBeInTheDocument()
    expect(screen.getByText("45 минут")).toBeInTheDocument()

    await bookingTestSupport.selectFirstType(user)

    expect(fetchMock).toHaveBeenCalledWith(
      expect.objectContaining({ url: "http://localhost/api/booking-window" }),
    )
  })

  it("shows a catalog load error and retries on demand", async () => {
    const user = userEvent.setup()
    let failures = 1
    bookingTestSupport.stubFetch(({ url }) => {
      if (url !== "/api/meeting-types") {
        throw new Error(`Unexpected request: ${url}`)
      }
      if (failures > 0) {
        failures -= 1
        return new Response("boom", { status: 500 })
      }
      return bookingTestSupport.jsonResponse([bookingTestSupport.publicType()])
    })
    bookingTestSupport.mountBookingRoutes()

    expect(await screen.findByText("Не удалось загрузить типы встреч")).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Повторить" }))

    expect(
      await screen.findByRole("heading", { level: 3, name: "Знакомственный звонок" }),
    ).toBeInTheDocument()
  })

  it("shows the empty catalog state", async () => {
    bookingTestSupport.stubFetch(({ url }) => {
      if (url === "/api/meeting-types") {
        return bookingTestSupport.jsonResponse([])
      }
      throw new Error(`Unexpected request: ${url}`)
    })
    bookingTestSupport.mountBookingRoutes()

    expect(await screen.findByText("Нет доступных типов встреч")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Вернуться на главную" })).toBeInTheDocument()
  })
})
