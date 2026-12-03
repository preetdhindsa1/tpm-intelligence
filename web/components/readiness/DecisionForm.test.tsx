import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DecisionForm } from "./DecisionForm";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));
vi.mock("@/components/Me", () => ({
  useMe: () => ({ login: "approver", signed_in: true, approver: true, mode: "test" }),
  ApproverNote: () => null,
}));

afterEach(cleanup);

describe("DecisionForm accessibility", () => {
  it("groups radio buttons in a fieldset with a legend and announces errors with role=alert", () => {
    render(<DecisionForm release="v1.38" />);
    const group = screen.getByRole("group", { name: "Decision" });
    expect(group.tagName).toBe("FIELDSET");
    expect(screen.getAllByRole("radio")).toHaveLength(3);

    fireEvent.click(screen.getByRole("button", { name: "Save decision" }));
    expect(screen.getByRole("alert").textContent).toBeTruthy();
  });
});
