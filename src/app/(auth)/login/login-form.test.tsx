// @vitest-environment jsdom

import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Administrator, SignInCredentials } from "@/modules/identity";
import type { Result } from "@/modules/shared/result";
import { LoginForm } from "./login-form";

describe("Administrator login form", () => {
  const authenticate = vi.fn<(credentials: SignInCredentials) => Promise<Result<Administrator>>>();

  afterEach(() => cleanup());

  beforeEach(() => {
    authenticate.mockReset();
  });

  it("AC-AUTH-001.03 validates required credentials before submission", async () => {
    const user = userEvent.setup();
    render(<LoginForm authenticate={authenticate} />);

    await user.click(screen.getByRole("button", { name: "Masuk" }));

    expect(await screen.findByText("Alamat surel wajib diisi.")).toBeInTheDocument();
    expect(screen.getByText("Kata sandi wajib diisi.")).toBeInTheDocument();
    expect(authenticate).not.toHaveBeenCalled();
  });

  it("AC-AUTH-001.03 rejects an invalid email before submission", async () => {
    const user = userEvent.setup();
    render(<LoginForm authenticate={authenticate} />);

    await user.type(screen.getByRole("textbox", { name: "Alamat surel" }), "admin");
    await user.type(screen.getByLabelText("Kata sandi"), "valid-password");
    await user.click(screen.getByRole("button", { name: "Masuk" }));

    expect(await screen.findByText("Masukkan alamat surel yang valid.")).toBeInTheDocument();
    expect(authenticate).not.toHaveBeenCalled();
  });

  it("AC-AUTH-001.02 shows a generic credential error from the fixture", async () => {
    const user = userEvent.setup();
    authenticate.mockResolvedValue({
      ok: false,
      error: { code: "UNAUTHENTICATED", message: "Fixture detail must stay private." },
    });
    render(<LoginForm authenticate={authenticate} />);

    await user.type(screen.getByRole("textbox", { name: "Alamat surel" }), "wrong@example.test");
    await user.type(screen.getByLabelText("Kata sandi"), "wrong-password");
    await user.click(screen.getByRole("button", { name: "Masuk" }));

    expect(
      await screen.findByText(
        "Alamat surel atau kata sandi tidak sesuai. Periksa kembali kredensial Anda.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText("Fixture detail must stay private.")).not.toBeInTheDocument();
  });

  it("AC-AUTH-001.01 submits valid credentials and opens the dashboard", async () => {
    const user = userEvent.setup();
    const onAuthenticated = vi.fn<() => void>();

    const administratorResult: Result<Administrator> = {
      ok: true,
      data: {
        id: "7bdb128f-aa35-4c27-91c1-b42fb0a3a83d",
        fullName: "Admin Akademik",
        role: "admin",
      },
    };

    let resolveAuthentication: ((result: Result<Administrator>) => void) | undefined;
    authenticate.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveAuthentication = resolve;
        }),
    );
    render(<LoginForm authenticate={authenticate} onAuthenticated={onAuthenticated} />);

    await user.type(screen.getByRole("textbox", { name: "Alamat surel" }), "admin@example.test");
    await user.type(screen.getByLabelText("Kata sandi"), "valid-password");
    await user.click(screen.getByRole("button", { name: "Masuk" }));

    expect(screen.getByRole("button", { name: "Memeriksa kredensial…" })).toBeDisabled();

    if (!resolveAuthentication) {
      throw new Error("Authentication fixture did not start.");
    }

    resolveAuthentication(administratorResult);
    await waitFor(() => expect(onAuthenticated).toHaveBeenCalledOnce());
    expect(authenticate).toHaveBeenCalledWith({
      email: "admin@example.test",
      password: "valid-password",
    });
    expect(screen.getByRole("link", { name: "Buka Dasbor" })).toHaveAttribute("href", "/dashboard");
  });
});
