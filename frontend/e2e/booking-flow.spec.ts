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

test("the guest books a slot, sees the confirmation and a home toast", async ({
  page,
  request,
}) => {
  const name = `Консультация ${Date.now()}`
  const createResponse = await request.post(`${API_URL}/owner/meeting-types`, {
    data: {
      name,
      description: "Разбор вашего вопроса",
      durationMinutes: 30,
    },
  })
  expect(createResponse.status()).toBe(201)
  const meetingType = await createResponse.json()

  await page.goto("/booking")

  const typeCard = page.locator("li").filter({
    has: page.getByRole("heading", { level: 3, name }),
  })
  await typeCard.getByRole("button", { name: "Выбрать" }).click()

  const bookingWindow = await (await request.get(`${API_URL}/booking-window`)).json()
  const target = bookingWindow.selectableDates.find((value) => {
    const day = Number(value.slice(8, 10))
    return day >= 3 && day <= 24
  })
  expect(target).toBeTruthy()
  await page.getByRole("button", { name: dayButtonName(target) }).click()

  const availabilityResponse = await request.get(
    `${API_URL}/meeting-types/${meetingType.id}/availability?date=${target}`,
  )
  const availability = await availabilityResponse.json()
  expect(availability.slots.length).toBeGreaterThan(0)

  const firstSlot = availability.slots[0]
  const slotLabel = `${firstSlot.start.slice(11, 16)}–${firstSlot.end.slice(11, 16)}`
  await page.getByRole("button", { name: slotLabel }).click()

  await page.getByLabel("Имя").fill("Иван Петров")
  await page.getByLabel("Email").fill("ivan@example.com")
  await page.getByRole("button", { name: "Забронировать" }).click()

  await expect(page.getByRole("heading", { level: 1, name: "Встреча забронирована" })).toBeVisible()
  await expect(page.getByRole("heading", { level: 2, name: "Детали встречи" })).toBeVisible()
  await expect(page.getByText(name, { exact: true })).toBeVisible()
  await expect(page.getByText(slotLabel)).toBeVisible()
  await expect(page.getByText(availability.timeZone, { exact: true })).toBeVisible()

  await page.getByRole("button", { name: "На главную" }).click()

  await expect(
    page.getByRole("heading", { level: 1, name: "Договориться о встрече — просто" }),
  ).toBeVisible()
  await expect(page.getByText("Встреча забронирована")).toBeVisible()
})

test("a conflicting booking keeps the entered data and offers another slot", async ({
  page,
  request,
}) => {
  const name = `Разбор ${Date.now()}`
  const createResponse = await request.post(`${API_URL}/owner/meeting-types`, {
    data: {
      name,
      description: "Короткий разбор",
      durationMinutes: 30,
    },
  })
  expect(createResponse.status()).toBe(201)
  const meetingType = await createResponse.json()

  const bookingWindow = await (await request.get(`${API_URL}/booking-window`)).json()
  const target = bookingWindow.selectableDates.find((value) => {
    const day = Number(value.slice(8, 10))
    return day >= 3 && day <= 24
  })
  expect(target).toBeTruthy()

  const availabilityResponse = await request.get(
    `${API_URL}/meeting-types/${meetingType.id}/availability?date=${target}`,
  )
  const availability = await availabilityResponse.json()
  expect(availability.slots.length).toBeGreaterThan(1)

  const takenSlot = availability.slots[0]
  const takenLabel = `${takenSlot.start.slice(11, 16)}–${takenSlot.end.slice(11, 16)}`

  await page.goto("/booking")

  const typeCard = page.locator("li").filter({
    has: page.getByRole("heading", { level: 3, name }),
  })
  await typeCard.getByRole("button", { name: "Выбрать" }).click()
  await page.getByRole("button", { name: dayButtonName(target) }).click()

  // The guest picks the slot while it is still shown as free…
  await page.getByRole("button", { name: takenLabel }).click()
  await expect(page.getByRole("heading", { level: 3, name: "Бронирование" })).toBeVisible()
  await expect(page.getByLabel("Имя")).toBeVisible()

  // …then someone else books it before the form is submitted.
  const preBooked = await request.post(`${API_URL}/bookings`, {
    data: {
      meetingTypeId: meetingType.id,
      start: takenSlot.start,
      guestName: "Ранний гость",
      guestEmail: "early@example.com",
    },
  })
  expect(preBooked.status()).toBe(201)

  const refreshedAvailability = await (
    await request.get(`${API_URL}/meeting-types/${meetingType.id}/availability?date=${target}`)
  ).json()
  const freeSlot = refreshedAvailability.slots[0]
  const freeLabel = `${freeSlot.start.slice(11, 16)}–${freeSlot.end.slice(11, 16)}`

  await page.getByLabel("Имя").fill("Иван Петров")
  await page.getByLabel("Email").fill("ivan@example.com")
  await page.getByRole("button", { name: "Забронировать" }).click()

  await expect(page.getByText("Это время уже заняли. Выберите другое время.")).toBeVisible()
  await expect(page.getByRole("button", { name: takenLabel })).toBeHidden()
  await expect(page.getByRole("button", { name: freeLabel })).toBeVisible()

  await page.getByRole("button", { name: freeLabel }).click()

  // The form reappears with the guest data still filled in.
  await expect(page.getByLabel("Имя")).toHaveValue("Иван Петров")
  await expect(page.getByLabel("Email")).toHaveValue("ivan@example.com")
  await page.getByRole("button", { name: "Забронировать" }).click()

  await expect(page.getByRole("heading", { level: 1, name: "Встреча забронирована" })).toBeVisible()
  await expect(page.getByText(freeLabel)).toBeVisible()
})
