"use server";

import { redirect } from "next/navigation";
import {
  signInAdministrator,
  signOutAdministrator,
  verifyServerActionOrigin,
} from "@/server/identity";
import { createIdentityActionHandlers } from "./identity-handler";
import type { SignInActionState, SignOutActionState } from "./identity-handler";

const identityActions = createIdentityActionHandlers({
  verifyOrigin: verifyServerActionOrigin,
  signIn: signInAdministrator,
  signOut: signOutAdministrator,
  redirect,
});

export async function signInAction(
  previousState: SignInActionState,
  formData: FormData,
): Promise<SignInActionState> {
  return identityActions.signIn(previousState, formData);
}

export async function signOutAction(
  previousState: SignOutActionState,
  formData: FormData,
): Promise<SignOutActionState> {
  return identityActions.signOut(previousState, formData);
}
