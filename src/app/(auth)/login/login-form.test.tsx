// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SignInActionState } from "@/app/actions/identity-handler";
import type { Administrator } from "@/modules/identity";
import { failure, success } from "@/modules/shared";
import { LoginForm } from "./login-form";

describe("Administrator login form", () => {
  const action =
    vi.fn<(previousState: SignInActionState, formData: FormData) => Promise<SignInActionState>>();

  afterEach(() => cleanup());

  beforeEach(() => {
    action.mockReset();
  });

  it("AC-AUTH-001.03 validates required credentials before submission", async () => {
    const user = userEvent.setup();
    render(<LoginForm action={action} />);

    await user.click(screen.getByRole("button", { name: "Masuk" }));

    expect(await screen.findByText("Alamat surel wajib diisi.")).toBeInTheDocument();
    expect(screen.getByText("Kata sandi wajib diisi.")).toBeInTheDocument();
    expect(action).not.toHaveBeenCalled();
  });

  it("AC-AUTH-001.03 rejects an invalid email before submission", async () => {
    const user = userEvent.setup();
    render(<LoginForm action={action} />);

    await user.type(screen.getByRole("textbox", { name: "Alamat surel" }), "admin");
    await user.type(screen.getByLabelText("Kata sandi"), "valid-password");
    await user.click(screen.getByRole("button", { name: "Masuk" }));

    expect(await screen.findByText("Masukkan alamat surel yang valid.")).toBeInTheDocument();
    expect(action).not.toHaveBeenCalled();
  });

  it("AC-AUTH-001.02 shows a generic credential error from the fixture", async () => {
    const user = userEvent.setup();
    action.mockResolvedValue(failure("UNAUTHENTICATED", "Fixture detail must stay private."));
    render(<LoginForm action={action} />);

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

    const administratorResult: SignInActionState = success<Administrator>({
      id: "7bdb128f-aa35-4c27-91c1-b42fb0a3a83d",
      fullName: "Admin Akademik",
      role: "admin",
    });

    let resolveAction: ((result: SignInActionState) => void) | undefined;
    action.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveAction = resolve;
        }),
    );
    render(<LoginForm action={action} />);

    await user.type(screen.getByRole("textbox", { name: "Alamat surel" }), "admin@example.test");
    await user.type(screen.getByLabelText("Kata sandi"), "valid-password");
    await user.click(screen.getByRole("button", { name: "Masuk" }));

    expect(screen.getByRole("button", { name: "Memeriksa kredensial…" })).toBeDisabled();

    if (!resolveAction) {
      throw new Error("Sign-in action fixture did not start.");
    }

    resolveAction(administratorResult);
    expect(await screen.findByRole("link", { name: "Buka Dasbor" })).toHaveAttribute(
      "href",
      "/dashboard",
    );
    expect(action).toHaveBeenCalledWith(null, expect.any(FormData));
    expect(action.mock.calls[0]?.[1].get("email")).toBe("admin@example.test");
    expect(action.mock.calls[0]?.[1].get("password")).toBe("valid-password");
  });
});
