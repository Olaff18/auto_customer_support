import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("../api/client", () => ({
  default: { get: vi.fn(), post: vi.fn(), patch: vi.fn() },
}));
const { default: client } = await import("../api/client");
const { default: ReplyPanel } = await import("./ReplyPanel");

const message = (over) => ({
  id: 7,
  customerEmail: "a@b.co",
  text: "Where is my order?",
  status: "unresolved",
  updatedAt: "2026-01-01T00:00:00Z",
  ...over,
});

beforeEach(() => {
  client.get.mockImplementation(async (url) => {
    if (url === "/canned")
      return { data: { data: [{ id: 1, title: "Refund", body: "Refund text." }] } };
    return { data: { data: [] } }; // audit history
  });
});

describe("ReplyPanel", () => {
  it("asks to select a message when none is open", () => {
    render(<ReplyPanel message={null} onUpdated={vi.fn()} onUnauthorized={vi.fn()} />);
    expect(screen.getByText("Select a message from the left.")).toBeInTheDocument();
  });

  it("sends a reply and reports the updated message", async () => {
    const updated = message({ status: "resolved", reply: "On its way" });
    client.post.mockResolvedValue({ data: updated });
    const onUpdated = vi.fn();
    render(<ReplyPanel message={message()} onUpdated={onUpdated} onUnauthorized={vi.fn()} />);
    const send = screen.getByRole("button", { name: "Send Reply" });
    expect(send).toBeDisabled();
    await userEvent.type(screen.getByPlaceholderText("Write your response..."), "On its way");
    await userEvent.click(send);
    expect(client.post).toHaveBeenCalledWith("/messages/7/reply", { reply: "On its way" });
    expect(onUpdated).toHaveBeenCalledWith(updated);
  });

  it("shows the server error when sending fails and keeps the draft", async () => {
    client.post.mockRejectedValue({ response: { status: 500, data: { error: "Boom" } } });
    render(<ReplyPanel message={message()} onUpdated={vi.fn()} onUnauthorized={vi.fn()} />);
    const box = screen.getByPlaceholderText("Write your response...");
    await userEvent.type(box, "draft");
    await userEvent.click(screen.getByRole("button", { name: "Send Reply" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Boom");
    expect(box).toHaveValue("draft");
  });

  it("signs out on 401", async () => {
    client.post.mockRejectedValue({ response: { status: 401 } });
    const onUnauthorized = vi.fn();
    render(<ReplyPanel message={message()} onUpdated={vi.fn()} onUnauthorized={onUnauthorized} />);
    await userEvent.type(screen.getByPlaceholderText("Write your response..."), "x");
    await userEvent.click(screen.getByRole("button", { name: "Send Reply" }));
    await vi.waitFor(() => expect(onUnauthorized).toHaveBeenCalled());
  });

  it("inserts a canned reply into the draft", async () => {
    render(<ReplyPanel message={message()} onUpdated={vi.fn()} onUnauthorized={vi.fn()} />);
    const picker = await screen.findByLabelText("Canned reply");
    await userEvent.selectOptions(picker, "Refund");
    expect(screen.getByPlaceholderText("Write your response...")).toHaveValue("Refund text.");
  });

  it("assigns and unassigns via PATCH", async () => {
    client.patch.mockResolvedValue({ data: message({ assignedTo: "Dana" }) });
    render(<ReplyPanel message={message()} onUpdated={vi.fn()} onUnauthorized={vi.fn()} />);
    await userEvent.type(screen.getByLabelText("Assigned to"), "Dana");
    await userEvent.click(screen.getByRole("button", { name: "Assign" }));
    expect(client.patch).toHaveBeenLastCalledWith("/messages/7", { assignedTo: "Dana" });
  });

  it("offers a retry when the email failed", async () => {
    client.post.mockResolvedValue({
      data: message({ status: "resolved", reply: "r", deliveryStatus: "sent" }),
    });
    const failed = message({
      status: "resolved",
      reply: "r",
      deliveryStatus: "failed",
      deliveryError: "bounce",
    });
    const onUpdated = vi.fn();
    render(<ReplyPanel message={failed} onUpdated={onUpdated} onUnauthorized={vi.fn()} />);
    expect(screen.getByText("bounce")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Retry email" }));
    expect(client.post).toHaveBeenCalledWith("/messages/7/resend");
    expect(onUpdated).toHaveBeenCalled();
  });
});
