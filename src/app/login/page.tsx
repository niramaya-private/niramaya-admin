"use client";

import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";

import { api, ApiError } from "@/lib/api";
import type { Tokens } from "@/lib/types";
import { Button } from "@/components/shadcn/button";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";
import { LoginPanel } from "@/components/login/login-panel";
import { LoginNotice, type LoginError } from "@/components/login/login-notice";
import { OtpInput } from "@/components/login/otp-input";
import { Mark } from "@/components/art/mark";
import { useAuth } from "@/components/Auth";
import { errText, t } from "@/i18n";

type Step = "identifier" | "code" | "enroll" | "verify";

/** How long the cards hold their finished pose before the console opens. */
const SUCCESS_BEAT_MS = 700;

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
  const [done, setDone] = useState(false);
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

  // First screen: the API says whether the account already has an authenticator. Enrolled (and every unknown address, on purpose) go
  // straight to the authenticator code. Only a first time admin is sent the emailed code, then the QR.
  const start = () =>
    run(async () => {
      const r = await api<{ step: "code" | "verify" }>("/api/admin/auth/start", { body: { identifier: identifier.trim() } });
      if (r.data.step === "verify") {
        setChallenge("");
        setStep("verify");
      } else {
        await sendCode(false);
      }
    });

  const sendCode = async (resend: boolean) => {
    const r = await api<{ dev_code?: string }>("/api/admin/auth/otp", { body: { identifier: identifier.trim() } });
    setDemo(Boolean(r.data.dev_code));
    setCode(r.data.dev_code ?? "");
    if (!resend) setStep("code");
  };

  const requestCode = (resend: boolean) => run(() => sendCode(resend));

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
        const r = await api<Tokens>("/api/admin/auth/mfa", {
          body: challenge ? { challenge_token: challenge, code: totpCode.trim() } : { identifier: identifier.trim(), code: totpCode.trim() },
        });
        setDone(true);
        const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        if (!reduced) await new Promise((resolve) => setTimeout(resolve, SUCCESS_BEAT_MS));
        signIn(r.data);
      }
    });

  // How far along the sign-in is, for the cards: a plausible identifier, a code sent, then each half of the digits.
  const progress = step === "identifier" ? (identifier.trim().length >= 3 ? 1 : 0) : step === "code" ? (code.length >= 6 ? 3 : 2) : totpCode.length >= 6 ? 4 : totpCode.length >= 3 ? 3 : 2;
  const second = step === "enroll" || step === "verify";
  const ready = step === "identifier" ? identifier.trim().length >= 3 : step === "code" ? code.length === 6 : totpCode.length === 6;
  const startOver = () => {
    setStep("identifier");
    setError(null);
    setTotpCode("");
    setCode("");
  };
  const cta = step === "identifier" ? t("login.continue") : step === "code" ? t("login.continue") : step === "enroll" ? t("login.enroll_confirm") : t("login.verify");
  const title = step === "identifier" ? t("login.title") : step === "code" ? t("login.title_code") : step === "enroll" ? t("login.title_enroll") : t("login.title_verify");
  const sub = step === "identifier" ? t("login.sub") : step === "code" ? t("login.code_first", { who: identifier }) : step === "enroll" ? t("login.enroll_intro") : t("login.totp_hint");
  const notice: LoginError | null = error ? (locked ? { title: t("login.locked_title"), fix: t("login.locked_body"), terminal: true } : { title: error.text }) : null;

  return (
    <main className="grid min-h-screen bg-bg text-ink lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      {/* ── form ─────────────────────────────────────────────────────── */}
      <section className="flex min-h-screen flex-col px-22 py-26 lg:px-64">
        <div className="flex items-center gap-10">
          <Mark size={30} />
          <span className="font-serif text-h3 font-medium leading-none">Niramaya</span>
        </div>
        <div className="m-auto w-full max-w-[400px] py-32">
          <span className="block font-sans text-caption font-medium text-dim-2">{t(second ? "login.step2_of" : "login.step1_of")}</span>
          <h1 className="mt-12 font-serif text-h2 text-ink">{title}</h1>
          <p className="mt-8 max-w-[42ch] font-sans text-body text-dim-2">{sub}</p>

          <div className="mt-26 flex flex-col gap-18">
            {notice ? <LoginNotice ref={noticeRef} error={notice} /> : null}

            <form
              noValidate
              onSubmit={(e) => {
                e.preventDefault();
                if (!ready || busy || locked) return;
                if (step === "identifier") void start();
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
                    <img src={qr} alt={t("login.qr_alt")} width={160} height={160} className="h-[160px] w-[160px] flex-none rounded-sm border-hair border-line bg-surface p-4" />
                  ) : null}
                  <div className="min-w-0">
                    <span className="font-sans text-caption font-medium text-dim-2">{t("login.secret_label")}</span>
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
          </div>
        </div>
        <p className="m-0 font-sans text-caption text-dim-2">
          {t("login.footer")} · v{process.env.NEXT_PUBLIC_APP_VERSION}
        </p>
      </section>
      {/* ── brand panel ──────────────────────────────────────────────── */}
      <aside className="hidden lg:block">
        <LoginPanel progress={progress} done={done} />
      </aside>
    </main>
  );
}
