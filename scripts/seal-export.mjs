import { readFile, writeFile } from "node:fs/promises";
import {
  randomBytes,
  createCipheriv,
  publicEncrypt,
  constants,
} from "node:crypto";
const [input, output] = process.argv.slice(2);
if (!input || !output)
  throw new Error(
    "Usage: node scripts/seal-export.mjs input.tar.gz output.sealed.json",
  );
const key = randomBytes(32),
  iv = randomBytes(12);
const cipher = createCipheriv("aes-256-gcm", key, iv);
cipher.setAAD(Buffer.from("obsh-fipi-export-v1"));
const body = Buffer.concat([
  cipher.update(await readFile(input)),
  cipher.final(),
]);
const wrapped = publicEncrypt(
  {
    key: await readFile("scripts/fipi-export-public.pem"),
    oaepHash: "sha256",
    padding: constants.RSA_PKCS1_OAEP_PADDING,
  },
  key,
);
await writeFile(
  output,
  JSON.stringify({
    format: "obsh-fipi-sealed-export",
    version: 1,
    algorithm: "AES-256-GCM+RSA-OAEP-SHA256",
    key: wrapped.toString("base64"),
    iv: iv.toString("base64"),
    tag: cipher.getAuthTag().toString("base64"),
    data: body.toString("base64"),
  }),
);
console.log(
  "Выгрузка зашифрована публичным ключом. Приватный ключ отсутствует в Actions.",
);
