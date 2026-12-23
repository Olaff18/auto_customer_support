import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("../api/client", () => ({
  default: { post: vi.fn() },
  setToken: vi.fn((t) => sessionStorage.setItem("token", t)),
}));
const { default: client } = await import("../api/client");
const { default: Login } = await import("./Login");

describe("Login", () => {
  it("stores the token and calls onLogin on success", async () => {
    client.post.mockResolvedValue({ data: { token: "tok" } });
    const onLogin = vi.fn();
    render(<Login onLogin={onLogin} />);
    await userEvent.type(screen.getByPlaceholderText("Password"), "secret");
    await userEvent.click(screen.getByRole("button"));
    expect(client.post).toHaveBeenCalledWith("/auth/login", {
      username: "admin",
      password: "secret",
    });
    expect(sessionStorage.getItem("token")).toBe("tok");
    expect(onLogin).toHaveBeenCalled();
  });

  it.each([
    [401, "Invalid credentials"],
    [429, "Too many attempts, try again later"],
  ])("shows a message for HTTP %i", async (status, text) => {
    client.post.mockRejectedValue({ response: { status } });
    const onLogin = vi.fn();
    render(<Login onLogin={onLogin} />);
    await userEvent.type(screen.getByPlaceholderText("Password"), "x");
    await userEvent.click(screen.getByRole("button"));
    expect(await screen.findByRole("alert")).toHaveTextContent(text);
    expect(onLogin).not.toHaveBeenCalled();
  });

  it("explains when the server cannot be reached", async () => {
    client.post.mockRejectedValue(new Error("Network Error"));
    render(<Login onLogin={vi.fn()} />);
    await userEvent.type(screen.getByPlaceholderText("Password"), "x");
    await userEvent.click(screen.getByRole("button"));
    expect(await screen.findByRole("alert")).toHaveTextContent("Cannot reach the server");
  });
});
