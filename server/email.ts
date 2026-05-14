/**
 * 학교 이메일 인증 — 코드 생성 / 해시 저장 / 발송 / 검증
 *
 * 보안 정책 (0005_auth_redesign 기준)
 *   - 도메인 강제: @hufs.ac.kr (대소문자 무시)
 *   - 6자리 숫자 코드, SHA-256 해시로 DB 저장 (평문 미저장)
 *   - 만료: 5분
 *   - attempts: 최대 5회 (초과 시 VERIFICATION_ATTEMPTS_EXCEEDED)
 *   - 1회용: consumedAt 마킹 후 같은 row 재사용 불가
 *   - 동일 사용자가 새 코드 요청 시 이전 미사용 row 는 별도 정리 없이 자연 만료
 */

import crypto from "node:crypto";
import dns from "node:dns";
import nodemailer, { Transporter } from "nodemailer";
import type SMTPTransport from "nodemailer/lib/smtp-transport";
import { ENV, isSmtpConfigured } from "./_core/env";

// ─────────────────────────────────────────────────────────────────────────────
// 상수 — 변경 시 README/문서 동기화 필요
// ─────────────────────────────────────────────────────────────────────────────

export const HUFS_DOMAIN = "@hufs.ac.kr";
export const CODE_TTL_MS = 5 * 60_000; // 5분
export const MAX_ATTEMPTS = 5;

// ─────────────────────────────────────────────────────────────────────────────
// 도메인 검증 — 가입 흐름의 첫 번째 게이트
// ─────────────────────────────────────────────────────────────────────────────

/** 학교 이메일 도메인이 맞으면 정규화된 이메일을 반환, 아니면 null */
export function normalizeSchoolEmail(raw: string): string | null {
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return null;
  // 매우 단순한 형태 검증: local@hufs.ac.kr
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return null;
  if (!trimmed.endsWith(HUFS_DOMAIN)) return null;
  return trimmed;
}

// ─────────────────────────────────────────────────────────────────────────────
// 코드 생성 / 해시
// ─────────────────────────────────────────────────────────────────────────────

/** 암호학적으로 안전한 6자리 숫자 코드 */
export function generateCode(): string {
  // crypto.randomInt 는 균등 분포 보장 (Math.random 대비)
  const n = crypto.randomInt(0, 1_000_000);
  return n.toString().padStart(6, "0");
}

/** 코드의 SHA-256 해시 (hex) */
export function hashCode(code: string): string {
  return crypto.createHash("sha256").update(code).digest("hex");
}

/** 평문 비교 대신 해시 비교 (타이밍 안전) */
export function verifyCodeHash(plain: string, stored: string): boolean {
  const a = Buffer.from(hashCode(plain), "hex");
  const b = Buffer.from(stored, "hex");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

// ─────────────────────────────────────────────────────────────────────────────
// SMTP transporter — 한 번 만들고 재사용
// ─────────────────────────────────────────────────────────────────────────────

let _transporter: Transporter | null = null;

function getTransporter(): Transporter | null {
  if (_transporter) return _transporter;
  if (!isSmtpConfigured()) return null;

  const options: SMTPTransport.Options = {
    host: ENV.smtpHost,
    port: ENV.smtpPort,
    secure: ENV.smtpSecure,
    auth: { user: ENV.smtpUser, pass: ENV.smtpPass },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
    // DNS 룩업 단계에서 IPv4만 사용하도록 강제 (Render IPv6 이슈 해결)
    lookup: (hostname, opts, callback) => {
      dns.lookup(hostname, { family: 4 }, callback);
    },
  };
  _transporter = nodemailer.createTransport(options);
  return _transporter;
}

/** SMTP 상태 조회 — 관리자 디버깅용 */
export async function getSmtpStatus(): Promise<{
  configured: boolean;
  ready: boolean;
  error?: string;
}> {
  if (!isSmtpConfigured()) return { configured: false, ready: false };
  const t = getTransporter();
  if (!t) return { configured: true, ready: false };
  try {
    await t.verify();
    return { configured: true, ready: true };
  } catch (e) {
    return { configured: true, ready: false, error: (e as Error).message };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 발송
// ─────────────────────────────────────────────────────────────────────────────

/**
 * 인증 코드 메일 발송. SMTP 미설정 시 콘솔에 출력하고 끝낸다(개발 환경).
 * 발송 실패는 throw — 호출자가 적절히 처리.
 */
export async function sendVerificationEmail(
  to: string,
  code: string
): Promise<void> {
  const ttlMinutes = Math.floor(CODE_TTL_MS / 60_000);
  const subject = "[HUFSquare] 학교 이메일 인증 코드";
  const text = [
    "안녕하세요, HUFSquare 입니다.",
    "",
    "회원가입 인증 코드는 아래와 같습니다.",
    "",
    `    인증 코드: ${code}`,
    "",
    `이 코드는 ${ttlMinutes}분 동안 유효합니다.`,
    "본인이 요청하지 않았다면 이 메일을 무시하세요.",
    "",
    "— HUFSquare 운영팀",
  ].join("\n");

  const transporter = getTransporter();
  if (!transporter) {
    // 개발 환경 폴백: 콘솔에 그대로 출력
    console.warn(
      `[email] SMTP 미설정 — 콘솔 모드로 발송. to=${to}, code=${code}`
    );
    return;
  }

  await transporter.sendMail({
    from: ENV.smtpFrom,
    to,
    subject,
    text,
  });
}
