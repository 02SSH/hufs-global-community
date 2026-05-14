import { describe, it, expect, beforeAll } from "vitest";
import { SignJWT } from "jose";
import {
  VERIFICATION_TOKEN_TTL_MS,
  generateJti,
  signVerificationToken,
  verifyVerificationToken,
} from "./_core/verificationToken";

beforeAll(() => {
  // 테스트 안에서 dev 폴백 사용을 막기 위해 명시
  process.env.JWT_SECRET = "test_secret_for_verification_token_tests";
});

const SECRET = () =>
  new TextEncoder().encode(process.env.JWT_SECRET as string);

describe("verificationToken.ts — JWT 발급/검증", () => {
  it("생성한 토큰을 verify 하면 payload 가 정확히 돌아온다", async () => {
    const jti = generateJti();
    const tok = await signVerificationToken({
      jti,
      userId: 42,
      email: "kim@hufs.ac.kr",
      verificationId: 7,
    });
    const payload = await verifyVerificationToken(tok);
    expect(payload.jti).toBe(jti);
    expect(payload.sub).toBe("42");
    expect(payload.email).toBe("kim@hufs.ac.kr");
    expect(payload.verificationId).toBe(7);
    expect(payload.type).toBe("school_email_verification");
  });

  it("generateJti 는 32자 hex 이고 매번 다르다", () => {
    const a = generateJti();
    const b = generateJti();
    expect(a).toMatch(/^[0-9a-f]{32}$/);
    expect(a).not.toBe(b);
  });

  it("만료된 토큰은 verify 에서 throw", async () => {
    const expired = await signVerificationToken({
      jti: generateJti(),
      userId: 1,
      email: "kim@hufs.ac.kr",
      verificationId: 1,
      ttlMs: -1000, // 음수 TTL → 이미 만료
    });
    await expect(verifyVerificationToken(expired)).rejects.toThrow();
  });

  it("서명이 다른 토큰은 verify 에서 throw", async () => {
    // 다른 시크릿으로 직접 서명
    const evil = await new SignJWT({
      type: "school_email_verification",
      email: "kim@hufs.ac.kr",
      verificationId: 1,
    })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject("1")
      .setJti("abcd")
      .setIssuedAt()
      .setExpirationTime(Math.floor(Date.now() / 1000) + 600)
      .sign(new TextEncoder().encode("WRONG_SECRET"));

    await expect(verifyVerificationToken(evil)).rejects.toThrow();
  });

  it("type 이 다른 토큰은 verify 에서 throw (재사용 방지)", async () => {
    const wrongType = await new SignJWT({
      type: "session",
      email: "kim@hufs.ac.kr",
      verificationId: 1,
    })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject("1")
      .setJti("abcd")
      .setIssuedAt()
      .setExpirationTime(Math.floor(Date.now() / 1000) + 600)
      .sign(SECRET());

    await expect(verifyVerificationToken(wrongType)).rejects.toThrow();
  });

  it("VERIFICATION_TOKEN_TTL_MS 가 30분으로 고정되어 있다", () => {
    expect(VERIFICATION_TOKEN_TTL_MS).toBe(30 * 60_000);
  });
});
