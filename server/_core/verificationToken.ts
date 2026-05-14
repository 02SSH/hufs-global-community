/**
 * 검증 토큰 — 이메일 인증 통과와 회원가입 완료 사이를 잇는 1회용 증거.
 *
 *   verifyEmailCode 성공 시:  issue(...)  → JWT 발급 + verificationTokens INSERT
 *   completeRegistration 시:  verify(...) → JWT 검증 + DB row 조회 + consume()
 *
 * 1회용 보장 메커니즘
 *   1. JWT exp (30분) — 만료된 토큰 자동 거부
 *   2. payload type="school_email_verification" — 다른 JWT 와 혼동 방지
 *   3. DB verificationTokens.consumedAt — 같은 jti 두 번 사용 차단
 *   4. payload.userId vs ctx.user.id — 다른 사용자가 훔쳐 사용 차단
 */

import crypto from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import { getJwtSecret } from "./env";

export const VERIFICATION_TOKEN_TTL_MS = 30 * 60_000; // 30분
export const VERIFICATION_TOKEN_TYPE = "school_email_verification" as const;

const getSecret = () => getJwtSecret();

export type VerificationTokenPayload = {
  type: typeof VERIFICATION_TOKEN_TYPE;
  jti: string;
  sub: string;            // userId 문자열
  email: string;
  verificationId: number;
  iat: number;
  exp: number;
};

/** 32자 hex jti */
export function generateJti(): string {
  return crypto.randomBytes(16).toString("hex");
}

/**
 * 검증 토큰 발급. jti 는 호출자가 미리 생성해 DB row 와 동기화한다.
 * (DB INSERT 와 JWT 발급 사이에 같은 jti 가 흘러야 1회용 보장이 성립)
 */
export async function signVerificationToken(input: {
  jti: string;
  userId: number;
  email: string;
  verificationId: number;
  ttlMs?: number;
}): Promise<string> {
  const ttlMs = input.ttlMs ?? VERIFICATION_TOKEN_TTL_MS;
  const now = Math.floor(Date.now() / 1000);
  return new SignJWT({
    type: VERIFICATION_TOKEN_TYPE,
    email: input.email,
    verificationId: input.verificationId,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(input.userId))
    .setJti(input.jti)
    .setIssuedAt(now)
    .setExpirationTime(now + Math.floor(ttlMs / 1000))
    .sign(getSecret());
}

/**
 * 검증 토큰 해석. 서명·만료·type 만 검증한다.
 * DB consumedAt / userId 일치는 호출자가 별도로 검사한다.
 */
export async function verifyVerificationToken(
  token: string
): Promise<VerificationTokenPayload> {
  const { payload } = await jwtVerify(token, getSecret());
  if (payload.type !== VERIFICATION_TOKEN_TYPE) {
    throw new Error("Invalid token type");
  }
  if (typeof payload.sub !== "string") throw new Error("Missing sub");
  if (typeof payload.jti !== "string") throw new Error("Missing jti");
  if (typeof payload.email !== "string") throw new Error("Missing email");
  if (typeof payload.verificationId !== "number")
    throw new Error("Missing verificationId");
  return payload as VerificationTokenPayload;
}
