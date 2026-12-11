import { SignOutButton, type SignOutAction } from "./sign-out-button";

export function AdminProfile({
  signOutAction,
}: {
  signOutAction: SignOutAction;
}): React.JSX.Element {
  return (
    <div className="mt-auto flex items-center gap-2 border-t border-white/12 px-1 pt-4">
      <span
        aria-hidden="true"
        className="grid size-9 shrink-0 place-items-center rounded-full bg-[#d7e8f5] text-[11px] font-extrabold text-navy"
      >
        AA
      </span>
      <span className="min-w-0">
        <span className="block truncate text-xs font-bold text-white">Admin Akademik</span>
        <span className="block truncate text-[10px] text-[#91a5ba]">Administrator FKG</span>
      </span>
      <div className="ml-auto">
        <SignOutButton action={signOutAction} appearance="sidebar" />
      </div>
    </div>
  );
}
