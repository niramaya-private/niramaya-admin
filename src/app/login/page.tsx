"use client";
import { useState } from "react";
import QRCode from "qrcode";
import { api, ApiError } from "@/lib/api";
import type { Tokens } from "@/lib/types";
import { useAuth } from "@/components/Auth";
import { Button, ErrorNote, Field, inputBase, inputCls } from "@/components/ui";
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
  const [demo, setDemo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async (fn: () => Promise<void>) => { setBusy(true); setError(null); try { await fn(); } catch (e) { setError(errText(e)); if (e instanceof ApiError && ["CHALLENGE_INVALID", "MFA_LOCKED"].includes(e.code)) setStep("identifier"); } finally { setBusy(false); } };

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center p-6">
      <h1 className="text-2xl font-semibold tracking-tight">Niramaya <span className="text-base font-normal text-muted">{t("brand.admin")}</span></h1>
      <p className="mt-1 text-muted">{t("login.sub")}</p>
      <form className="mt-6 space-y-4 rounded-xl border border-line bg-card p-5" onSubmit={(e) => {
        e.preventDefault();
        run(async () => {
          if (step === "identifier") { const r = await api<{ dev_code?: string }>("/api/admin/auth/otp", { body: { identifier: identifier.trim() } }); setDemo(r.data.dev_code ?? null); setCode(r.data.dev_code ?? ""); setStep("code"); }
          else if (step === "code") {
            const r = await api<{ step: "enroll" | "verify"; challenge_token: string; secret?: string; otpauth_uri?: string }>("/api/admin/auth/login", { body: { identifier: identifier.trim(), code: code.trim() } });
            setChallenge(r.data.challenge_token);
            if (r.data.step === "enroll" && r.data.otpauth_uri) { setSecret(r.data.secret ?? ""); setQr(await QRCode.toDataURL(r.data.otpauth_uri, { margin: 1, width: 192 })); }
            setStep(r.data.step);
          } else {
            const r = await api<Tokens>("/api/admin/auth/mfa", { body: { challenge_token: challenge, code: totpCode.trim() } });
            signIn(r.data);
          }
        });
      }}>
        {step === "identifier" && <Field label={t("login.identifier")} hint={t("login.identifier_hint")}>{(id) => <input id={id} autoFocus autoComplete="username" className={inputCls} value={identifier} onChange={(e) => setIdentifier(e.target.value)} />}</Field>}
        {step === "code" && (<>
          <p className="text-sm text-muted">{t("login.code_sent", { who: identifier })}</p>
          <Field label={t("login.code")}>{(id) => <input id={id} autoFocus inputMode="numeric" autoComplete="one-time-code" className={inputCls} value={code} onChange={(e) => setCode(e.target.value)} />}</Field>
          {demo && <p className="rounded-lg bg-warn-bg px-3 py-2 text-xs text-warn">{t("login.demo_note")}</p>}
        </>)}
        {step === "enroll" && (<>
          <p className="text-sm">{t("login.enroll_intro")}</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {qr && <img src={qr} alt={t("login.qr_alt")} width={192} height={192} className="mx-auto rounded-lg border border-line bg-white p-1" />}
          <p className="text-center text-xs text-muted">{t("login.secret_label")} <code className="select-all font-mono">{secret}</code></p>
        </>)}
        {(step === "enroll" || step === "verify") && <Field label={t("login.totp")} hint={t("login.totp_hint")}>{(id) => <input id={id} autoFocus={step === "verify"} inputMode="numeric" autoComplete="one-time-code" maxLength={6} className={`${inputBase} tracking-[0.4em]`} value={totpCode} onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ""))} />}</Field>}
        {error && <ErrorNote message={error} />}
        <Button type="submit" className="w-full" disabled={busy || (step === "identifier" && identifier.trim().length < 3) || (step === "code" && code.trim().length < 4) || ((step === "enroll" || step === "verify") && totpCode.length !== 6)}>
          {step === "identifier" ? t("login.send_code") : step === "code" ? t("login.continue") : step === "enroll" ? t("login.enroll_confirm") : t("login.verify")}
        </Button>
        {step !== "identifier" && <button type="button" className="w-full text-center text-sm text-muted underline" onClick={() => { setStep("identifier"); setError(null); setTotpCode(""); }}>{t("login.start_over")}</button>}
      </form>
      <p className="mt-4 text-xs text-muted">{t("brand.disclaimer")}</p>
    </main>
  );
}
