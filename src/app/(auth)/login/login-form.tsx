"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useState } from "react";
import { useForm, type UseFormRegisterReturn } from "react-hook-form";
import { z } from "zod";
import type { Administrator, SignInCredentials } from "@/modules/identity";
import type { Result } from "@/modules/shared/result";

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
  authenticate?: (credentials: SignInCredentials) => Promise<Result<Administrator>>;
  onAuthenticated?: () => void;
};

type FeedbackState = { type: "idle" } | { type: "error"; message: string } | { type: "success" };

type CredentialFieldProps = {
  autoComplete: string;
  errorMessage?: string;
  id: string;
  label: string;
  registration: UseFormRegisterReturn;
  type: "email" | "password";
};

const credentialErrorMessage =
  "Alamat surel atau kata sandi tidak sesuai. Periksa kembali kredensial Anda.";

const unavailableErrorMessage = "Layanan autentikasi sedang tidak tersedia. Coba lagi.";

function getAuthenticationMessage(code: string): string {
  const genericErrorCodes = ["UNAUTHENTICATED", "FORBIDDEN", "RATE_LIMITED"];

  return genericErrorCodes.includes(code) ? credentialErrorMessage : unavailableErrorMessage;
}

async function submitAuthentication(
  credentials: CredentialsFormValues,
  authenticate: LoginFormProps["authenticate"],
  onAuthenticated: LoginFormProps["onAuthenticated"],
  setFeedback: (feedback: FeedbackState) => void,
): Promise<void> {
  if (!authenticate) {
    setFeedback({ type: "error", message: unavailableErrorMessage });

    return;
  }

  try {
    const result = await authenticate(credentials);

    if (result.ok) {
      setFeedback({ type: "success" });
      onAuthenticated?.();

      return;
    }

    setFeedback({ type: "error", message: getAuthenticationMessage(result.error.code) });
  } catch {
    setFeedback({ type: "error", message: unavailableErrorMessage });
  }
}

function CredentialField({
  autoComplete,
  errorMessage,
  id,
  label,
  registration,
  type,
}: CredentialFieldProps): React.JSX.Element {
  return (
    <div>
      <label className="block text-sm font-semibold text-slate-800" htmlFor={id}>
        {label}
      </label>
      <input
        autoComplete={autoComplete}
        className="mt-2 block min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-teal-700 focus:ring-4 focus:ring-teal-700/10 aria-[invalid=true]:border-rose-500 aria-[invalid=true]:focus:ring-rose-500/10"
        id={id}
        inputMode={type === "email" ? "email" : undefined}
        type={type}
        aria-describedby={errorMessage ? `${id}-error` : undefined}
        aria-invalid={Boolean(errorMessage)}
        {...registration}
      />
      {errorMessage ? (
        <p className="mt-2 text-sm font-medium text-rose-700" id={`${id}-error`}>
          {errorMessage}
        </p>
      ) : null}
    </div>
  );
}

function LoginFeedback({ feedback }: { feedback: FeedbackState }): React.JSX.Element | null {
  if (feedback.type === "idle") {
    return null;
  }

  if (feedback.type === "error") {
    return (
      <p
        aria-live="polite"
        className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
        role="alert"
      >
        {feedback.message}
      </p>
    );
  }

  return (
    <div>
      <p aria-live="polite" className="text-sm font-medium text-teal-800" role="status">
        Berhasil masuk. Silakan lanjut ke Dasbor.
      </p>
      <Link
        className="mt-3 inline-block text-sm font-semibold text-teal-800 underline decoration-teal-300 underline-offset-4 hover:text-teal-950"
        href="/dashboard"
      >
        Buka Dasbor
      </Link>
    </div>
  );
}

export function LoginForm({ authenticate, onAuthenticated }: LoginFormProps): React.JSX.Element {
  const [feedback, setFeedback] = useState<FeedbackState>({ type: "idle" });

  const {
    formState: { errors, isSubmitting },
    handleSubmit,
    register,
  } = useForm<CredentialsFormValues>({
    defaultValues: { email: "", password: "" },
    mode: "onBlur",
    resolver: zodResolver(credentialsSchema),
  });

  async function submitCredentials(credentials: CredentialsFormValues): Promise<void> {
    setFeedback({ type: "idle" });

    await submitAuthentication(credentials, authenticate, onAuthenticated, setFeedback);
  }

  return (
    <form className="mt-8 space-y-5" noValidate onSubmit={handleSubmit(submitCredentials)}>
      <CredentialField
        autoComplete="username"
        errorMessage={errors.email?.message}
        id="email"
        label="Alamat surel"
        registration={register("email", { onChange: () => setFeedback({ type: "idle" }) })}
        type="email"
      />
      <CredentialField
        autoComplete="current-password"
        errorMessage={errors.password?.message}
        id="password"
        label="Kata sandi"
        registration={register("password", { onChange: () => setFeedback({ type: "idle" }) })}
        type="password"
      />

      <LoginFeedback feedback={feedback} />

      <button
        className="flex min-h-12 w-full items-center justify-center rounded-xl bg-teal-800 px-4 text-base font-semibold text-white shadow-sm transition hover:bg-teal-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800 disabled:cursor-wait disabled:bg-teal-700"
        disabled={isSubmitting}
        type="submit"
      >
        {isSubmitting ? "Memeriksa kredensial…" : "Masuk"}
      </button>
    </form>
  );
}
