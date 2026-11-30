import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
const tracked = execFileSync(
  "git",
  ["ls-files", "--cached", "--others", "--exclude-standard"],
  { encoding: "utf8" },
)
  .trim()
  .split("\n")
  .filter(Boolean);
const denied = tracked.filter(
  (p) =>
    /^(private|work|attachments)\//.test(p) ||
    /access-key|course\.json$|\.pdf$|\.zip$/i.test(p),
);
if (denied.length)
  throw new Error(
    "Приватные материалы не должны публиковаться: " + denied.join(", "),
  );
for (const file of tracked.filter(
  (p) =>
    /\.(js|jsx|mjs|json|md|yml|html)$/.test(p) &&
    p !== "public/course.vault.json",
)) {
  const content = await readFile(file, "utf8");
  if (/obsh_[A-Za-z0-9_-]{43}/.test(content))
    throw new Error("В публичном файле найден ключ: " + file);
}
const vault = JSON.parse(await readFile("public/course.vault.json", "utf8"));
if (
  vault.version !== 1 ||
  vault.algorithm !== "AES-256-GCM" ||
  !vault.data ||
  !vault.iv
)
  throw new Error("Нет зашифрованного курса.");
console.log("Публичные файлы проверены: ключа и исходных материалов нет.");
