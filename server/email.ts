import nodemailer from "nodemailer";
import dotenv from "dotenv";
import dns from "dns";
dotenv.config();

// IPv6 연결 불가 환경(Render 등)을 위해 IPv4 우선순위 설정
if (typeof dns.setDefaultResultOrder === 'function') {
  dns.setDefaultResultOrder('ipv4first');
}

import { ENV } from "./_core/env";

const transporter = nodemailer.createTransport({
  host: ENV.smtp.host,
  port: ENV.smtp.port,
  secure: ENV.smtp.secure,
  auth: {
    user: ENV.smtp.user,
    pass: ENV.smtp.pass,
  },
  tls: {
    rejectUnauthorized: false,
  },
  family: 4, // IPv4 강제 사용 (ENETUNREACH 에러 해결)
  connectionTimeout: 15000,
  greetingTimeout: 15000,
  socketTimeout: 15000,
});

// Verify SMTP connection on startup with more detail
transporter.verify((error, success) => {
  if (error) {
    console.error("[Email] SMTP connection error detail:", {
      code: error.code,
      command: error.command,
      message: error.message,
      host: ENV.smtp.host,
      port: ENV.smtp.port,
      user: ENV.smtp.user ? "Present" : "Missing"
    });
  } else {
    console.log("[Email] SMTP server is ready to take our messages");
  }
});

export async function sendVerificationCode(email: string, code: string) {
  if (!ENV.smtp.user || !ENV.smtp.pass) {
    console.error("[Email] SMTP configuration is missing in ENV.");
    throw new Error("서버의 메일 설정이 완료되지 않았습니다. 관리자에게 문의해 주세요.");
  }
  const mailOptions = {
    from: ENV.smtp.user,
    to: email,
    replyTo: ENV.smtp.user,
    subject: "[HUFS] 이메일 인증 번호 안내",
    html: `
      <div style="font-family: 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif; max-width: 540px; margin: 0 auto; padding: 40px 20px; border: 1px solid #f0f0f0; border-radius: 16px;">
        <div style="text-align: center; margin-bottom: 30px;">
          <h1 style="color: #004a95; margin: 0; font-size: 24px; font-weight: 800;">HUFS Global Community</h1>
          <p style="color: #666; margin-top: 8px;">학교 구성원 인증을 위한 번호입니다.</p>
        </div>
        
        <div style="background: #f8fafc; padding: 30px; text-align: center; border-radius: 12px; margin: 20px 0;">
          <p style="margin: 0 0 16px 0; color: #475569; font-size: 14px;">아래의 6자리 인증 번호를 입력해 주세요.</p>
          <div style="font-size: 40px; font-weight: 800; letter-spacing: 8px; color: #004a95;">
            ${code}
          </div>
        </div>
        
        <div style="color: #94a3b8; font-size: 13px; line-height: 1.6;">
          <p style="margin: 0;">* 이 인증 번호는 발송 후 5분 동안만 유효합니다.</p>
          <p style="margin: 4px 0 0 0;">* 본인이 요청하지 않은 경우 이 메일을 안전하게 무시하셔도 됩니다.</p>
        </div>
        
        <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #f0f0f0; text-align: center;">
          <p style="color: #cbd5e1; font-size: 12px; margin: 0;">© HUFS Global Community. All rights reserved.</p>
        </div>
      </div>
    `,
  };

  try {
    // 20초 후 강제 타임아웃되는 프로미스와 경쟁
    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error("메일 서버 응답 시간을 초과했습니다. (20s)")), 20000)
    );

    await Promise.race([
      transporter.sendMail(mailOptions),
      timeoutPromise
    ]);
    
    console.log(`[Email] Verification code sent to ${email}`);
  } catch (error: any) {
    console.error("[Email] Failed to send email:", error);
    throw new Error(`이메일 발송 실패: ${error.message}`);
  }
}

// ─── Test Block (Run with: npx tsx server/email.ts) ──────────────────────────
if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith("email.ts")) {
  const testEmail = process.env.SMTP_USER;
  if (!testEmail) {
    console.error("❌ SMTP_USER 환경 변수가 설정되지 않았습니다. .env 파일을 확인해 주세요.");
  } else {
    console.log(`[Test] Sending test email to ${testEmail}...`);
    sendVerificationCode(testEmail, "123456")
      .then(() => console.log("✅ 테스트 메일 발송 성공! 보낸 편지함을 확인해 보세요."))
      .catch((err) => console.error("❌ 테스트 메일 발송 실패:", err.message));
  }
}
