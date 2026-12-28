import test from "node:test";
import assert from "node:assert/strict";
import { cleanCode, codeComplete, resendLeft, accountError, CODE_LENGTH, RESEND_SECONDS } from "../src/account-codes.js";

test("codes stay strings: leading zeros survive and only six digits are kept", () => {
  assert.equal(cleanCode("012345"), "012345");
  assert.equal(cleanCode("01 23-45 99"), "012345");
  assert.equal(cleanCode(null), "");
  assert.equal(typeof cleanCode("000001"), "string");
  assert.ok(codeComplete("000123"));
  assert.ok(!codeComplete("1234"));
  assert.equal(CODE_LENGTH, 6);
});

test("a new code can be requested only after 60 seconds", () => {
  const t = 1_000_000;
  assert.equal(resendLeft(0, t), 0);
  assert.equal(resendLeft(t, t), RESEND_SECONDS);
  assert.equal(resendLeft(t, t + 59_000), 1);
  assert.equal(resendLeft(t, t + 60_000), 0);
});

test("each failure gets a clear message", () => {
  const err = (status, message = "") => Object.assign(Error(message), { status });
  assert.match(accountError(err(400, "Invalid or expired code."), "register"), /wrong or has expired/);
  assert.match(accountError(err(400, "Invalid or expired code."), "reset"), /wrong or has expired/);
  assert.match(accountError(err(400, "Enter a valid email address."), "verify"), /valid email/);
  assert.match(accountError(err(409, "That trainer name is taken."), "register"), /trainer name is taken/);
  assert.match(accountError(err(403), "verify"), /closed/);
  assert.match(accountError(err(403), "recover"), /recovery/);
  assert.match(accountError(err(429), "verify"), /Too many/);
  assert.match(accountError(err(400, "Use a 3–24 character username and a password of 10–128 characters."), "login"), /doesn't support email sign-in/);
  assert.match(accountError(Error("Can't reach the server."), "verify"), /reach the server/);
});
