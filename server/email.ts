import nodemailer from "nodemailer";
import { ENV } from "./_core/env";

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || "smtp.gmail.com",
  port: parseInt(process.env.SMTP_PORT || "465"),
  secure: process.env.SMTP_SECURE !== "false", // Default to true (SSL)
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
  connectionTimeout: 10000,
  greetingTimeout: 10000,
  socketTimeout: 10000,
});

// Verify SMTP connection on startup
transporter.verify((error, success) => {
  if (error) {
    console.error("[Email] SMTP connection error:", error);
  } else {
    console.log("[Email] SMTP server is ready to take our messages");
  }
});

export async function sendVerificationCode(email: string, code: string) {
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
    console.error("[Email] SMTP configuration is missing.");
    throw new Error("서버의 메일 설정이 완료되지 않았습니다. 관리자에게 문의해 주세요.");
  }
  const mailOptions = {
    from: `"HUFS Global Community" <${process.env.SMTP_USER}>`,
    to: email,
    subject: "[HUFS] 이메일 인증 번호 안내",
    html: `
      <div style="font-family: sans-serif; max-width: 500px; margin: 0 auto; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
        <h2 style="color: #004a95; text-align: center;">이메일 인증</h2>
        <p>안녕하세요. HUFS Global Community입니다.</p>
        <p>아래의 인증 번호를 입력하여 학교 이메일 인증을 완료해 주세요.</p>
        <div style="background: #f4f7f6; padding: 20px; text-align: center; font-size: 32px; font-weight: bold; letter-spacing: 5px; color: #004a95; margin: 20px 0;">
          ${code}
        </div>
        <p style="font-size: 13px; color: #666;">* 이 인증 번호는 5분 동안 유효합니다.</p>
        <p style="font-size: 13px; color: #666;">본인이 요청하지 않은 경우 이 이메일을 무시하셔도 됩니다.</p>
      </div>
    `,
  };

  try {
    await transporter.sendMail(mailOptions);
    console.log(`[Email] Verification code sent to ${email}`);
  } catch (error) {
    console.error("[Email] Failed to send email:", error);
    throw new Error("이메일 발송에 실패했습니다.");
  }
}
