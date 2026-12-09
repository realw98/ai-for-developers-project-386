import { afterEach, beforeAll, describe, it, expect, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"

import { client } from "@/generated/client.gen"
import { AppRouter } from "@/app/router"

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
})
