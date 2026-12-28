import React, { useEffect, useState } from "react";
import { CODE_LENGTH, CODE_MINUTES, RESEND_SECONDS, cleanCode, resendLeft, accountError } from "./account-codes";

// Sign-up (with an emailed code), sign-in, and password recovery (with an emailed code).
// `api(path, body)` talks to the server; `Btn` is the app's Button; `onSignedIn(token, name)` finishes a sign-in.
export default function AuthForms({ mode, api, Btn, busy, starter, lastEmail, onSignedIn }) {
  const register = mode === "register";
  const [view, setView] = useState("form"); // form | code (sign-up) | forgot | reset
  const [fields, setFields] = useState({ email: "", name: "", password: "" });
  const [code, setCode] = useState("");
  const [sentAt, setSentAt] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [reveal, setReveal] = useState(false);
  useEffect(() => {
    if (!sentAt) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [sentAt]);
  const wait = resendLeft(sentAt, now);
  const off = busy || working;
  const set = (key) => (e) => setFields((f) => ({ ...f, [key]: e.target.value }));
  async function attempt(kind, fn) {
    if (working) return;
    setWorking(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(accountError(e, kind));
    } finally {
      setWorking(false);
    }
  }
  // A 204 means the request was accepted, not that an email arrived, so the wording stays careful.
  const requestCode = (route, kind, next) =>
    attempt(kind, async () => {
      await api(route, { email: fields.email.trim() });
      setSentAt(Date.now());
      setNow(Date.now());
      setCode("");
      setNotice("");
      setView(next);
    });
  const resend = () => wait === 0 && requestCode(view === "code" ? "auth/verification" : "auth/recovery", view === "code" ? "verify" : "recover", view);
  const back = (to) => {
    setView(to);
    setError("");
    setCode("");
  };
  const emailField = (
    <label>
      Email address
      <input type="email" name="email" autoComplete="email" inputMode="email" maxLength={254} placeholder="you@example.com" required value={fields.email} onChange={set("email")} />
    </label>
  );
  const [pasteNote, setPasteNote] = useState("");
  // One tap fills the code from whatever was copied (e.g. "Your code is 012345" from the email).
  async function pasteCode() {
    setPasteNote("");
    try {
      const text = await navigator.clipboard.readText();
      const found = cleanCode(text);
      if (found.length === CODE_LENGTH) setCode(found);
      else setPasteNote(`There's no ${CODE_LENGTH}-digit code on the clipboard. Copy the code from your email first.`);
    } catch {
      setPasteNote("Couldn't read the clipboard. Press and hold the box, then tap Paste.");
    }
  }
  const codeField = (
    <div className="auth-code-field">
      <label>
        {CODE_LENGTH}-digit code
        <input
          name="code"
          value={code}
          onChange={(e) => setCode(cleanCode(e.target.value))}
          autoComplete="one-time-code"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          pattern={`[0-9]{${CODE_LENGTH}}`}
          onPaste={(e) => {
            // Pasting "Your code is 012 345" still works: keep the first six digits.
            e.preventDefault();
            setCode(cleanCode(e.clipboardData.getData("text")));
          }}
          placeholder="000000"
          required
        />
      </label>
      <button type="button" className="btn secondary auth-paste" onClick={pasteCode} disabled={off}>
        Paste code
      </button>
      {pasteNote && <p className="muted auth-paste-note" role="status">{pasteNote}</p>}
    </div>
  );
  const passwordField = (label, auto) => (
    <label>
      {label}
      <span className="auth-password">
        <input name="password" type={reveal ? "text" : "password"} autoComplete={auto} minLength={10} maxLength={128} placeholder="At least 10 characters" required value={fields.password} onChange={set("password")} />
        <button type="button" className="auth-reveal" onClick={() => setReveal((v) => !v)} aria-pressed={reveal} aria-label={reveal ? "Hide password" : "Show password"}>
          {reveal ? "Hide" : "Show"}
        </button>
      </span>
    </label>
  );
  const resendRow = (
    <div className="auth-code-actions">
      <button type="button" className="btn ghost" disabled={off || wait > 0} onClick={resend}>
        {wait > 0 ? `Send a new code in ${wait}s` : "Send a new code"}
      </button>
      <button type="button" className="btn ghost" disabled={off} onClick={() => back(view === "code" ? "form" : "forgot")}>
        {view === "code" ? "Change email" : "Use a different email"}
      </button>
    </div>
  );
  const errorLine = error && (
    <p className="online-error" role="alert">
      {error}
    </p>
  );
  const sentText = (
    <p className="muted">
      If {fields.email.trim() || "that address"} can be used, we've emailed a {CODE_LENGTH}-digit code (check spam too). It expires in {CODE_MINUTES} minutes; you can ask for a new one after {RESEND_SECONDS} seconds.
    </p>
  );

  const stepper = register && (
    <ol className="auth-steps" aria-label="Sign-up steps">
      <li className={view === "form" ? "current" : "done"}><b>1</b> Your details</li>
      <li className={view === "code" ? "current" : ""}><b>2</b> Verify email</li>
    </ol>
  );
  if (register && view === "form")
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          requestCode("auth/verification", "verify", "code");
        }}
      >
        {stepper}
        <label>
          Trainer name
          <input autoComplete="username" name="name" minLength={3} maxLength={24} pattern="[a-zA-Z0-9_]+" placeholder="Your trainer name" required value={fields.name} onChange={set("name")} />
          <small className="auth-hint">If someone has the same name, a number is added (like Ash#4821).</small>
        </label>
        {emailField}
        {passwordField("Password", "new-password")}
        {errorLine}
        <Btn type="submit" variant="primary" icon="arrow" disabled={off}>
          {working ? "Sending code…" : "Send verification code"}
        </Btn>
      </form>
    );
  if (register && view === "code")
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          attempt("register", async () => {
            const d = await api("auth", {
              register: true,
              name: fields.name,
              email: fields.email.trim(),
              password: fields.password,
              starter: starter || "Bulbasaur",
              code,
            });
            onSignedIn(d.token, fields.email.trim(), true);
          });
        }}
      >
        {stepper}
        <h3 className="auth-step-title">Check your email</h3>
        {sentText}
        {codeField}
        {errorLine}
        <Btn type="submit" variant="primary" icon="arrow" disabled={off || code.length !== CODE_LENGTH}>
          {working ? "Getting ready…" : "Begin your adventure"}
        </Btn>
        {resendRow}
      </form>
    );
  if (!register && view === "forgot")
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          requestCode("auth/recovery", "recover", "reset");
        }}
      >
        <h3 className="auth-step-title">Reset your password</h3>
        <p className="muted">Enter the email address on your account and we'll send a code.</p>
        {emailField}
        {errorLine}
        <Btn type="submit" variant="primary" icon="arrow" disabled={off}>
          {working ? "Sending code…" : "Send reset code"}
        </Btn>
        <div className="auth-code-actions">
          <button type="button" className="btn ghost" disabled={off} onClick={() => back("form")}>
            Back to sign in
          </button>
        </div>
      </form>
    );
  if (!register && view === "reset")
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          attempt("reset", async () => {
            await api("auth/reset", { email: fields.email.trim(), code, password: fields.password });
            setFields((f) => ({ ...f, password: "" }));
            setNotice("Your password was changed. Sign in with the new one.");
            back("form");
          });
        }}
      >
        <h3 className="auth-step-title">Choose a new password</h3>
        {sentText}
        {codeField}
        {passwordField("New password", "new-password")}
        {errorLine}
        <Btn type="submit" variant="primary" icon="arrow" disabled={off || code.length !== CODE_LENGTH}>
          {working ? "Saving…" : "Change password"}
        </Btn>
        {resendRow}
      </form>
    );
  // Sign in
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        attempt("login", async () => {
          const f = Object.fromEntries(new FormData(e.currentTarget));
          const email = String(f.email).trim();
          const d = await api("auth", { email, password: f.password, register: false });
          onSignedIn(d.token, email, false);
        });
      }}
    >
      {notice && <p className="auth-notice" role="status">{notice}</p>}
      <label>
        Email address
        <input type="email" name="email" autoComplete="email" inputMode="email" maxLength={254} defaultValue={lastEmail} placeholder="you@example.com" required />
      </label>
      <label>
        Password
        <span className="auth-password">
          <input name="password" type={reveal ? "text" : "password"} autoComplete="current-password" minLength={10} maxLength={128} placeholder="At least 10 characters" required />
          <button type="button" className="auth-reveal" onClick={() => setReveal((v) => !v)} aria-pressed={reveal} aria-label={reveal ? "Hide password" : "Show password"}>
            {reveal ? "Hide" : "Show"}
          </button>
        </span>
      </label>
      {errorLine}
      <Btn type="submit" variant="primary" icon="arrow" disabled={off}>
        {off ? "Getting ready…" : "Continue adventure"}
      </Btn>
      <div className="auth-code-actions">
        <button type="button" className="btn ghost" disabled={off} onClick={() => back("forgot")}>
          Forgot your password?
        </button>
      </div>
    </form>
  );
}
