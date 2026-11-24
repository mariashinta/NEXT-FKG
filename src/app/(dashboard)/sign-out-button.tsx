"use client";

import { useActionState } from "react";
import type { SignOutActionState } from "@/app/actions/identity-handler";

type SignOutAction = (
  previousState: SignOutActionState,
  formData: FormData,
) => Promise<SignOutActionState>;

type SignOutButtonProps = {
  action: SignOutAction;
};

function getSignOutError(state: SignOutActionState): string | null {
  if (!state || state.ok) {
    return null;
  }

  return "Tidak dapat mengakhiri sesi. Coba lagi.";
}

export function SignOutButton({ action }: SignOutButtonProps): React.JSX.Element {
  const [state, formAction, isPending] = useActionState(action, null);
  const error = getSignOutError(state);

  return (
    <form action={formAction} className="flex items-center gap-2">
      {error ? (
        <p aria-live="polite" className="text-sm font-medium text-rose-700" role="alert">
          {error}
        </p>
      ) : null}
      <button
        aria-busy={isPending}
        className="min-h-10 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800 disabled:cursor-wait disabled:opacity-70"
        disabled={isPending}
        type="submit"
      >
        {isPending ? "Mengakhiri sesi…" : "Keluar"}
      </button>
    </form>
  );
}
