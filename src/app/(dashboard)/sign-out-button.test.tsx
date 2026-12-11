// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SignOutActionState } from "@/app/actions/identity-handler";
import { failure } from "@/modules/shared";
import { SignOutButton } from "./sign-out-button";

describe("Administrator sign-out control", () => {
  afterEach(() => cleanup());

  it("AC-AUTH-001.04 shows a failure without claiming the session ended", async () => {
    const action =
      vi.fn<
        (previousState: SignOutActionState, formData: FormData) => Promise<SignOutActionState>
      >();

    action.mockResolvedValue(failure("DEPENDENCY_UNAVAILABLE", "Fixture detail stays private."));
    const user = userEvent.setup();
    render(<SignOutButton action={action} />);

    await user.click(screen.getByRole("button", { name: "Keluar" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Tidak dapat mengakhiri sesi. Coba lagi.",
    );
    expect(screen.queryByText("Fixture detail stays private.")).not.toBeInTheDocument();
    expect(action).toHaveBeenCalledWith(null, expect.any(FormData));
  });

  it("AC-AUTH-001.04 keeps the profile sign-out control named Keluar", async () => {
    const action =
      vi.fn<
        (previousState: SignOutActionState, formData: FormData) => Promise<SignOutActionState>
      >();

    action.mockResolvedValue({ ok: true, data: null });
    const user = userEvent.setup();
    render(<SignOutButton action={action} appearance="sidebar" />);

    await user.click(screen.getByRole("button", { name: "Keluar" }));

    expect(action).toHaveBeenCalledWith(null, expect.any(FormData));
  });
});
