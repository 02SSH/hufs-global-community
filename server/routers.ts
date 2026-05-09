import { TRPCError } from "@trpc/server";
import { z } from "zod";
import {
  createApplication,
  createPost,
  deletePost,
  getApplicationByPostAndUser,
  getApplicationsByPost,
  getApplicationsByUser,
  getPostById,
  getPostsByAuthor,
  getProfileByUserId,
  getRecommendedPosts,
  incrementViewCount,
  listPosts,
  updateApplicationStatus,
  updatePost,
  upsertProfile,
  getAllUsers,
  deleteUser,
  createEmailVerification,
  getEmailVerification,
  deleteEmailVerification,
  updateUserVerification,
  sendMessage,
  getMessages,
  getConversations,
  markMessagesAsRead,
} from "./db";
import { sendVerificationCode } from "./email";
import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { protectedProcedure, publicProcedure, router } from "./_core/trpc";
import { ENV } from "./_core/env";

// ─── Zod 스키마 (데이터 검증 도구) ───────────────────────────────────────────────────

// 카테고리 종류 정의
const categoryEnum = z.enum(["동아리", "학회", "스터디"]);
// 학년 종류 정의
const gradeEnum = z.enum(["1", "2", "3", "4", "대학원"]);

// 프로필 수정 시 입력 데이터 검증
const profileInput = z.object({
  department: z.string().max(100).optional(),
  grade: gradeEnum.optional(),
  bio: z.string().max(500).optional(),
  keywords: z.array(z.string().max(30)).max(10).optional(),
});

// 게시글 생성 시 입력 데이터 검증
const postCreateInput = z.object({
  category: categoryEnum,
  title: z.string().min(2).max(200),
  content: z.string().min(10),
  capacity: z.number().int().min(1).max(999),
  deadline: z.string().optional(), // ISO 문자열 형태의 마감기한
  keywords: z.array(z.string().max(30)).max(10).optional(),
  meetingType: z.enum(["온라인", "오프라인", "온오프라인", "미정"]).optional(),
});

// 게시글 수정 시 입력 데이터 검증 (생성 스키마 재활용)
const postUpdateInput = postCreateInput.partial().extend({
  status: z.enum(["모집중", "마감"]).optional(),
});

// ─── 앱 라우터 (API 엔드포인트 정의) ────────────────────────────────────────────────

export const appRouter = router({

  // [인증 관련 API]
  auth: router({
    // 내 정보 조회
    me: publicProcedure.query((opts) => opts.ctx.user),
    
    // 로그아웃 (쿠키 삭제)
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),

    // 이메일 인증 번호 발송 요청
    requestEmailVerification: protectedProcedure
      .input(z.object({ email: z.string().email() }))
      .mutation(async ({ ctx, input }) => {
        console.log(`[Auth] 인증 요청: ${input.email} (User: ${ctx.user.id})`);
        
        // 실제 서비스 시 주석 해제하여 학교 메일 도메인 강제 가능
        /*
        if (!input.email.endsWith("@hufs.ac.kr")) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "학교 이메일(@hufs.ac.kr)만 인증 가능합니다." });
        }
        */

        try {
          // 기존 인증 시도 기록 삭제
          await deleteEmailVerification(ctx.user.id);

          // 6자리 난수 생성 및 5분 유효기간 설정
          const code = Math.floor(100000 + Math.random() * 900000).toString();
          const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

          // DB에 인증 정보 임시 저장
          await createEmailVerification({
            userId: ctx.user.id,
            email: input.email,
            code,
            expiresAt,
          });

          // 실제 메일 발송 (Nodemailer 사용)
          await sendVerificationCode(input.email, code);

          return { success: true };
        } catch (error: any) {
          console.error("[Auth] 인증 요청 실패:", error);
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: error.message || "인증 처리 중 오류가 발생했습니다.",
          });
        }
      }),

    // 입력받은 인증 번호 검증
    verifyEmailCode: protectedProcedure
      .input(z.object({ code: z.string().length(6) }))
      .mutation(async ({ ctx, input }) => {
        const verification = await getEmailVerification(ctx.user.id, input.code);

        if (!verification) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "인증 번호가 일치하지 않습니다." });
        }

        // 유효 기간 확인
        if (new Date() > verification.expiresAt) {
          await deleteEmailVerification(ctx.user.id);
          throw new TRPCError({ code: "BAD_REQUEST", message: "인증 번호가 만료되었습니다. 다시 시도해 주세요." });
        }

        // 유저 정보에 인증 상태 기록
        await updateUserVerification(ctx.user.id, verification.email);
        // 사용한 인증 정보 삭제
        await deleteEmailVerification(ctx.user.id);

        return { success: true };
      }),

    // 관리자 확인용 SMTP 설정 상태 조회
    getSmtpStatus: publicProcedure.query(async () => {
      const user = ENV.smtp.user || "";
      const maskedUser = user.length > 3 ? `${user.substring(0, 3)}***` : user;
      
      return {
        host: ENV.smtp.host,
        port: ENV.smtp.port,
        secure: ENV.smtp.secure,
        userPresent: !!ENV.smtp.user,
        passPresent: !!ENV.smtp.pass,
        maskedUser,
      };
    }),
  }),

  // [프로필 관련 API]
  profile: router({
    // 내 프로필 조회
    get: protectedProcedure.query(async ({ ctx }) => {
      return getProfileByUserId(ctx.user.id);
    }),

    // 타인 프로필 조회
    getByUserId: publicProcedure
      .input(z.object({ userId: z.number() }))
      .query(async ({ input }) => {
        return getProfileByUserId(input.userId);
      }),

    // 프로필 생성 또는 수정
    upsert: protectedProcedure
      .input(profileInput)
      .mutation(async ({ ctx, input }) => {
        return upsertProfile({
          userId: ctx.user.id,
          department: input.department ?? null,
          grade: input.grade ?? null,
          bio: input.bio ?? null,
          keywords: input.keywords ? JSON.stringify(input.keywords) : null,
        });
      }),
  }),

  // [게시글 관련 API]
  post: router({
    // 게시글 목록 조회 (필터링, 검색 포함)
    list: publicProcedure
      .input(
        z.object({
          category: categoryEnum.optional(),
          keyword: z.string().optional(),
          search: z.string().optional(),
          status: z.enum(["모집중", "마감"]).optional(),
          sort: z.enum(["latest", "deadline"]).optional(),
          limit: z.number().int().min(1).max(50).optional(),
          offset: z.number().int().min(0).optional(),
        })
      )
      .query(async ({ input }) => {
        return listPosts(input);
      }),

    // 특정 게시글 상세 조회
    get: publicProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ input }) => {
        const result = await getPostById(input.id);
        if (!result) throw new TRPCError({ code: "NOT_FOUND", message: "게시글을 찾을 수 없습니다." });
        // 조회수 증가
        await incrementViewCount(input.id);
        return result;
      }),

    // 게시글 작성
    create: protectedProcedure
      .input(postCreateInput)
      .mutation(async ({ ctx, input }) => {
        return createPost({
          authorId: ctx.user.id,
          category: input.category,
          title: input.title,
          content: input.content,
          capacity: input.capacity,
          deadline: input.deadline ? new Date(input.deadline) : null,
          keywords: input.keywords ? JSON.stringify(input.keywords) : null,
          meetingType: input.meetingType,
        });
      }),

    // 게시글 수정 (작성자 또는 관리자만 가능)
    update: protectedProcedure
      .input(z.object({ id: z.number(), data: postUpdateInput }))
      .mutation(async ({ ctx, input }) => {
        const existing = await getPostById(input.id);
        if (!existing) throw new TRPCError({ code: "NOT_FOUND", message: "게시글을 찾을 수 없습니다." });
        if (existing.post.authorId !== ctx.user.id && ctx.user.role !== "admin") {
          throw new TRPCError({ code: "FORBIDDEN", message: "수정 권한이 없습니다." });
        }
        return updatePost(input.id, {
          ...input.data,
          deadline: input.data.deadline ? new Date(input.data.deadline) : undefined,
          keywords: input.data.keywords ? JSON.stringify(input.data.keywords) : undefined,
        });
      }),

    // 게시글 삭제 (작성자 또는 관리자만 가능)
    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ ctx, input }) => {
        const existing = await getPostById(input.id);
        if (!existing) throw new TRPCError({ code: "NOT_FOUND", message: "게시글을 찾을 수 없습니다." });
        if (existing.post.authorId !== ctx.user.id && ctx.user.role !== "admin") {
          throw new TRPCError({ code: "FORBIDDEN", message: "삭제 권한이 없습니다." });
        }
        await deletePost(input.id);
        return { success: true };
      }),

    // 내가 쓴 글 조회
    myPosts: protectedProcedure.query(async ({ ctx }) => {
      return getPostsByAuthor(ctx.user.id);
    }),

    // 개인화된 추천 게시글 조회
    recommended: protectedProcedure
      .input(z.object({ limit: z.number().int().min(1).max(20).optional() }))
      .query(async ({ ctx, input }) => {
        return getRecommendedPosts(ctx.user.id, input.limit ?? 6);
      }),
  }),

  // [신청 관련 API]
  application: router({
    // 모집 신청서 제출
    submit: protectedProcedure
      .input(
        z.object({
          postId: z.number(),
          introduction: z.string().max(300).optional(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        const post = await getPostById(input.postId);
        if (!post) throw new TRPCError({ code: "NOT_FOUND", message: "게시글을 찾을 수 없습니다." });
        if (post.post.status === "마감") {
          throw new TRPCError({ code: "BAD_REQUEST", message: "마감된 모집입니다." });
        }
        // 본인 글에는 신청 불가
        if (post.post.authorId === ctx.user.id) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "본인이 작성한 모집 글에는 신청할 수 없습니다." });
        }
        // 중복 신청 확인
        const existing = await getApplicationByPostAndUser(input.postId, ctx.user.id);
        if (existing) {
          throw new TRPCError({ code: "CONFLICT", message: "이미 신청한 모집 글입니다." });
        }
        return createApplication({
          postId: input.postId,
          applicantId: ctx.user.id,
          introduction: input.introduction ?? null,
        });
      }),

    // 특정 글에 대한 나의 신청 여부 확인
    checkMyApplication: protectedProcedure
      .input(z.object({ postId: z.number() }))
      .query(async ({ ctx, input }) => {
        return getApplicationByPostAndUser(input.postId, ctx.user.id);
      }),

    // 특정 게시물의 신청자 목록 조회 (작성자 전용)
    listByPost: protectedProcedure
      .input(z.object({ postId: z.number() }))
      .query(async ({ ctx, input }) => {
        const post = await getPostById(input.postId);
        if (!post) throw new TRPCError({ code: "NOT_FOUND", message: "게시글을 찾을 수 없습니다." });
        if (post.post.authorId !== ctx.user.id && ctx.user.role !== "admin") {
          throw new TRPCError({ code: "FORBIDDEN", message: "조회 권한이 없습니다." });
        }
        return getApplicationsByPost(input.postId);
      }),

    // 내가 신청한 내역 전체 조회
    listByUser: protectedProcedure.query(async ({ ctx }) => {
      return getApplicationsByUser(ctx.user.id);
    }),

    // 신청 상태 업데이트 (수락/거절)
    updateStatus: protectedProcedure
      .input(
        z.object({
          applicationId: z.number(),
          status: z.enum(["수락", "거절"]),
        })
      )
      .mutation(async ({ ctx, input }) => {
        // 동적 임포트를 통한 의존성 로드
        const { getDb } = await import("./db");
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
        const { applications } = await import("../drizzle/schema");
        const { eq } = await import("drizzle-orm");
        
        const rows = await db.select().from(applications).where(eq(applications.id, input.applicationId)).limit(1);
        if (!rows[0]) throw new TRPCError({ code: "NOT_FOUND", message: "신청을 찾을 수 없습니다." });

        const app = rows[0];
        const post = await getPostById(app.postId);
        if (!post) throw new TRPCError({ code: "NOT_FOUND" });
        
        // 작성자 본인인지 확인
        if (post.post.authorId !== ctx.user.id && ctx.user.role !== "admin") {
          throw new TRPCError({ code: "FORBIDDEN", message: "처리 권한이 없습니다." });
        }
        return updateApplicationStatus(input.applicationId, input.status);
      }),
  }),

  // [관리자 전용 API]
  admin: router({
    // 전체 사용자 목록 조회
    listUsers: protectedProcedure.query(async ({ ctx }) => {
      if (ctx.user.role !== "admin") {
        throw new TRPCError({ code: "FORBIDDEN", message: "관리자 권한이 필요합니다." });
      }
      return getAllUsers();
    }),

    // 사용자 계정 삭제
    deleteUser: protectedProcedure
      .input(z.object({ userId: z.number() }))
      .mutation(async ({ ctx, input }) => {
        if (ctx.user.role !== "admin") {
          throw new TRPCError({ code: "FORBIDDEN", message: "관리자 권한이 필요합니다." });
        }
        if (input.userId === ctx.user.id) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "본인은 삭제할 수 없습니다." });
        }
        await deleteUser(input.userId);
        return { success: true };
      }),
  }),
  
  // [메시지 관련 API]
  message: router({
    // 메시지 전송
    send: protectedProcedure
      .input(
        z.object({
          receiverId: z.number(),
          postId: z.number().optional(),
          content: z.string().min(1).max(1000),
        })
      )
      .mutation(async ({ ctx, input }) => {
        if (input.receiverId === ctx.user.id) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "본인에게는 메시지를 보낼 수 없습니다." });
        }
        return sendMessage({
          senderId: ctx.user.id,
          receiverId: input.receiverId,
          postId: input.postId ?? null,
          content: input.content,
        });
      }),

    // 대화 내역 조회
    list: protectedProcedure
      .input(z.object({ otherUserId: z.number() }))
      .query(async ({ ctx, input }) => {
        // 메시지를 불러오면 해당 대화방의 읽지 않은 메시지를 읽음 처리
        await markMessagesAsRead(ctx.user.id, input.otherUserId);
        return getMessages(ctx.user.id, input.otherUserId);
      }),

    // 대화 목록 조회
    listConversations: protectedProcedure.query(async ({ ctx }) => {
      return getConversations(ctx.user.id);
    }),

    // 읽음 처리 (수동)
    markAsRead: protectedProcedure
      .input(z.object({ otherUserId: z.number() }))
      .mutation(async ({ ctx, input }) => {
        await markMessagesAsRead(ctx.user.id, input.otherUserId);
        return { success: true };
      }),
  }),
});

export type AppRouter = typeof appRouter;
