import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AppRouter } from "@/app/router";

describe("booking landing page", () => {
  it("explains the service and navigates to the unavailable booking page", async () => {
    const user = userEvent.setup();
    render(<AppRouter />);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Договориться о встрече — просто",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Сервис помогает выбрать подходящий формат встречи и удобное время в календаре.",
      ),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("link", { name: "Записаться" }));

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Запись пока недоступна",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Сейчас нельзя выбрать тип встречи или свободное время."),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("link", { name: "Вернуться на главную" }),
    );

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Договориться о встрече — просто",
      }),
    ).toBeInTheDocument();
  });
});
