import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { importAccessKey, encryptJSON, decryptJSON } from "../src/crypto.mjs";
const keyText = () => "obsh_" + randomBytes(32).toString("base64url");
test("course and personal progress round-trip without plaintext in the envelope", async () => {
  const key = await importAccessKey(keyText());
  assert.equal(key.extractable, false);
  const source = {
    secret: "личные заметки и содержание курса",
    attempts: [{ at: 1 }],
  };
  const sealed = await encryptJSON(source, key);
  assert.ok(!JSON.stringify(sealed).includes(source.secret));
  assert.deepEqual(await decryptJSON(sealed, key), source);
});
test("each save gets a different IV; a wrong key or altered ciphertext fails closed", async () => {
  const key = await importAccessKey(keyText());
  const a = await encryptJSON({ secret: 1 }, key),
    b = await encryptJSON({ secret: 1 }, key);
  assert.notEqual(a.iv, b.iv);
  await assert.rejects(decryptJSON(a, await importAccessKey(keyText())));
  const tampered = {
    ...a,
    data: (a.data[0] === "A" ? "B" : "A") + a.data.slice(1),
  };
  await assert.rejects(decryptJSON(tampered, key));
});
test("empty and truncated access keys are rejected", async () => {
  await assert.rejects(importAccessKey(""));
  await assert.rejects(importAccessKey("obsh_123"));
});
