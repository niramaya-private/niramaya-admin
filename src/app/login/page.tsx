"use client";
import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { api, ApiError } from "@/lib/api";
import type { Tokens } from "@/lib/types";
import { useAuth } from "@/components/Auth";
import { Button, Icon, Mascot, Notice, cx } from "@/components/ui";
import { errText, t } from "@/i18n";

type Step = "identifier" | "code" | "enroll" | "verify";

/** Six boxes, auto advance, paste fills them all. Value is a digit string. */
function CodeBoxes({ value, onChange, bad, label, autoFocus, length = 6, disabled }: { value: string; onChange: (v: string) => void; bad?: boolean; label: string; autoFocus?: boolean; length?: number; disabled?: boolean }) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  useEffect(() => { if (autoFocus) refs.current[0]?.focus(); }, [autoFocus]);
  const set = (i: number, d: string) => {
    const chars = value.padEnd(length, " ").split("");
    chars[i] = d || " ";
    onChange(chars.join("").replace(/ +$/, "").replace(/ /g, ""));
    if (d && i < length - 1) refs.current[i + 1]?.focus();
  };
  return (
    <div className="codeboxes" role="group" aria-label={label}>
      {Array.from({ length }, (_, i) => (
        <input key={i} ref={(el) => { refs.current[i] = el; }} inputMode="numeric" autoComplete={i === 0 ? "one-time-code" : "off"} maxLength={1} disabled={disabled}
          aria-label={`${label} ${i + 1}`} aria-invalid={bad || undefined} className={cx(bad && "bad")} value={value[i] ?? ""}
          onChange={(e) => set(i, e.target.value.replace(/\D/g, "").slice(-1))}
          onKeyDown={(e) => { if (e.key === "Backspace" && !value[i] && i > 0) refs.current[i - 1]?.focus(); }}
          onPaste={(e) => { const p = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, length); if (p) { e.preventDefault(); onChange(p); refs.current[Math.min(p.length, length - 1)]?.focus(); } }} />
      ))}
    </div>
  );
}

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
  const [error, setError] = useState<{ text: string; code: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const locked = error?.code === "MFA_LOCKED";

  const go = async () => {
    setBusy(true); setError(null);
    try {
      if (step === "identifier") { const r = await api<{ dev_code?: string }>("/api/admin/auth/otp", { body: { identifier: identifier.trim() } }); setDemo(r.data.dev_code ?? null); setCode(r.data.dev_code ?? ""); setStep("code"); }
      else if (step === "code") {
        const r = await api<{ step: "enroll" | "verify"; challenge_token: string; secret?: string; otpauth_uri?: string }>("/api/admin/auth/login", { body: { identifier: identifier.trim(), code: code.trim() } });
        setChallenge(r.data.challenge_token);
        if (r.data.step === "enroll" && r.data.otpauth_uri) { setSecret(r.data.secret ?? ""); setQr(await QRCode.toDataURL(r.data.otpauth_uri, { margin: 1, width: 180 })); }
        setStep(r.data.step);
      } else {
        const r = await api<Tokens>("/api/admin/auth/mfa", { body: { challenge_token: challenge, code: totpCode.trim() } });
        signIn(r.data);
      }
    } catch (e) {
      const c = e instanceof ApiError ? e.code : "";
      setError({ text: errText(e), code: c });
      if (step === "code" && c === "ADMIN_LOGIN_FAILED") setCode("");
      if (["CHALLENGE_INVALID"].includes(c)) setStep("identifier");
      if (step !== "identifier" && c === "MFA_INVALID") setTotpCode("");
    } finally { setBusy(false); }
  };
  const second = step === "enroll" || step === "verify";
  const ready = step === "identifier" ? identifier.trim().length >= 3 : step === "code" ? code.length === 6 : totpCode.length === 6;
  const startOver = () => { setStep("identifier"); setError(null); setTotpCode(""); setCode(""); };
  const cta = step === "identifier" ? t("login.send_code") : step === "code" ? t("login.continue") : step === "enroll" ? t("login.enroll_confirm") : t("login.verify");

  return (
    <div className="login">
      <div className="brandpane">
        <span className="brand" style={{ color: "#fff" }}><span className="mark"><Icon name="leaf" /></span><span className="brand-name">Niramaya</span><span className="tag-admin">{t("brand.tag")}</span></span>
        <div style={{ marginTop: "auto", marginBottom: "auto" }}>
          <Mascot state="idle" size={96} ring />
          <h1 style={{ marginTop: 24 }}>{t("login.pitch")}</h1>
          <p>{t("login.pitch_sub")}</p>
        </div>
        <p style={{ fontSize: 13 }}>{t("brand.disclaimer")}</p>
      </div>
      <div className="formpane">
        <div className="row" style={{ justifyContent: "flex-end" }}><span className="chip off">{t("login.language")}</span></div>
        <div className="center">
          <form className="panel p" style={{ padding: 28 }} onSubmit={(e) => { e.preventDefault(); if (ready && !busy && !locked) void go(); }}>
            <ol className="stepper" aria-label={t("login.steps")} style={{ listStyle: "none", padding: 0 }}>
              <li className={cx("s", second ? "done" : "cur")} aria-current={!second ? "step" : undefined}><i>{second ? <Icon name="check" size={12} /> : 1}</i>{t("login.step1")}</li>
              <li className="ln" aria-hidden />
              <li className={cx("s", second && "cur")} aria-current={second ? "step" : undefined}><i>2</i>{t("login.step2")}</li>
            </ol>
            <h1 style={{ fontSize: 24, margin: "0 0 6px" }}>{step === "identifier" ? t("login.title") : step === "code" ? t("login.title_code") : step === "enroll" ? t("login.title_enroll") : t("login.title_verify")}</h1>
            <p className="muted" style={{ margin: "0 0 16px" }}>{step === "identifier" ? t("login.sub") : step === "code" ? t("login.code_sent", { who: identifier }) : step === "enroll" ? t("login.enroll_intro") : t("login.totp_hint")}</p>

            {step === "identifier" && (
              <div className="field"><label htmlFor="ident">{t("login.identifier")}</label>
                <input id="ident" className="input" autoFocus autoComplete="username" value={identifier} onChange={(e) => setIdentifier(e.target.value)} />
                <span className="hint">{t("login.identifier_hint")}</span></div>)}

            {step === "code" && (<div className="stack">
              <CodeBoxes value={code} onChange={setCode} bad={error?.code === "OTP_INVALID" || error?.code === "ADMIN_LOGIN_FAILED"} label={t("login.code")} autoFocus />
              {demo && <Notice tone="check" icon="info">{t("login.demo_note")}</Notice>}
            </div>)}

            {step === "enroll" && (
              <div className="row" style={{ alignItems: "flex-start", gap: 18 }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {qr && <img src={qr} alt={t("login.qr_alt")} width={180} height={180} className="qrbox" style={{ width: 200, height: 200 }} />}
                <div className="stack" style={{ flex: 1, minWidth: 0 }}>
                  <div><div className="lbl muted" style={{ marginBottom: 4 }}>{t("login.secret_label")}</div><div className="secretbox" style={{ fontSize: 13 }}>{secret}</div></div>
                  <div className="field"><label>{t("login.totp")}</label><CodeBoxes value={totpCode} onChange={setTotpCode} bad={error?.code === "MFA_INVALID"} label={t("login.totp")} /></div>
                </div>
              </div>)}
            {step === "verify" && <CodeBoxes value={totpCode} onChange={setTotpCode} bad={error?.code === "MFA_INVALID"} label={t("login.totp")} autoFocus disabled={locked} />}
            {step === "enroll" && <p className="nav-note" style={{ marginTop: 12 }}>{t("login.enroll_note")}</p>}

            {error && (locked
              ? <div style={{ marginTop: 14 }}><Notice tone="check" icon="clock" title={t("login.locked_title")}>{t("login.locked_body")}</Notice></div>
              : <p role="alert" className="field err" style={{ marginTop: 12, color: "var(--stop)", fontSize: 13 }}><Icon name="alert" size={14} />{error.text}</p>)}

            <Button type="submit" variant="primary" size="lg" className="w-full" style={{ width: "100%", marginTop: 18 }} disabled={!ready || busy || locked}>{cta}</Button>
            {step !== "identifier" && <button type="button" className="btn ghost" style={{ width: "100%", marginTop: 6 }} onClick={startOver}>{t("login.start_over")}</button>}
          </form>
          <p className="nav-note" style={{ textAlign: "center", marginTop: 16 }}>{t("login.admin_only")}</p>
        </div>
        <p className="nav-note" style={{ textAlign: "center" }}><Icon name="info" size={14} className="" /> {t("brand.disclaimer")} v{process.env.NEXT_PUBLIC_APP_VERSION}</p>
      </div>
    </div>
  );
}
