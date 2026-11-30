import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { mkdtemp, writeFile, mkdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
test("remote collection is encrypted without sending its private key to the runner", async () => {
  const dir = await mkdtemp(join(tmpdir(), "obsh-export-"));
  try {
    await mkdir(join(dir, "scripts"));
    await mkdir(join(dir, "private"));
    const pair = generateKeyPairSync("rsa", {
      modulusLength: 2048,
      publicKeyEncoding: { type: "spki", format: "pem" },
      privateKeyEncoding: { type: "pkcs8", format: "pem" },
    });
    await writeFile(
      join(dir, "scripts/fipi-export-public.pem"),
      pair.publicKey,
    );
    await writeFile(
      join(dir, "private/fipi-export-private.pem"),
      pair.privateKey,
      { mode: 0o600 },
    );
    await writeFile(join(dir, "input.bin"), "synthetic-private-export");
    const seal = spawnSync(
      process.execPath,
      [resolve("scripts/seal-export.mjs"), "input.bin", "sealed.json"],
      { cwd: dir, encoding: "utf8" },
    );
    assert.equal(seal.status, 0, seal.stderr);
    const envelope = JSON.parse(
      await readFile(join(dir, "sealed.json"), "utf8"),
    );
    assert.ok(!JSON.stringify(envelope).includes("synthetic-private-export"));
    const unseal = spawnSync(
      process.execPath,
      [resolve("scripts/unseal-export.mjs"), "sealed.json", "result.bin"],
      { cwd: dir, encoding: "utf8" },
    );
    assert.equal(unseal.status, 0, unseal.stderr);
    assert.equal(
      await readFile(join(dir, "result.bin"), "utf8"),
      "synthetic-private-export",
    );
    envelope.data =
      (envelope.data[0] === "A" ? "B" : "A") + envelope.data.slice(1);
    await writeFile(join(dir, "tampered.json"), JSON.stringify(envelope));
    const broken = spawnSync(
      process.execPath,
      [resolve("scripts/unseal-export.mjs"), "tampered.json", "bad.bin"],
      { cwd: dir, encoding: "utf8" },
    );
    assert.notEqual(broken.status, 0);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
