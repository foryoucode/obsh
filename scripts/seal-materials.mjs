import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import { importAccessKey, encryptBytes } from "../src/crypto.mjs";
const key = await importAccessKey(
  (await readFile("private/access-key.txt", "utf8")).trim(),
);
const list = JSON.parse(await readFile("private/material-files.json", "utf8"));
for (const item of list) {
  if (!/^materials\/[a-z0-9-]+\.vault\.json$/.test(item.target))
    throw new Error("Некорректный путь материала");
  await mkdir(dirname("public/" + item.target), { recursive: true });
  const envelope = await encryptBytes(await readFile(item.source), key);
  await writeFile("public/" + item.target, JSON.stringify(envelope));
}
console.log("Зашифровано документов: " + list.length);
