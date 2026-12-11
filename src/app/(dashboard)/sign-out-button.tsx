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
  appearance?: "default" | "sidebar";
};

function getSignOutError(state: SignOutActionState): string | null {
  if (!state || state.ok) {
    return null;
  }

  return "Tidak dapat mengakhiri sesi. Coba lagi.";
}

const defaultButtonClassName =
  "min-h-10 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800 disabled:cursor-wait disabled:opacity-70";

const sidebarButtonClassName =
  "grid size-9 place-items-center rounded-lg text-[#91a5ba] transition hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold disabled:cursor-wait disabled:opacity-70";

export function SignOutButton({
  action,
  appearance = "default",
}: SignOutButtonProps): React.JSX.Element {
  const [state, formAction, isPending] = useActionState(action, null);
  const error = getSignOutError(state);
  const isSidebar = appearance === "sidebar";

  return (
    <form
      action={formAction}
      className={isSidebar ? "flex flex-col items-end gap-1" : "flex items-center gap-2"}
    >
      {error ? (
        <p
          aria-live="polite"
          className={
            isSidebar
              ? "max-w-40 text-right text-[10px] font-medium text-rose-200"
              : "text-sm font-medium text-rose-700"
          }
          role="alert"
        >
          {error}
        </p>
      ) : null}
      <button
        aria-busy={isPending}
        aria-label="Keluar"
        className={isSidebar ? sidebarButtonClassName : defaultButtonClassName}
        disabled={isPending}
        title="Keluar"
        type="submit"
      >
        {isSidebar ? (
          <LogOut aria-hidden="true" className="size-[18px]" strokeWidth={1.8} />
        ) : isPending ? (
          "Mengakhiri sesi…"
        ) : (
          "Keluar"
        )}
      </button>
    </form>
  );
}
