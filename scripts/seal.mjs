import { readFile, writeFile, mkdir } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import { importAccessKey, encryptJSON } from "../src/crypto.mjs";
await mkdir("private", { recursive: true });
let value;
try {
  value = (await readFile("private/access-key.txt", "utf8")).trim();
} catch {
  value = "obsh_" + randomBytes(32).toString("base64url");
  await writeFile("private/access-key.txt", value + "\n", { mode: 0o600 });
}
const key = await importAccessKey(value);
const content = JSON.parse(await readFile("private/course.json", "utf8"));
await writeFile(
  "public/course.vault.json",
  JSON.stringify(await encryptJSON(content, key)),
);
console.log(
  `Зашифровано: ${content.topics.length} тем, ${content.questions.length} заданий, ${content.cards.length} карточек. Ключ хранится только в private/access-key.txt.`,
);
