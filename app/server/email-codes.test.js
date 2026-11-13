import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { migrateAccounts } from "./accounts.js";
import { createEmailCodes } from "./email-codes.js";

test("email codes are purpose-bound, attempt-limited, expiring and single-use", async () => {
  const db = new DatabaseSync(":memory:");
  try {
    migrateAccounts(db);
    let time = 0;
    const sent = [];
    const codes = createEmailCodes(
      db,
      {
        secret: "a".repeat(64),
        send: (...message) => sent.push(message),
      },
      () => time,
    );
    const address = "trainer@example.test";
    const eligible = () => true;
    const success = () => true;
    await codes.issue("verify", address, eligible);
    await codes.issue("verify", address, eligible);
    assert.equal(sent.length, 1);
    const code = sent[0][2];
    assert.match(code, /^[0-9]{6}$/);
    assert.notEqual(
      db.prepare("SELECT digest FROM email_codes").get().digest,
      code,
    );
    assert.equal(codes.redeem("reset", address, code, success), undefined);
    assert.equal(
      codes.redeem("verify", address, code, () => null),
      null,
    );
    assert.equal(codes.redeem("verify", address, code, success), true);
    assert.equal(codes.redeem("verify", address, code, success), undefined);

    await codes.issue("reset", address, eligible);
    const reset = sent[1][2];
    const wrong = reset === "000000" ? "000001" : "000000";
    for (let i = 0; i < 5; i++)
      assert.equal(codes.redeem("reset", address, wrong, success), undefined);
    time = 60_000;
    await codes.issue("reset", address, eligible);
    assert.equal(sent.length, 2);
    assert.equal(codes.redeem("reset", address, reset, success), undefined);
    time = 600_000;
    await codes.issue("reset", address, eligible);
    assert.equal(sent.length, 3);
    time += 600_000;
    assert.equal(
      codes.redeem("reset", address, sent[2][2], success),
      undefined,
    );
  } finally {
    db.close();
  }
});
