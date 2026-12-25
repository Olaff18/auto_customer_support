import React from "react";
import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ToastProvider from "./Toasts";
import { useToast } from "../lib/toast-context";
import { useSlow } from "../lib/useSlow";
import { timeAgo } from "../lib/time";

function Trigger() {
  const notify = useToast();
  return <button onClick={() => notify("Saved it")}>go</button>;
}

function SlowProbe({ active }) {
  return <p>{useSlow(active, 5000) ? "slow" : "fast"}</p>;
}

describe("toasts, slow hint and time labels", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("shows a toast and removes it after a few seconds", () => {
    render(
      <ToastProvider>
        <Trigger />
      </ToastProvider>,
    );
    act(() => screen.getByRole("button", { name: "go" }).click());
    expect(screen.getByRole("status")).toHaveTextContent("Saved it");
    act(() => vi.advanceTimersByTime(4100));
    expect(screen.getByRole("status")).not.toHaveTextContent("Saved it");
  });

  it("flags a request as slow only after the delay", () => {
    const { rerender } = render(<SlowProbe active={true} />);
    expect(screen.getByText("fast")).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(5100));
    expect(screen.getByText("slow")).toBeInTheDocument();
    rerender(<SlowProbe active={false} />);
    expect(screen.getByText("fast")).toBeInTheDocument();
  });

  it("formats relative times", () => {
    const now = Date.parse("2026-12-26T12:00:00Z");
    expect(timeAgo("2026-12-26T11:59:40Z", now)).toBe("just now");
    expect(timeAgo("2026-12-26T11:30:00Z", now)).toBe("30m ago");
    expect(timeAgo("2026-12-26T09:00:00Z", now)).toBe("3h ago");
    expect(timeAgo("2026-12-24T12:00:00Z", now)).toBe("2d ago");
    expect(timeAgo("garbage", now)).toBe("");
  });
});
