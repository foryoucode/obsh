const encoder = new TextEncoder();
const decoder = new TextDecoder();
export function toBase64(bytes) {
  let s = "";
  for (const byte of bytes) s += String.fromCharCode(byte);
  return btoa(s);
}
export function fromBase64(value) {
  return Uint8Array.from(atob(value), (c) => c.charCodeAt(0));
}
export async function importAccessKey(value) {
  const normalized = value
    .trim()
    .replace(/^obsh_/, "")
    .replace(/-/g, "+")
    .replace(/_/g, "/");
  let bytes;
  try {
    bytes = fromBase64(normalized);
  } catch {
    throw new Error("Проверь личный ключ: он начинается с obsh_.");
  }
  if (bytes.length !== 32)
    throw new Error("Проверь личный ключ: он начинается с obsh_.");
  return crypto.subtle.importKey("raw", bytes, { name: "AES-GCM" }, false, [
    "encrypt",
    "decrypt",
  ]);
}
export async function encryptJSON(data, key) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const body = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: encoder.encode("obsh-v1") },
    key,
    encoder.encode(JSON.stringify(data)),
  );
  return {
    version: 1,
    algorithm: "AES-256-GCM",
    iv: toBase64(iv),
    data: toBase64(new Uint8Array(body)),
  };
}
export async function decryptJSON(envelope, key) {
  if (envelope?.version !== 1 || envelope.algorithm !== "AES-256-GCM")
    throw new Error("Неподдерживаемая версия файла.");
  const data = await crypto.subtle.decrypt(
    {
      name: "AES-GCM",
      iv: fromBase64(envelope.iv),
      additionalData: encoder.encode("obsh-v1"),
    },
    key,
    fromBase64(envelope.data),
  );
  return JSON.parse(decoder.decode(data));
}
export async function encryptBytes(bytes, key) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const body = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: encoder.encode("obsh-file-v1") },
    key,
    bytes,
  );
  return {
    version: 1,
    algorithm: "AES-256-GCM",
    iv: toBase64(iv),
    data: toBase64(new Uint8Array(body)),
    kind: "file",
  };
}
export async function decryptBytes(envelope, key) {
  if (
    envelope?.version !== 1 ||
    envelope.algorithm !== "AES-256-GCM" ||
    envelope.kind !== "file"
  )
    throw new Error("Неподдерживаемый формат материала.");
  return crypto.subtle.decrypt(
    {
      name: "AES-GCM",
      iv: fromBase64(envelope.iv),
      additionalData: encoder.encode("obsh-file-v1"),
    },
    key,
    fromBase64(envelope.data),
  );
}
async function keyDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("obsh-device", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("keys");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
export async function deviceKey(action, key) {
  const db = await keyDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(
        "keys",
        action === "get" ? "readonly" : "readwrite",
      );
      const store = tx.objectStore("keys");
      const req =
        action === "get"
          ? store.get("course")
          : action === "set"
            ? store.put(key, "course")
            : store.delete("course");
      let value;
      req.onsuccess = () => {
        value = req.result;
      };
      tx.oncomplete = () => resolve(value);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
