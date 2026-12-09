import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MemoryRouter } from "react-router"
import { vi } from "vitest"

import { client } from "@/generated/client.gen"
import type {
  BookingConfirmation,
  BookingWindow,
  MeetingTypeAvailability,
  PublicMeetingType,
} from "@/generated/types.gen"
import { Toaster } from "@/components/ui/toast"
import { AppRoutes } from "@/app/router"
import { BookingTestCurrentLocation } from "@/pages/booking-test-current-location"

export const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  })

export const publicType = (overrides: Partial<PublicMeetingType> = {}): PublicMeetingType => ({
  id: 1,
  name: "Знакомственный звонок",
  description: "Первая встреча для знакомства",
  durationMinutes: 30,
  ...overrides,
})

export const bookingWindow: BookingWindow = {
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

export const availability = (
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

export const confirmation: BookingConfirmation = {
  id: 7,
  meetingTypeName: "Знакомственный звонок",
  start: "2026-06-11T09:30:00+07:00",
  end: "2026-06-11T10:00:00+07:00",
  timeZone: "Asia/Novosibirsk",
}

export type RequestHandler = (options: {
  url: string
  method: string
  query: URLSearchParams
  body?: unknown
}) => Response | Promise<Response>

export function configureBookingApiClient() {
  client.setConfig({ baseUrl: "http://localhost/api" })
}

export function stubFetch(handler: RequestHandler) {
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

export function mountBookingRoutes(initialEntry = "/booking") {
  return render(
    <Toaster>
      <MemoryRouter initialEntries={[initialEntry]}>
        <BookingTestCurrentLocation />
        <AppRoutes />
      </MemoryRouter>
    </Toaster>,
  )
}

export async function selectFirstType(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole("button", { name: "Выбрать" }))
  await screen.findByText("Запись открыта с 1 июня по 14 июня — выберите будний день.")
}

export async function fillGuestForm(user: ReturnType<typeof userEvent.setup>) {
  await user.type(await screen.findByLabelText("Имя"), "Иван Петров")
  await user.type(await screen.findByLabelText("Email"), "ivan@example.com")
}

export const dayButtonName = (day: number) => new RegExp(`(^|\\D)${day} июня 2026`)
export const slotButtonName = (label: string) => new RegExp(label)
