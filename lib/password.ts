import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

// scrypt turns a password into a scrambled string that is slow to guess
function scramble(password: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scrypt(password, salt, 64, (err, key) => (err ? reject(err) : resolve(key)))
  );
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex"); // random extra bit, different for everyone
  const key = await scramble(password, salt);
  return `${salt}:${key.toString("hex")}`;
}

export async function checkPassword(password: string, saved: string) {
  const [salt, hash] = saved.split(":");
  if (!salt || !hash) return false;
  const key = await scramble(password, salt);
  return timingSafeEqual(key, Buffer.from(hash, "hex"));
}