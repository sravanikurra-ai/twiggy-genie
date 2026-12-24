import { test } from "node:test";
import assert from "node:assert/strict";
import { checkPassword, hashPassword } from "../lib/password";

test("the right password passes and a wrong one fails", async () => {
  const saved = await hashPassword("correct horse");
  assert.equal(await checkPassword("correct horse", saved), true);
  assert.equal(await checkPassword("wrong horse", saved), false);
});

test("the same password gives a different result each time (salt)", async () => {
  assert.notEqual(await hashPassword("same"), await hashPassword("same"));
});

test("the saved text never contains the password", async () => {
  assert.ok(!(await hashPassword("secret123")).includes("secret123"));
});

test("a damaged saved value is simply rejected", async () => {
  assert.equal(await checkPassword("anything", "not-a-valid-value"), false);
});