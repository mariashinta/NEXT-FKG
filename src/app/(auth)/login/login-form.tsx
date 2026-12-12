"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { startTransition, useActionState, useState } from "react";
import { useForm, type UseFormRegisterReturn } from "react-hook-form";
import { z } from "zod";
import type { SignInActionState } from "@/app/actions/identity-handler";

type SignInAction = (
  previousState: SignInActionState,
  formData: FormData,
) => Promise<SignInActionState>;

const credentialsSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Alamat surel wajib diisi.")
    .pipe(z.email("Masukkan alamat surel yang valid.")),
  password: z.string().min(1, "Kata sandi wajib diisi."),
});

type CredentialsFormValues = z.infer<typeof credentialsSchema>;

type LoginFormProps = {
  action: SignInAction;
};

type CredentialFieldProps = {
  autoComplete: string;
  errorMessage?: string;
  id: string;
  label: string;
  placeholder: string;
  registration: UseFormRegisterReturn;
  type: "email" | "password";
};

const credentialErrorMessage =
  "Alamat surel atau kata sandi tidak sesuai. Periksa kembali kredensial Anda.";

const unavailableErrorMessage = "Layanan autentikasi sedang tidak tersedia. Coba lagi.";

function getAuthenticationMessage(code: string): string {
  const genericErrorCodes = ["UNAUTHENTICATED", "FORBIDDEN", "RATE_LIMITED"];

  if (genericErrorCodes.includes(code)) {
    return credentialErrorMessage;
  }

  if (code === "VALIDATION_ERROR") {
    return "Periksa kembali alamat surel dan kata sandi.";
  }

  return unavailableErrorMessage;
}

function CredentialField({
  autoComplete,
  errorMessage,
  id,
  label,
  placeholder,
  registration,
  type,
}: CredentialFieldProps): React.JSX.Element {
  return (
    <div className="grid gap-1.5">
      <label className="text-[11px] font-bold text-[#506174]" htmlFor={id}>
        {label}
      </label>
      <input
        autoComplete={autoComplete}
        className="block min-h-11 w-full rounded-lg border border-[#dce4eb] bg-white px-[11px] text-base text-ink outline-none transition placeholder:text-[#9aa7b4] focus:border-blue focus:ring-4 focus:ring-blue-pale aria-[invalid=true]:border-danger aria-[invalid=true]:focus:ring-danger-soft"
        id={id}
        inputMode={type === "email" ? "email" : undefined}
        placeholder={placeholder}
        type={type}
        aria-describedby={errorMessage ? `${id}-error` : undefined}
        aria-invalid={Boolean(errorMessage)}
        {...registration}
      />
      {errorMessage ? (
        <p className="text-[11px] font-medium text-danger" id={`${id}-error`}>
          {errorMessage}
        </p>
      ) : null}
    </div>
  );
}

function LoginFeedback({ result }: { result: SignInActionState }): React.JSX.Element | null {
  if (!result) {
    return null;
  }

  if (!result.ok) {
    return (
      <p
        aria-live="polite"
        className="rounded-lg border border-danger/30 bg-danger-soft px-[13px] py-[11px] text-[11px] font-medium leading-[1.5] text-danger"
        role="alert"
      >
        {getAuthenticationMessage(result.error.code)}
      </p>
    );
  }

  return (
    <div>
      <p aria-live="polite" className="text-[11px] font-medium text-ok" role="status">
        Berhasil masuk. Silakan lanjut ke Dasbor.
      </p>
      <Link
        className="mt-2 inline-block text-[11px] font-bold text-ok underline decoration-ok/40 underline-offset-4 hover:text-ink"
        href="/dashboard"
      >
        Buka Dasbor
      </Link>
    </div>
  );
}

export function LoginForm({ action }: LoginFormProps): React.JSX.Element {
  const [result, formAction, isPending] = useActionState(action, null);
  const [dismissActionResult, setDismissActionResult] = useState(false);

  const {
    formState: { errors },
    handleSubmit,
    register,
  } = useForm<CredentialsFormValues>({
    defaultValues: { email: "", password: "" },
    mode: "onBlur",
    resolver: zodResolver(credentialsSchema),
  });

  function submitCredentials(credentials: CredentialsFormValues): void {
    const formData = new FormData();
    formData.set("email", credentials.email);
    formData.set("password", credentials.password);
    setDismissActionResult(false);

    startTransition(() => formAction(formData));
  }

  return (
    <form
      aria-labelledby="login-heading"
      className="space-y-[14px]"
      action={formAction}
      noValidate
      onSubmit={handleSubmit(submitCredentials)}
    >
      <LoginFeedback result={dismissActionResult ? null : result} />

      <CredentialField
        autoComplete="username"
        errorMessage={errors.email?.message}
        id="email"
        label="Alamat surel"
        placeholder="nama@fkg.ac.id"
        registration={register("email", { onChange: () => setDismissActionResult(true) })}
        type="email"
      />
      <CredentialField
        autoComplete="current-password"
        errorMessage={errors.password?.message}
        id="password"
        label="Kata sandi"
        placeholder="Masukkan kata sandi"
        registration={register("password", { onChange: () => setDismissActionResult(true) })}
        type="password"
      />

      <button
        className="flex min-h-11 w-full items-center justify-center rounded-lg border border-navy bg-navy px-4 text-sm font-bold text-white shadow-[0_4px_10px_rgba(24,58,92,0.14)] transition hover:border-blue hover:bg-blue focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy disabled:cursor-wait disabled:border-navy/70 disabled:bg-navy/70"
        disabled={isPending}
        type="submit"
      >
        {isPending ? "Memeriksa kredensial…" : "Masuk"}
      </button>
    </form>
  );
}
