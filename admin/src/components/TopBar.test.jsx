import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import TopBar from "./TopBar";

describe("TopBar", () => {
  it("switches views, exports and logs out", async () => {
    const props = { view: "inbox", onView: vi.fn(), onExport: vi.fn(), onLogout: vi.fn() };
    render(<TopBar {...props} />);
    expect(screen.getByRole("button", { name: "Inbox" })).toHaveAttribute("aria-current", "page");
    await userEvent.click(screen.getByRole("button", { name: "Knowledge base" }));
    expect(props.onView).toHaveBeenCalledWith("kb");
    await userEvent.click(screen.getByRole("button", { name: "Canned replies" }));
    expect(props.onView).toHaveBeenCalledWith("canned");
    await userEvent.click(screen.getByRole("button", { name: "Export CSV" }));
    expect(props.onExport).toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Log out" }));
    expect(props.onLogout).toHaveBeenCalled();
  });

  it("hides export outside the inbox", () => {
    render(<TopBar view="kb" onView={vi.fn()} onExport={vi.fn()} onLogout={vi.fn()} />);
    expect(screen.queryByRole("button", { name: "Export CSV" })).not.toBeInTheDocument();
  });
});
