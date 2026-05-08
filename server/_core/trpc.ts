import { NOT_ADMIN_ERR_MSG, UNAUTHED_ERR_MSG } from '@shared/const';
import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import type { TrpcContext } from "./context";

// * [tRPC ì´ˆê¸°??
// * ?œë²„?€ ?´ë¼?´ì–¸??ê°„ì˜ ?€???ˆì •?±ì´ ë³´ì¥???µì‹ ???„í•´ tRPC ?¸ìŠ¤?´ìŠ¤ë¥??ì„±?©ë‹ˆ??
// * transformerë¡?superjson???¬ìš©?˜ì—¬ Date, Map, Set ?±ì˜ ?€?…ì„ ?í™œ?˜ê²Œ ?„ì†¡?©ë‹ˆ??
const t = initTRPC.context<TrpcContext>().create({
  transformer: superjson,
});

// ?¼ìš°???ì„± ?„êµ¬
export const router = t.router;
// ?„êµ¬???‘ê·¼ ê°€?¥í•œ ?¼ë°˜ ?„ë¡œ?œì? (API ?”ë“œ?¬ì¸??
export const publicProcedure = t.procedure;

// * [ë¡œê·¸???•ì¸ ë¯¸ë“¤?¨ì–´]
// * ?”ì²­??ë³´ë‚¸ ? ì?ê°€ ë¡œê·¸???íƒœ?¸ì? ?•ì¸?©ë‹ˆ??
const requireUser = t.middleware(async opts => {
  const { ctx, next } = opts;

  if (!ctx.user) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });
  }

  return next({
    ctx: {
      ...ctx,
      user: ctx.user,
    },
  });
});

// * [ë³´í˜¸???„ë¡œ?œì?]
// * ë°˜ë“œ??ë¡œê·¸?¸ì´ ?„ìš”??API???¬ìš©?©ë‹ˆ??
export const protectedProcedure = t.procedure.use(requireUser);

// * [ê´€ë¦¬ì ?„ë¡œ?œì?]
// * ê´€ë¦¬ì ê¶Œí•œ(role: 'admin')??ê°€ì§?? ì?ë§??‘ê·¼ ê°€?¥í•œ API???¬ìš©?©ë‹ˆ??
export const adminProcedure = t.procedure.use(
  t.middleware(async opts => {
    const { ctx, next } = opts;

    if (!ctx.user || ctx.user.role !== 'admin') {
      throw new TRPCError({ code: "FORBIDDEN", message: NOT_ADMIN_ERR_MSG });
    }

    return next({
      ctx: {
        ...ctx,
        user: ctx.user,
      },
    });
  }),
);

