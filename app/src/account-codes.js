// Helpers for the email-code flows (sign-up verification and password recovery).
export const CODE_LENGTH = 6;
export const RESEND_SECONDS = 60; // a new code can be requested this long after the last one
export const CODE_MINUTES = 10; // codes expire after this long

// Codes are strings so a leading zero survives ("012345"); anything but digits is dropped.
export const cleanCode = (text) => String(text ?? "").replace(/\D/g, "").slice(0, CODE_LENGTH);
export const codeComplete = (text) => cleanCode(text).length === CODE_LENGTH && String(text).trim().length === CODE_LENGTH;

// Whole seconds until a resend is allowed (0 = now).
export const resendLeft = (sentAt, now = Date.now()) =>
  sentAt ? Math.max(0, Math.ceil((sentAt + RESEND_SECONDS * 1000 - now) / 1000)) : 0;

// A friendly message for a failed request. `kind` is "verify" (sign-up), "recover" (asking for a reset code),
// "reset" (submitting the new password) or "register" (creating the account with the code).
export function accountError(error, kind) {
  const status = error?.status;
  const text = error?.message || "";
  if (status === 429) return "Too many attempts. Wait a few minutes, then try again.";
  if (status === 403)
    return kind === "recover" || kind === "reset"
      ? "Password recovery isn't available right now. Try again later."
      : "Sign-ups are closed right now. Try again later.";
  if (status === 409) return text || "That trainer name or email address is already registered.";
  // A server that predates email sign-in asks for a trainer name instead.
  if (kind === "login" && status === 400 && /username/i.test(text))
    return "The game server doesn't support email sign-in yet. It needs to be updated.";
  if (status === 400) {
    if (/code/i.test(text) || kind === "reset" || kind === "register")
      return /code/i.test(text) ? "That code is wrong or has expired. Check it, or send a new one." : text || "Check the details and try again.";
    return text || "Check the details and try again.";
  }
  return text || "Something went wrong. Please try again.";
}
