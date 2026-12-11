"use client";

import { LogOut } from "lucide-react";
import { useActionState } from "react";
import type { SignOutActionState } from "@/app/actions/identity-handler";

export type SignOutAction = (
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
    <form action={formAction} className="flex flex-col items-end gap-1">
      {error ? (
        <p
          aria-live="polite"
          className="max-w-40 text-right text-[10px] font-medium text-rose-200"
          role="alert"
        >
          {error}
        </p>
      ) : null}
      <button
        aria-busy={isPending}
        aria-label="Keluar"
        className="grid size-9 place-items-center rounded-lg text-[#91a5ba] transition hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold disabled:cursor-wait disabled:opacity-70"
        disabled={isPending}
        title="Keluar"
        type="submit"
      >
        <LogOut aria-hidden="true" className="size-[18px]" strokeWidth={1.8} />
      </button>
    </form>
  );
}
