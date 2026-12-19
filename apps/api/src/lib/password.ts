import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

const prefix = "$scrypt$ln=16,r=8,p=2$";
function derive(plain: string, salt: Buffer) {
  // The default 32 MiB limit is below the memory cost of these parameters.
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(plain, salt, 64, { N: 2 ** 16, r: 8, p: 2, maxmem: 128 * 1024 * 1024 }, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}

export async function hashPassword(plain: string) {
  const salt = randomBytes(16);
  const key = await derive(plain, salt);
  return prefix + salt.toString("base64") + "$" + key.toString("base64");
}

export async function verifyPassword(plain: string, stored: string) {
  if (typeof stored !== "string" || !stored.startsWith(prefix)) return false;
  const fields = stored.slice(prefix.length).split("$");
  const [saltText, keyText] = fields;
  if (fields.length !== 2 || !saltText || !keyText) return false;
  const salt = Buffer.from(saltText, "base64");
  const key = Buffer.from(keyText, "base64");
  // Node's decoder silently ignores some invalid characters.
  if (
    salt.length !== 16 ||
    key.length !== 64 ||
    salt.toString("base64") !== saltText ||
    key.toString("base64") !== keyText
  )
    return false;
  return timingSafeEqual(await derive(plain, salt), key);
}

// Start once when the first app is created, so unknown accounts also cost one verification.
let dummy: Promise<string> | undefined;
export function DUMMY_HASH() {
  return (dummy ??= hashPassword(randomBytes(32).toString("hex")));
}
