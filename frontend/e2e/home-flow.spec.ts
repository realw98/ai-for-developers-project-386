import { expect, test } from "@playwright/test"

test("the guest can navigate from the home page to booking", async ({ page }) => {
  await page.goto("/")

  await expect(page.getByRole("heading", { name: "Договориться о встрече — просто" })).toBeVisible()

  await page.getByRole("link", { name: "Записаться" }).click()

  await expect(
    page.getByRole("heading", { level: 1, name: "Договориться о встрече" }),
  ).toBeVisible()
  await expect(page.getByRole("heading", { level: 2, name: "Выберите тип встречи" })).toBeVisible()
})
