import { readFile, writeFile, mkdir } from "node:fs/promises";
import { decryptJSON, importAccessKey } from "../src/crypto.mjs";
const secret = (await readFile("private/access-key.txt", "utf8")).trim();
const data = await decryptJSON(
  JSON.parse(await readFile("public/course.vault.json", "utf8")),
  await importAccessKey(secret),
);
await mkdir("private", { recursive: true });
await writeFile("private/course.json", JSON.stringify(data, null, 2), {
  mode: 0o600,
});
console.log("Курс расшифрован только в игнорируемую Git папку private/.");
