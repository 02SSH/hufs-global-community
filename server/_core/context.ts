import type { CreateExpressContextOptions } from "@trpc/server/adapters/express";
import type { User } from "../../drizzle/schema";
import { parse } from "cookie";
import { jwtVerify } from "jose";
import { COOKIE_NAME } from "@shared/const";
import { getUserByOpenId } from "../db";

// * JWT ?œëª…???¬ìš©??ë¹„ë? ?¤ë? ê°€?¸ì˜¤???¨ìˆ˜
const getJwtSecret = () =>
  new TextEncoder().encode(process.env.JWT_SECRET || "dev_secret_key_change_me_in_prod");

// * tRPC ëª¨ë“  API?ì„œ ê³µí†µ?¼ë¡œ ?¬ìš©??ì»¨í…?¤íŠ¸ ?€???•ì˜
export type TrpcContext = {
  req: CreateExpressContextOptions["req"];
  res: CreateExpressContextOptions["res"];
  user: User | null; // ë¡œê·¸?¸ëœ ?¬ìš©???•ë³´ (?†ìœ¼ë©?null)
};

// * [ì»¨í…?¤íŠ¸ ?ì„± ?¨ìˆ˜]
// * ê°?API ?”ì²­???¤ì–´???Œë§ˆ???¸ì¶œ?˜ì–´, ?¬ìš©?ê? ?„êµ¬?¸ì?(ë¡œê·¸???íƒœ)ë¥??ë³„?©ë‹ˆ??
export async function createContext(
  opts: CreateExpressContextOptions
): Promise<TrpcContext> {
  let user: User | null = null;
  
  try {
    // 1. ?”ì²­ ?¤ë”?ì„œ ì¿ í‚¤ ?•ì¸
    const cookieHeader = opts.req.headers.cookie;
    if (cookieHeader) {
      const cookies = parse(cookieHeader);
      const token = cookies[COOKIE_NAME];
      
      // 2. JWT ? í°???ˆë‹¤ë©?ê²€ì¦??˜í–‰
      if (token) {
        const { payload } = await jwtVerify(token, getJwtSecret());
        // 3. ? í° ?´ë???sub(Kakao OpenID) ?•ë³´ë¥??´ìš©??DB?ì„œ ? ì? ì¡°íšŒ
        if (payload.sub) {
          user = await getUserByOpenId(payload.sub) ?? null;
        }
      }
    }
  } catch (error) {
    // ? í°??ë§Œë£Œ?˜ì—ˆê±°ë‚˜ ?˜ëª»??ê²½ìš° ? ì? ?•ë³´ë¥?nullë¡?ì²˜ë¦¬
    user = null;
  }

  return {
    req: opts.req,
    res: opts.res,
    user,
  };
}

