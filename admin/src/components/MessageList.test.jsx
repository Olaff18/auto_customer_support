import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import MessageList from "./MessageList";

const base = {
  messages: [],
  selectedId: null,
  onSelect: vi.fn(),
  status: "",
  onStatus: vi.fn(),
  page: 1,
  limit: 25,
  total: 0,
  onPage: vi.fn(),
  loading: false,
  error: "",
  onRetry: vi.fn(),
  onLogout: vi.fn(),
  filters: { q: "", category: "", priority: "", unassigned: "" },
  onFilters: vi.fn(),
  onOpenKb: vi.fn(),
  onExport: vi.fn(),
  onOpenCanned: vi.fn(),
};
const msg = (over) => ({
  id: 1,
  customerEmail: "a@b.co",
  text: "Where is my order?",
  status: "unresolved",
  ...over,
});

describe("MessageList", () => {
  it("shows an empty state and an error banner with retry", async () => {
    const onRetry = vi.fn();
    render(<MessageList {...base} error="Failed to load messages." onRetry={onRetry} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Failed to load messages.");
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(onRetry).toHaveBeenCalled();
    expect(screen.queryByText("No messages.")).not.toBeInTheDocument();
  });

  it("renders messages with badges and selects on click", async () => {
    const onSelect = vi.fn();
    const m = msg({ priority: "urgent", category: "billing", assignedTo: "Dana" });
    render(<MessageList {...base} messages={[m]} total={1} onSelect={onSelect} />);
    const row = within(screen.getByText("a@b.co").closest(".message-item"));
    expect(row.getByText("urgent")).toBeInTheDocument();
    expect(row.getByText("billing")).toBeInTheDocument();
    expect(row.getByText("Dana")).toBeInTheDocument();
    await userEvent.click(screen.getByText("a@b.co"));
    expect(onSelect).toHaveBeenCalledWith(m);
  });

  it("reports filter changes without dropping the others", async () => {
    const onFilters = vi.fn();
    render(<MessageList {...base} onFilters={onFilters} />);
    await userEvent.selectOptions(screen.getByLabelText("Category filter"), "billing");
    expect(onFilters).toHaveBeenLastCalledWith({ ...base.filters, category: "billing" });
    await userEvent.selectOptions(screen.getByLabelText("Assignment filter"), "true");
    expect(onFilters).toHaveBeenLastCalledWith({ ...base.filters, unassigned: "true" });
  });

  it("submits the search term trimmed", async () => {
    const onFilters = vi.fn();
    render(<MessageList {...base} onFilters={onFilters} />);
    await userEvent.type(screen.getByLabelText("Search messages"), "  refund {enter}");
    expect(onFilters).toHaveBeenLastCalledWith({ ...base.filters, q: "refund" });
  });

  it("switches status tabs and pages", async () => {
    const onStatus = vi.fn();
    const onPage = vi.fn();
    render(<MessageList {...base} total={60} onStatus={onStatus} onPage={onPage} />);
    await userEvent.click(screen.getByRole("button", { name: "Resolved" }));
    expect(onStatus).toHaveBeenCalledWith("resolved");
    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(onPage).toHaveBeenCalledWith(2);
    expect(screen.getByRole("button", { name: "Prev" })).toBeDisabled();
  });

  it("wires the toolbar buttons", async () => {
    const props = {
      onLogout: vi.fn(),
      onOpenKb: vi.fn(),
      onExport: vi.fn(),
      onOpenCanned: vi.fn(),
    };
    render(<MessageList {...base} {...props} />);
    await userEvent.click(screen.getByRole("button", { name: "Log out" }));
    await userEvent.click(screen.getByRole("button", { name: "Knowledge base" }));
    await userEvent.click(screen.getByRole("button", { name: "Canned replies" }));
    await userEvent.click(screen.getByRole("button", { name: "Export CSV" }));
    for (const fn of Object.values(props)) expect(fn).toHaveBeenCalledTimes(1);
  });
});
