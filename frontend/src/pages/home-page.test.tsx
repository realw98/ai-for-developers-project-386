import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import { HomePage } from "./home-page";

describe("HomePage", () => {
  it("renders without crashing", () => {
    const { container } = render(<HomePage />);
    expect(container).toBeInTheDocument();
  });
});