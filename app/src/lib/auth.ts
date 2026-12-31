import crypto from "crypto";
import { cookies } from "next/headers";
import { verifyDbAdminUser } from "./db";

const COOKIE_NAME = "jurnal_admin_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

function getSecret(): string {
  return process.env.SESSION_SECRET || "jurnal-kelas-local-fallback-secret-change-me";
}

function getAdminUsernameConfig(): string {
  return (process.env.ADMIN_USERNAME || "admin").trim();
}

function getAdminPassword(): string {
  return process.env.ADMIN_PASSWORD || "admin123";
}

function safeEqual(aStr: string, bStr: string): boolean {
  const a = Buffer.from(aStr, "utf8");
  const b = Buffer.from(bStr, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function verifyAdminCredentials(username: string, password: string): Promise<boolean> {
  if (await verifyDbAdminUser(username, password)) {
    return true;
  }
  const userOk = safeEqual(username.trim().toLowerCase(), getAdminUsernameConfig().toLowerCase());
  const passOk = safeEqual(password, getAdminPassword());
  return userOk && passOk;
}

export function createSessionToken(username?: string): string {
  const user = (username || getAdminUsernameConfig()).replace(/:/g, "");
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const payload = `admin:${user}:${exp}`;
  const sig = crypto.createHmac("sha256", getSecret()).update(payload).digest("hex");
  return `${payload}:${sig}`;
}

export function parseSessionToken(token: string | undefined): { valid: boolean; username: string | null } {
  if (!token) return { valid: false, username: null };
  const parts = token.split(":");
  if (parts.length !== 4) return { valid: false, username: null };
  const [role, user, expStr, sig] = parts;
  if (role !== "admin" || !user) return { valid: false, username: null };
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) {
    return { valid: false, username: null };
  }

  const expectedSig = crypto
    .createHmac("sha256", getSecret())
    .update(`${role}:${user}:${expStr}`)
    .digest("hex");
  if (!safeEqual(sig, expectedSig)) return { valid: false, username: null };
  return { valid: true, username: user };
}

export function verifySessionToken(token: string | undefined): boolean {
  return parseSessionToken(token).valid;
}

export function getAdminSession(): { authenticated: boolean; username: string | null } {
  const store = cookies();
  const token = store.get(COOKIE_NAME)?.value;
  const parsed = parseSessionToken(token);
  return { authenticated: parsed.valid, username: parsed.username };
}

export function isAdminAuthenticated(): boolean {
  return getAdminSession().authenticated;
}

export function setAdminSessionCookie(username?: string): void {
  const token = createSessionToken(username);
  cookies().set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export function clearAdminSessionCookie(): void {
  cookies().set(COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}
