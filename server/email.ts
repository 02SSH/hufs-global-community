import nodemailer from "nodemailer";
import dotenv from "dotenv";
import dns from "dns";

// ?˜ê²½ ë³€??ë¡œë“œ (.env ?Œì¼ ?¤ì • ?¬ìš©)
dotenv.config();

// * [?¤íŠ¸?Œí¬ ?¤ì •]
// * Render?€ ê°™ì? ?˜ê²½?ì„œ??IPv6 ?°ê²°??ë¶ˆì•ˆ?•í•  ???ˆìŠµ?ˆë‹¤.
// * ?´ë? ?´ê²°?˜ê¸° ?„í•´ DNS ì¡°íšŒ ??IPv4 ì£¼ì†Œë¥??°ì„ ?ìœ¼ë¡??¬ìš©?˜ë„ë¡??¤ì •?©ë‹ˆ??
if (typeof dns.setDefaultResultOrder === 'function') {
  dns.setDefaultResultOrder('ipv4first');
}

import { ENV } from "./_core/env";

// * [ë©”ì¼ ?„ì†¡ ê°ì²´ ?¤ì •]
// * nodemailerë¥??¬ìš©?˜ì—¬ ë©”ì¼??ë³´ë‚´ê¸??„í•œ SMTP ?¤ì •???•ì˜?©ë‹ˆ??
const transporter = nodemailer.createTransport({
  host: ENV.smtp.host,
  port: ENV.smtp.port,
  secure: ENV.smtp.secure, // true: 465?¬íŠ¸(SSL), false: 587?¬íŠ¸(TLS)
  auth: {
    user: ENV.smtp.user,
    pass: ENV.smtp.pass,
  },
  tls: {
    // ?¸ì¦?˜ì? ?Šì? ?¸ì¦?œë„ ?ˆìš© (ë³´ì•ˆ ?°ê²° ?´ìŠˆ ë°©ì?)
    rejectUnauthorized: false,
  },
  // * [ì¤‘ìš”] ENETUNREACH ?ëŸ¬ ?´ê²°???„í•œ ?¤ì •
// * ?¹ì • ?´ë¼?°ë“œ ?˜ê²½?ì„œ IPv6ë¡??‘ì†???œë„?˜ë‹¤ ?¤íŒ¨?˜ëŠ” ê²ƒì„ ë°©ì??˜ê¸° ?„í•´
// * DNS ì¡°íšŒë¥?IPv4(family: 4)ë¡?ê°•ì œ?©ë‹ˆ??
  lookup: (hostname, options, callback) => {
    return dns.lookup(hostname, { family: 4 }, callback);
  },
  family: 4, // IPv4 ê°•ì œ ?¬ìš©
  connectionTimeout: 15000, // ?°ê²° ?€?„ì•„??(15ì´?
  greetingTimeout: 15000,
  socketTimeout: 15000,
});

// * [SMTP ?œë²„ ?°ê²° ?•ì¸]
// * ?œë²„ ?œì‘ ???¤ì •??ë©”ì¼ ?œë²„?€ ?µì‹ ??ê°€?¥í•œì§€ ì´ˆê¸° ?ŒìŠ¤?¸ë? ?˜í–‰?©ë‹ˆ??
transporter.verify((error, success) => {
  if (error) {
    console.error("[Email] SMTP ?°ê²° ?¤ë¥˜ ?ì„¸ ?•ë³´:", {
      code: error.code,
      command: error.command,
      message: error.message,
      host: ENV.smtp.host,
      port: ENV.smtp.port,
      user: ENV.smtp.user ? "?¤ì •?? : "?„ë½??
    });
  } else {
    console.log("[Email] SMTP ?œë²„ê°€ ?•ìƒ?ìœ¼ë¡?ì¤€ë¹„ë˜?ˆìŠµ?ˆë‹¤.");
  }
});

// * [?¸ì¦ ë²ˆí˜¸ ë°œì†¡ ?¨ìˆ˜]
// * ?¬ìš©?ì˜ ?´ë©”?¼ë¡œ 6?ë¦¬ ?¸ì¦ ë²ˆí˜¸ê°€ ?¬í•¨??HTML ë©”ì¼???„ì†¡?©ë‹ˆ??
// * @param email - ?˜ì‹ ???´ë©”??ì£¼ì†Œ
// * @param code - ?ì„±??6?ë¦¬ ?¸ì¦ ë²ˆí˜¸
export async function sendVerificationCode(email: string, code: string) {
  // ë©”ì¼ ?¤ì •???„ë½??ê²½ìš° ?ëŸ¬ ì²˜ë¦¬
  if (!ENV.smtp.user || !ENV.smtp.pass) {
    console.error("[Email] SMTP ?˜ê²½ ë³€???¤ì •???„ë½?˜ì—ˆ?µë‹ˆ??");
    throw new Error("?œë²„??ë©”ì¼ ?¤ì •???„ë£Œ?˜ì? ?Šì•˜?µë‹ˆ?? ê´€ë¦¬ì?ê²Œ ë¬¸ì˜??ì£¼ì„¸??");
  }

  const mailOptions = {
    from: ENV.smtp.user,
    to: email,
    replyTo: ENV.smtp.user,
    subject: "[HUFSquare] ?´ë©”???¸ì¦ ë²ˆí˜¸ ?ˆë‚´",
    // ?¬ìš©?ì—ê²?ë³´ì—¬ì§?ë©”ì¼ ë³¸ë¬¸ (HTML)
    html: `
      <div style="font-family: 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif; max-width: 540px; margin: 0 auto; padding: 40px 20px; border: 1px solid #f0f0f0; border-radius: 16px;">
        <div style="text-align: center; margin-bottom: 30px;">
          <h1 style="color: #004a95; margin: 0; font-size: 24px; font-weight: 800;">HUFSquare</h1>
          <p style="color: #666; margin-top: 8px;">?™êµ êµ¬ì„±???¸ì¦???„í•œ ë²ˆí˜¸?…ë‹ˆ??</p>
        </div>
        
        <div style="background: #f8fafc; padding: 30px; text-align: center; border-radius: 12px; margin: 20px 0;">
          <p style="margin: 0 0 16px 0; color: #475569; font-size: 14px;">?„ë˜??6?ë¦¬ ?¸ì¦ ë²ˆí˜¸ë¥??…ë ¥??ì£¼ì„¸??</p>
          <div style="font-size: 40px; font-weight: 800; letter-spacing: 8px; color: #004a95;">
            ${code}
          </div>
        </div>
        
        <div style="color: #94a3b8; font-size: 13px; line-height: 1.6;">
          <p style="margin: 0;">* ???¸ì¦ ë²ˆí˜¸??ë°œì†¡ ??5ë¶??™ì•ˆë§?? íš¨?©ë‹ˆ??</p>
          <p style="margin: 4px 0 0 0;">* ë³¸ì¸???”ì²­?˜ì? ?Šì? ê²½ìš° ??ë©”ì¼???ˆì „?˜ê²Œ ë¬´ì‹œ?˜ì…”???©ë‹ˆ??</p>
        </div>
        
        <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #f0f0f0; text-align: center;">
          <p style="color: #cbd5e1; font-size: 12px; margin: 0;">Â© HUFSquare. All rights reserved.</p>
        </div>
      </div>
    `,
  };

  try {
    // ë©”ì¼ ë°œì†¡ ??ë¬´í•œ ?€ê¸°ë? ë°©ì??˜ê¸° ?„í•´ 20ì´??€?„ì•„???¤ì •
    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error("ë©”ì¼ ?œë²„ ?‘ë‹µ ?œê°„??ì´ˆê³¼?ˆìŠµ?ˆë‹¤. (20ì´?")), 20000)
    );

    // ?¤ì œ ë°œì†¡ê³??€?„ì•„??ì¤?ë¨¼ì? ?ë‚˜??ê²ƒì„ ?¤í–‰
    await Promise.race([
      transporter.sendMail(mailOptions),
      timeoutPromise
    ]);
    
    console.log(`[Email] ?¸ì¦ ë²ˆí˜¸ê°€ ${email}ë¡??±ê³µ?ìœ¼ë¡?ë°œì†¡?˜ì—ˆ?µë‹ˆ??`);
  } catch (error: any) {
    console.error("[Email] ë©”ì¼ ë°œì†¡ ?¤íŒ¨:", error);
    throw new Error(`?´ë©”??ë°œì†¡ ?¤íŒ¨: ${error.message}`);
  }
}

// ?€?€?€ ?ŒìŠ¤??ë¸”ë¡ (?¨ë… ?¤í–‰ ?? npx tsx server/email.ts) ?€?€?€?€?€?€?€?€?€?€?€?€?€?€?€?€?€?€?€
if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith("email.ts")) {
  const testEmail = process.env.SMTP_USER;
  if (!testEmail) {
    console.error("??SMTP_USER ?˜ê²½ ë³€?˜ê? ?¤ì •?˜ì? ?Šì•˜?µë‹ˆ??");
  } else {
    console.log(`[?ŒìŠ¤?? ${testEmail}ë¡??ŒìŠ¤??ë©”ì¼??ë°œì†¡?©ë‹ˆ??..`);
    sendVerificationCode(testEmail, "123456")
      .then(() => console.log("???ŒìŠ¤??ë©”ì¼ ë°œì†¡ ?±ê³µ! ë³´ë‚¸ ?¸ì??¨ì„ ?•ì¸??ë³´ì„¸??"))
      .catch((err) => console.error("???ŒìŠ¤??ë©”ì¼ ë°œì†¡ ?¤íŒ¨:", err.message));
  }
}

