"use client";

import Link from "next/link";
import { useHydrated } from "./use-hydrated";
import { useRouter } from "next/navigation";
import { useLayoutEffect, useState } from "react";
import { presentAuthProblem, type AuthProblemPresentation } from "@/lib/platform";
import { contactLoginReturn, lineLinkLoginReturn } from "@/lib/contact-return";
import { gameReturn } from "@/lib/game-route";
import { smsVerificationRoute } from "@/lib/routes/navigation";
import { isPreRegisterReturn, preRegisterRoute, preRegisterSmsRoute } from "@/lib/pre-register";
import { AuthProblem, FieldProblem } from "./auth-problem";
import { useSession } from "./session-provider";

export function LoginForm({ passwordUpdated = false, returnTo }: {
  readonly passwordUpdated?: boolean;
  readonly returnTo?: string | readonly string[] | undefined;
}) {
  const router = useRouter();
  const hydrated = useHydrated();
  const { getPreRegistrationBonus, getSmsVerificationStatus, login, state } = useSession();
  const [submitting, setSubmitting] = useState(false);
  const [problem, setProblem] = useState<AuthProblemPresentation | null>(null);

  useLayoutEffect(() => {
    if (passwordUpdated) window.history.replaceState(window.history.state, "", "/login");
  }, [passwordUpdated]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    setSubmitting(true);
    setProblem(null);
    try {
      await login({
        email: String(data.get("email") ?? ""),
        password: String(data.get("password") ?? ""),
      });
      form.reset();
      const destination = contactLoginReturn(returnTo);
      // LINE連携の画面は SMS 認証を必須にしていないので、お問い合わせと同じく、そのまま戻る。
      if (destination === "/contact" || destination.startsWith("/contact?") || destination === lineLinkLoginReturn) {
        router.replace(destination);
      } else {
        const bonus = await getPreRegistrationBonus();
        if (isPreRegisterReturn(returnTo) || ["email_pending", "sms_pending", "pre_registered"].includes(bonus.status)) {
          router.replace(preRegisterSmsRoute);
          return;
        }
        if (gameReturn(destination)) {
          router.replace(destination);
          return;
        }
        const sms = await getSmsVerificationStatus();
        router.replace(sms.verified ? destination : smsVerificationRoute);
      }
    } catch (error) {
      setProblem(presentAuthProblem(error));
    } finally {
      setSubmitting(false);
    }
  }

  const unavailable = state.status === "configuration-unavailable";
  const disabled = !hydrated || submitting || unavailable;
  return (
    <form className="auth-form" noValidate={false} method="post" onSubmit={submit}>
      {passwordUpdated ? (
        <div className="auth-success" role="status">
          <strong>パスワードを更新しました。</strong>
          <p>新しいパスワードでログインしてください。</p>
        </div>
      ) : null}
      <AuthProblem
        problem={unavailable ? {
          fieldErrors: {},
          message: "現在の環境では認証接続が設定されていません。",
          sessionExpired: false,
        } : problem}
      />
      <label className="form-field">
        <span>メールアドレス</span>
        <input
          aria-describedby={problem?.fieldErrors.email ? "login-email-error" : undefined}
          autoComplete="email"
          disabled={disabled}
          maxLength={320}
          name="email"
          required
          type="email"
        />
        <span id="login-email-error"><FieldProblem field="email" problem={problem} /></span>
      </label>
      <label className="form-field">
        <span>パスワード</span>
        <input
          aria-describedby={problem?.fieldErrors.password ? "login-password-error" : undefined}
          autoComplete="current-password"
          disabled={disabled}
          maxLength={128}
          minLength={1}
          name="password"
          required
          type="password"
        />
        <span id="login-password-error"><FieldProblem field="password" problem={problem} /></span>
      </label>
      <button className="button button--dark auth-form__submit" disabled={disabled} type="submit">
        {submitting ? "ログイン中…" : "ログイン"}
      </button>
      <p className="auth-form__alternate"><Link href="/password-reset">パスワードを忘れた方はこちら</Link></p>
      <p className="auth-form__alternate">アカウントをお持ちでない方は <Link href="/register">新規登録</Link></p>
      <p className="auth-form__alternate"><Link href={preRegisterRoute}>事前登録のご案内へ</Link></p>
    </form>
  );
}
