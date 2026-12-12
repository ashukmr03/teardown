import { pbkdf2Sync, randomBytes, timingSafeEqual, createHmac } from "node:crypto";
export const hashPassword = (pw) => { const salt = randomBytes(16).toString("hex"); return `${salt}:${pbkdf2Sync(pw, salt, 100000, 32, "sha256").toString("hex")}`; };
export function verifyPassword(pw, stored) {
  if (typeof pw !== "string" || typeof stored !== "string") return false;
  const legacy = !stored.includes(":");
  const parts = stored.split(legacy ? "." : ":");
  if (parts.length !== 2 || !parts[0] || !parts[1]) return false;
  const encoding = legacy ? "base64url" : "hex";
  const salt = legacy ? Buffer.from(parts[0], encoding) : parts[0];
  const expected = Buffer.from(parts[1], encoding);
  const actual = pbkdf2Sync(pw, salt, 100000, 32, "sha256");
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
const sign = (v) => createHmac("sha256", process.env.SESSION_SECRET).update(v).digest("hex");
export const makeSession = (userId) => { const exp = Date.now() + 30 * 864e5; const v = `${userId}.${exp}`; return `${v}.${sign(v)}`; };
export function readSession(token) {
  if (!token) return null; const [id, exp, sig] = token.split(".");
  if (!sig || sign(`${id}.${exp}`) !== sig || Number(exp) < Date.now()) return null; return id;
}
export const cookieOpts = { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 30 * 864e5 };
export function requireAuth(req, res, next) {
  const id = readSession(req.cookies.td_session);
  if (!id) return res.status(401).json({ error: "Sign in first" });
  req.userId = id; next();
}
