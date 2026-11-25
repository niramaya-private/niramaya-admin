"use client";

import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";

import { api, ApiError } from "@/lib/api";
import type { Tokens } from "@/lib/types";
import { Button } from "@/components/shadcn/button";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";
import { HeroConstellation } from "@/components/login/hero-constellation";
import { Notice, type AuthNotice } from "@/components/login/notice";
import { OtpInput } from "@/components/login/otp-input";
import { Wordmark } from "@/components/app/wordmark";
import { useAuth } from "@/components/Auth";
import { errText, t } from "@/i18n";

type Step = "identifier" | "code" | "enroll" | "verify";

export default function LoginPage() {
  const { signIn } = useAuth();
  const [step, setStep] = useState<Step>("identifier");
  const [identifier, setIdentifier] = useState("");
  const [code, setCode] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [challenge, setChallenge] = useState("");
  const [secret, setSecret] = useState("");
  const [qr, setQr] = useState("");
  const [demo, setDemo] = useState(false);
  const [error, setError] = useState<{ text: string; code: string } | null>(null);
  const [busy, setBusy] = useState(false);
  // The double-submit guard lives in a ref as well as in state: two clicks in one React batch both read the old `busy`.
  const inFlight = useRef(false);
  const noticeRef = useRef<HTMLDivElement>(null);
  const locked = error?.code === "MFA_LOCKED";

  // A terminal error is read, not retried: move focus onto it.
  useEffect(() => {
    if (locked) noticeRef.current?.focus();
  }, [locked]);

  const run = async (fn: () => Promise<void>) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      const c = e instanceof ApiError ? e.code : "";
      setError({ text: errText(e), code: c });
      if (step === "code" && c === "ADMIN_LOGIN_FAILED") setCode("");
      if (c === "CHALLENGE_INVALID") setStep("identifier");
      if (step !== "identifier" && c === "MFA_INVALID") setTotpCode("");
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };

  const requestCode = (resend: boolean) =>
    run(async () => {
      const r = await api<{ dev_code?: string }>("/api/admin/auth/otp", { body: { identifier: identifier.trim() } });
      setDemo(Boolean(r.data.dev_code));
      setCode(r.data.dev_code ?? "");
      if (!resend) setStep("code");
    });

  const submit = () =>
    run(async () => {
      if (step === "code") {
        const r = await api<{ step: "enroll" | "verify"; challenge_token: string; secret?: string; otpauth_uri?: string }>("/api/admin/auth/login", {
          body: { identifier: identifier.trim(), code: code.trim() },
        });
        setChallenge(r.data.challenge_token);
        if (r.data.step === "enroll" && r.data.otpauth_uri) {
          setSecret(r.data.secret ?? "");
          setQr(await QRCode.toDataURL(r.data.otpauth_uri, { margin: 1, width: 200 }));
        }
        setStep(r.data.step);
      } else {
        const r = await api<Tokens>("/api/admin/auth/mfa", { body: { challenge_token: challenge, code: totpCode.trim() } });
        signIn(r.data);
      }
    });

  const second = step === "enroll" || step === "verify";
  const ready = step === "identifier" ? identifier.trim().length >= 3 : step === "code" ? code.length === 6 : totpCode.length === 6;
  const startOver = () => {
    setStep("identifier");
    setError(null);
    setTotpCode("");
    setCode("");
  };
  const cta = step === "identifier" ? t("login.send_code") : step === "code" ? t("login.continue") : step === "enroll" ? t("login.enroll_confirm") : t("login.verify");
  const title = step === "identifier" ? t("login.title") : step === "code" ? t("login.title_code") : step === "enroll" ? t("login.title_enroll") : t("login.title_verify");
  const sub = step === "identifier" ? t("login.sub") : step === "code" ? t("login.code_sent", { who: identifier }) : step === "enroll" ? t("login.enroll_intro") : t("login.totp_hint");
  const notice: AuthNotice | null = error ? (locked ? { title: t("login.locked_title"), fix: t("login.locked_body"), terminal: true } : { title: error.text }) : null;

  return (
    <main className="min-h-screen bg-bg text-ink">
      <div className="mx-auto grid min-h-screen max-w-[1180px] items-center gap-64 px-22 py-44 lg:grid-cols-[1fr_minmax(0,420px)] lg:px-44">
        {/* ── hero ─────────────────────────────────────────────────────── */}
        <section className="order-1 flex flex-col items-center justify-center lg:order-none lg:items-start">
          <HeroConstellation stage={second ? "code" : "email"} />
          <h2 className="mt-32 max-w-[24ch] text-center font-disp text-h2 tracking-disp text-ink lg:text-left">{t("login.pitch")}</h2>
          <p className="mt-12 max-w-[40ch] text-center font-sans text-body text-dim-2 lg:text-left">{t("login.pitch_sub")}</p>
        </section>

        {/* ── form ─────────────────────────────────────────────────────── */}
        <section className="order-0 w-full lg:order-none">
          <Wordmark className="mb-32" />
          <span className="block font-num text-label uppercase text-dim">{t(second ? "login.step2_of" : "login.step1_of")}</span>
          <h1 className="mt-12 font-disp text-h1 tracking-disp text-ink">{title}</h1>
          <p className="mt-12 max-w-[42ch] font-sans text-body text-dim-2">{sub}</p>

          <div className="mt-32 flex flex-col gap-18">
            {notice ? <Notice ref={noticeRef} notice={notice} /> : null}

            <form
              noValidate
              onSubmit={(e) => {
                e.preventDefault();
                if (!ready || busy || locked) return;
                if (step === "identifier") void requestCode(false);
                else void submit();
              }}
              className="flex flex-col gap-14"
            >
              {step === "identifier" ? (
                <div className="flex flex-col gap-8">
                  <Label htmlFor="login-identifier" variant="field">{t("login.identifier")}</Label>
                  <Input
                    id="login-identifier"
                    name="identifier"
                    autoComplete="username"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    invalid={error?.code === "INVALID_IDENTIFIER"}
                    disabled={busy}
                    autoFocus
                  />
                  <p className="m-0 font-sans text-caption text-dim-2">{t("login.identifier_hint")}</p>
                </div>
              ) : null}

              {step === "code" ? (
                <div className="flex flex-col gap-8">
                  <Label htmlFor="login-code" variant="field">{t("login.code")}</Label>
                  <OtpInput
                    id="login-code"
                    value={code}
                    onChange={setCode}
                    disabled={busy}
                    invalid={error?.code === "OTP_INVALID" || error?.code === "ADMIN_LOGIN_FAILED"}
                  />
                  {demo ? <p className="m-0 font-sans text-caption text-dim-2">{t("login.demo_note")}</p> : null}
                </div>
              ) : null}

              {step === "enroll" ? (
                <div className="flex flex-col items-start gap-18 sm:flex-row">
                  {qr ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={qr} alt={t("login.qr_alt")} width={160} height={160} className="h-[160px] w-[160px] flex-none rounded-sm border-hair border-rule-2 bg-surface p-4" />
                  ) : null}
                  <div className="min-w-0">
                    <span className="font-num text-label uppercase text-dim">{t("login.secret_label")}</span>
                    <p className="m-0 mt-4 break-all font-num text-caption text-ink">{secret}</p>
                    <p className="m-0 mt-12 font-sans text-caption text-dim-2">{t("login.enroll_note")}</p>
                  </div>
                </div>
              ) : null}

              {second ? (
                <div className="flex flex-col gap-8">
                  <Label htmlFor="login-totp" variant="field">{t("login.totp")}</Label>
                  <OtpInput id="login-totp" value={totpCode} onChange={setTotpCode} disabled={busy || locked} invalid={error?.code === "MFA_INVALID"} />
                </div>
              ) : null}

              <Button type="submit" size="block" busy={busy} disabled={!ready || locked}>
                {cta}
              </Button>

              {step === "code" ? (
                <Button type="button" variant="ghost" size="block" disabled={busy} onClick={() => void requestCode(true)}>
                  {t("login.resend")}
                </Button>
              ) : null}
              {step !== "identifier" ? (
                <button
                  type="button"
                  onClick={startOver}
                  disabled={busy}
                  className="self-start rounded-xs font-sans text-caption text-dim-2 underline underline-offset-[3px] transition-colors duration-hover ease-out hover:text-ink disabled:cursor-default disabled:opacity-[.55]"
                >
                  {t("login.start_over")}
                </button>
              ) : null}
            </form>

            <p className="m-0 font-sans text-caption text-dim-2">{t("login.admin_only")}</p>
            <p className="m-0 font-num text-micro uppercase tracking-micro text-dim">
              {t("brand.disclaimer")} v{process.env.NEXT_PUBLIC_APP_VERSION}
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
