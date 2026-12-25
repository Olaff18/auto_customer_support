import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("../api/client", () => ({ default: { post: vi.fn() } }));
const { default: client } = await import("../api/client");
const { default: ChatPage } = await import("./ChatPage");

beforeEach(() => {
  client.post.mockReset();
});

const ask = async (text) => {
  await userEvent.type(screen.getByLabelText("Your message"), text);
  await userEvent.click(screen.getByRole("button", { name: "Send" }));
};

describe("ChatPage", () => {
  it("sends the conversation (without the greeting) and shows the answer", async () => {
    client.post.mockResolvedValue({ data: { reply: "Refunds take 14 days.", handoff: false } });
    render(<ChatPage />);
    await ask("How long do refunds take?");
    expect(await screen.findByText("Refunds take 14 days.")).toBeInTheDocument();
    expect(client.post).toHaveBeenCalledWith("/chat", {
      messages: [{ role: "user", content: "How long do refunds take?" }],
    });
    expect(screen.queryByLabelText("Your email")).not.toBeInTheDocument();
  });

  it("offers a handoff when the assistant asks for one and files the transcript", async () => {
    client.post.mockResolvedValueOnce({
      data: { reply: "A human will follow up.", handoff: true },
    });
    render(<ChatPage />);
    await ask("Where is order 4821?");
    await userEvent.type(await screen.findByLabelText("Your email"), "a@b.co");
    client.post.mockResolvedValueOnce({ data: { id: 1 } });
    await userEvent.click(screen.getByRole("button", { name: "Send to support team" }));
    expect(await screen.findByText(/Our team will reply to a@b.co/)).toBeInTheDocument();
    const [url, body] = client.post.mock.calls.at(-1);
    expect(url).toBe("/messages");
    expect(body.customerEmail).toBe("a@b.co");
    expect(body.text).toContain("Customer: Where is order 4821?");
    expect(body.text).toContain("Assistant: A human will follow up.");
  });

  it("lets the customer ask for a human after a question", async () => {
    client.post.mockResolvedValue({ data: { reply: "Sure.", handoff: false } });
    render(<ChatPage />);
    expect(screen.queryByRole("button", { name: /human/ })).not.toBeInTheDocument();
    await ask("hi");
    await userEvent.click(await screen.findByRole("button", { name: /Talk to a human/ }));
    expect(screen.getByLabelText("Your email")).toBeInTheDocument();
  });

  it.each([
    [429, /too fast/],
    [502, /unavailable/],
    [undefined, /Could not reach/],
  ])("shows a friendly error for status %s", async (status, pattern) => {
    client.post.mockImplementation(async () => {
      throw Object.assign(new Error("request failed"), {
        response: status ? { status } : undefined,
      });
    });
    render(<ChatPage />);
    await ask("hello");
    expect(await screen.findByRole("alert")).toHaveTextContent(pattern);
  });
});
