import { expect, test } from "@playwright/test"

const API_URL = "http://127.0.0.1:5000/api"

const MONTHS_GENITIVE = [
  "января",
  "февраля",
  "марта",
  "апреля",
  "мая",
  "июня",
  "июля",
  "августа",
  "сентября",
  "октября",
  "ноября",
  "декабря",
]

function dayButtonName(target: string): RegExp {
  const [year, month, day] = target.split("-")
  return new RegExp(`(^|\\D)${Number(day)} ${MONTHS_GENITIVE[Number(month) - 1]} ${year}`)
}

test("the guest selects an active meeting type, date and slot", async ({ page, request }) => {
  const name = `Знакомство ${Date.now()}`
  const createResponse = await request.post(`${API_URL}/owner/meeting-types`, {
    data: {
      name,
      description: "Первая встреча для знакомства",
      durationMinutes: 30,
    },
  })
  expect(createResponse.status()).toBe(201)
  const meetingType = await createResponse.json()

  await page.goto("/booking")

  await expect(
    page.getByRole("heading", { level: 1, name: "Договориться о встрече" }),
  ).toBeVisible()
  const typeCard = page.locator("li").filter({
    has: page.getByRole("heading", { level: 3, name }),
  })
  await expect(typeCard.getByText("30 минут")).toBeVisible()
  await expect(typeCard.getByText("Первая встреча для знакомства")).toBeVisible()

  await typeCard.getByRole("button", { name: "Выбрать" }).click()

  const windowResponse = await request.get(`${API_URL}/booking-window`)
  expect(windowResponse.status()).toBe(200)
  const bookingWindow = await windowResponse.json()

  await expect(page.getByText(/^Запись открыта с /)).toBeVisible()

  // A mid-month weekday whose calendar button is unique in the month view.
  const target = bookingWindow.selectableDates.find((value) => {
    const day = Number(value.slice(8, 10))
    return day >= 3 && day <= 24
  })
  expect(target).toBeTruthy()

  await page.getByRole("button", { name: dayButtonName(target) }).click()

  const availabilityResponse = await request.get(
    `${API_URL}/meeting-types/${meetingType.id}/availability?date=${target}`,
  )
  expect(availabilityResponse.status()).toBe(200)
  const availability = await availabilityResponse.json()
  expect(availability.slots.length).toBeGreaterThan(0)

  await expect(
    page.getByText(`Время указано в часовом поясе ${availability.timeZone}`),
  ).toBeVisible()

  const firstSlot = availability.slots[0]
  const slotLabel = `${firstSlot.start.slice(11, 16)}–${firstSlot.end.slice(11, 16)}`

  await page.getByRole("button", { name: slotLabel }).click()

  await expect(page.getByRole("heading", { level: 3, name: "Бронирование" })).toBeVisible()
  await expect(page.getByText(name, { exact: true })).toBeVisible()
  await expect(page.getByText(slotLabel)).toBeVisible()
  await expect(page.getByText(availability.timeZone, { exact: true })).toBeVisible()

  await page.getByRole("button", { name: "← Выбрать другое время" }).click()

  await expect(page.getByRole("button", { name: slotLabel })).toBeVisible()
})
