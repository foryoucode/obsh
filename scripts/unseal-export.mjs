import { readFile, writeFile } from "node:fs/promises";
import { createDecipheriv, privateDecrypt, constants } from "node:crypto";
const [input, output] = process.argv.slice(2);
if (!input || !output)
  throw new Error(
    "Usage: node scripts/unseal-export.mjs sealed.json output.tar.gz",
  );
const v = JSON.parse(await readFile(input, "utf8"));
if (v.format !== "obsh-fipi-sealed-export" || v.version !== 1)
  throw new Error("Неподдерживаемый формат.");
const key = privateDecrypt(
  {
    key: await readFile("private/fipi-export-private.pem"),
    oaepHash: "sha256",
    padding: constants.RSA_PKCS1_OAEP_PADDING,
  },
  Buffer.from(v.key, "base64"),
);
const decipher = createDecipheriv(
  "aes-256-gcm",
  key,
  Buffer.from(v.iv, "base64"),
);
decipher.setAAD(Buffer.from("obsh-fipi-export-v1"));
decipher.setAuthTag(Buffer.from(v.tag, "base64"));
await writeFile(
  output,
  Buffer.concat([
    decipher.update(Buffer.from(v.data, "base64")),
    decipher.final(),
  ]),
  { mode: 0o600 },
);
console.log("Выгрузка расшифрована в локальный файл.");
