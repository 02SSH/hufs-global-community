import { describe, it, expect } from "vitest";
import {
  HUFS_DOMAIN,
  MAX_ATTEMPTS,
  CODE_TTL_MS,
  generateCode,
  hashCode,
  normalizeSchoolEmail,
  verifyCodeHash,
} from "./email";

describe("email.ts — 도메인 검증", () => {
  it("@hufs.ac.kr 이메일은 정규화되어 반환된다", () => {
    expect(normalizeSchoolEmail("Kim@hufs.ac.kr")).toBe("kim@hufs.ac.kr");
    expect(normalizeSchoolEmail("  test@HUFS.AC.KR  ")).toBe("test@hufs.ac.kr");
  });

  it("도메인 미일치는 null", () => {
    expect(normalizeSchoolEmail("kim@gmail.com")).toBeNull();
    expect(normalizeSchoolEmail("kim@hufs.com")).toBeNull();
    // 서브도메인은 @hufs.ac.kr 로 정확히 끝나지 않으므로 거부 (의도된 엄격 검증)
    expect(normalizeSchoolEmail("kim@sub.hufs.ac.kr")).toBeNull();
  });

  it("형식이 잘못된 이메일은 null", () => {
    expect(normalizeSchoolEmail("")).toBeNull();
    expect(normalizeSchoolEmail("not-an-email")).toBeNull();
    expect(normalizeSchoolEmail("@hufs.ac.kr")).toBeNull();
    expect(normalizeSchoolEmail("foo bar@hufs.ac.kr")).toBeNull();
  });

  it("상수가 변경되면 사용자에게 영향이 큰 값들이므로 명시 검증", () => {
    expect(HUFS_DOMAIN).toBe("@hufs.ac.kr");
    // 팀원 변경: 5 → 10 으로 완화 (보안 정책 재검토 필요 — 별도 PR)
    expect(MAX_ATTEMPTS).toBe(10);
    expect(CODE_TTL_MS).toBe(5 * 60_000);
  });
});

describe("email.ts — 코드 생성 / 해시 / 비교", () => {
  it("generateCode 는 정확히 6자리 숫자", () => {
    for (let i = 0; i < 50; i++) {
      const c = generateCode();
      expect(c).toMatch(/^\d{6}$/);
    }
  });

  it("hashCode 는 같은 입력에 같은 결과 (deterministic)", () => {
    expect(hashCode("123456")).toBe(hashCode("123456"));
    expect(hashCode("123456")).not.toBe(hashCode("123457"));
  });

  it("hashCode 는 SHA-256 hex(64자)", () => {
    const h = hashCode("test");
    expect(h).toMatch(/^[0-9a-f]{64}$/);
  });

  it("verifyCodeHash 는 평문과 해시를 안전 비교", () => {
    const plain = "987654";
    const stored = hashCode(plain);
    expect(verifyCodeHash(plain, stored)).toBe(true);
    expect(verifyCodeHash("987655", stored)).toBe(false);
    expect(verifyCodeHash("", stored)).toBe(false);
  });

  it("verifyCodeHash 는 잘못된 형식의 stored 도 안전하게 false", () => {
    expect(verifyCodeHash("123456", "not-hex")).toBe(false);
    expect(verifyCodeHash("123456", "")).toBe(false);
  });
});
