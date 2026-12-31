import fs from "fs";
import path from "path";
import type { NextRequest } from "next/server";
import { getPdfDir } from "./db";

export const MAX_TOTAL_PDF_BYTES = 10 * 1024 * 1024 * 1024; // 10 GB total storage quota

interface RateBucket {
  timestamps: number[];
}

interface LoginLockEntry {
  failures: number[];
  lockedUntil: number;
}

const globalSec = globalThis as unknown as {
  __jurnalRateBuckets?: Map<string, RateBucket>;
  __jurnalLoginLocks?: Map<string, LoginLockEntry>;
};

const rateBuckets: Map<string, RateBucket> = (globalSec.__jurnalRateBuckets ??= new Map());
const loginLocks: Map<string, LoginLockEntry> = (globalSec.__jurnalLoginLocks ??= new Map());

export function getClientIp(req: NextRequest): string {
  const cf = req.headers.get("cf-connecting-ip")?.trim();
  if (cf) return cf;
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  const xff = req.headers.get("x-forwarded-for");
  if (xff) {
    const first = xff.split(",")[0]?.trim();
    if (first) return first;
  }
  return "local";
}

export function checkRateLimit(
  scope: string,
  ip: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const key = `${scope}:${ip}`;

  if (rateBuckets.size > 5000) {
    rateBuckets.forEach((b, k) => {
      const fresh = b.timestamps.filter((t) => now - t < 900_000);
      if (fresh.length === 0) rateBuckets.delete(k);
      else b.timestamps = fresh;
    });
  }

  const bucket = rateBuckets.get(key) || { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((t) => now - t < windowMs);

  if (bucket.timestamps.length >= maxRequests) {
    const oldest = bucket.timestamps[0];
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    rateBuckets.set(key, bucket);
    return { allowed: false, retryAfterSec };
  }

  bucket.timestamps.push(now);
  rateBuckets.set(key, bucket);
  return { allowed: true, retryAfterSec: 0 };
}

const LOGIN_MAX_FAILS = 5;
const LOGIN_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const LOGIN_LOCK_MS = 15 * 60 * 1000; // 15 minutes lockout

export function checkLoginLock(ip: string): { locked: boolean; retryAfterSec: number } {
  const now = Date.now();
  const entry = loginLocks.get(ip);
  if (!entry) return { locked: false, retryAfterSec: 0 };
  if (entry.lockedUntil > now) {
    return {
      locked: true,
      retryAfterSec: Math.max(1, Math.ceil((entry.lockedUntil - now) / 1000)),
    };
  }
  return { locked: false, retryAfterSec: 0 };
}

export function recordLoginFailure(ip: string): { locked: boolean; remainingAttempts: number; retryAfterSec: number } {
  const now = Date.now();
  const entry = loginLocks.get(ip) || { failures: [], lockedUntil: 0 };
  entry.failures = entry.failures.filter((t) => now - t < LOGIN_WINDOW_MS);
  entry.failures.push(now);

  if (entry.failures.length >= LOGIN_MAX_FAILS) {
    entry.lockedUntil = now + LOGIN_LOCK_MS;
    entry.failures = [];
    loginLocks.set(ip, entry);
    return {
      locked: true,
      remainingAttempts: 0,
      retryAfterSec: Math.ceil(LOGIN_LOCK_MS / 1000),
    };
  }

  loginLocks.set(ip, entry);
  return {
    locked: false,
    remainingAttempts: LOGIN_MAX_FAILS - entry.failures.length,
    retryAfterSec: 0,
  };
}

export function clearLoginFailures(ip: string): void {
  loginLocks.delete(ip);
}

export function getRecaptchaSiteKey(): string {
  return (process.env.RECAPTCHA_SITE_KEY || "").trim();
}

export function isRecaptchaConfigured(): boolean {
  return Boolean(getRecaptchaSiteKey() && (process.env.RECAPTCHA_SECRET_KEY || "").trim());
}

export async function verifyRecaptchaToken(
  token: string,
  remoteIp?: string
): Promise<{ valid: boolean; error?: string }> {
  const secret = (process.env.RECAPTCHA_SECRET_KEY || "").trim();
  const siteKey = getRecaptchaSiteKey();
  if (!secret || !siteKey) {
    return {
      valid: false,
      error: "Google reCAPTCHA belum dikonfigurasi di server (.env). Hubungi admin.",
    };
  }

  const cleanToken = (token || "").trim();
  if (!cleanToken) {
    return { valid: false, error: "Harap centang verifikasi Google reCAPTCHA terlebih dahulu." };
  }

  try {
    const params = new URLSearchParams();
    params.set("secret", secret);
    params.set("response", cleanToken);
    if (remoteIp && remoteIp !== "local") {
      params.set("remoteip", remoteIp);
    }

    const res = await fetch("https://www.google.com/recaptcha/api/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: params.toString(),
      cache: "no-store",
    });

    if (!res.ok) {
      return { valid: false, error: "Gagal memverifikasi Google reCAPTCHA. Coba lagi." };
    }

    const data = (await res.json()) as { success?: boolean };
    if (!data.success) {
      return { valid: false, error: "Verifikasi Google reCAPTCHA gagal atau kedaluwarsa. Coba centang ulang." };
    }

    return { valid: true };
  } catch {
    return { valid: false, error: "Tidak dapat menghubungi server verifikasi Google reCAPTCHA." };
  }
}

export function getPdfDirTotalSize(): number {
  const dir = getPdfDir();
  let total = 0;
  try {
    for (const entry of fs.readdirSync(dir)) {
      const full = path.join(dir, entry);
      try {
        const st = fs.statSync(full);
        if (st.isFile()) total += st.size;
      } catch {
        // ignore
      }
    }
  } catch {
    // ignore
  }
  return total;
}
