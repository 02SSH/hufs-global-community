import { TRPCError } from "@trpc/server";
import { z } from "zod";
import {
  createApplication,
  createPost,
  deletePost,
  getApplicationByPostAndUser,
  getApplicationsByPost,
  getApplicationsByUser,
  getApplicationById,
  deleteApplication,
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
  sendMessage,
  getMessages,
  getConversations,
  markMessagesAsRead,
  deleteMessage,
  updateMessage,
  getTotalUnreadCount,
  getCommentsByPost,
  createComment,
  deleteComment,
  toggleLike,
  toggleBookmark,
  getBookmarkedPosts,
  createReport,
  listReports,
  updateReportStatus,
  createBlock,
  deleteBlock,
  getBlockedUserIds,
  updateUserStatus,
  listCalendarEvents,
  createCalendarEvent,
  updateCalendarEvent,
  deleteCalendarEvent,
  getGroupsByLeader,
  getGroupByAccessKey,
  getGroupById,
  createGroup,
  joinGroupWithKey,
  autoJoinGroupMember,
  getGroupMembers,
  getUserGroupIds,
  getGroupEvents,
  createGroupCalendarEvent,
  updateGroupCalendarEvent,
  deleteGroupCalendarEvent,
  listUserGroupCalendarEvents,
  getAllGroups,
  deleteGroup,
  checkGroupPermissions,
  removeGroupMember,
  assignMemberRole,
  getGroupRoles,
  createGroupRole,
  deleteGroupRole,
  updateGroupRole,
  getUserJoinedAndLedGroups,
  getGroupAnnouncements,
  createGroupAnnouncement,
  deleteGroupAnnouncement,
  getGroupChatMessages,
  createGroupChatMessage,
} from "./db";
import { COOKIE_NAME } from "@shared/const";
import { isValidOrgChart } from "@shared/orgChart";
import { getSessionCookieOptions } from "./_core/cookies";
import {
  adminProcedure,
  protectedProcedure,
  protectedVerifiedProcedure,
  publicProcedure,
  router,
} from "./_core/trpc";
import { AuditAction, logAuditFromCtx } from "./_core/audit";
import { ENV } from "./_core/env";
import { storagePut } from "./storage";
import {
  CODE_TTL_MS,
  MAX_ATTEMPTS,
  generateCode,
  getSmtpStatus,
  hashCode,
  normalizeSchoolEmail,
  sendVerificationEmail,
  verifyCodeHash,
} from "./email";
import {
  completeRegistrationTx,
  createEmailVerification,
  createVerificationTokenRow,
  getDepartmentById,
  getLatestPendingVerification,
  getUserByVerifiedEmail,
  incrementVerificationAttempts,
  listDepartments,
  markVerificationSucceeded,
} from "./db";
import { consume, consumeMulti, getClientIp } from "./_core/rateLimit";
import {
  VERIFICATION_TOKEN_TTL_MS,
  generateJti,
  signVerificationToken,
  verifyVerificationToken,
} from "./_core/verificationToken";

// ─── Zod 스키마 (데이터 검증 도구) ───────────────────────────────────────────────────

// 카테고리 종류 정의
const categoryEnum = z.enum(["동아리", "학회", "스터디"]);
// 학년 종류 정의
const gradeEnum = z.enum(["1", "2", "3", "4", "대학원"]);

// 프로필 수정 시 입력 데이터 검증
//   department(자유문자열)는 6-a 에서 제거됨 — users.departmentId 가 정식.
const profileInput = z.object({
  departmentId: z.number().int().positive().optional(),
  grade: gradeEnum.optional(),
  bio: z.string().max(200).optional(),
  keywords: z.array(z.string().max(30)).max(10).optional(),
  avatarUrl: z.string().url().optional().or(z.literal("")).or(z.null()),
});

// 게시글 생성 시 입력 데이터 검증
const formSchemaInput = z.array(z.object({
  id: z.string(),
  type: z.enum(["text", "select"]),
  question: z.string(),
  required: z.boolean().optional(),
  options: z.array(z.string()).optional()
})).optional();

// 조직도(직책 계층) 입력 — 각 직책: id/title/parentId/capacity(+color/desc)
const orgChartInput = z
  .array(
    z.object({
      id: z.string().min(1).max(30),
      title: z.string().min(1).max(50),
      parentId: z.string().max(30).nullable(),
      capacity: z.number().int().min(1).max(999),
      color: z.string().max(20).optional(),
      description: z.string().max(200).optional(),
      x: z.number().optional(),
      y: z.number().optional(),
    })
  )
  .max(50)
  .nullable() // null = 조직도 비우기(수정 시 명시적 해제)
  .optional()
  .refine((positions) => !positions || isValidOrgChart(positions), {
    message: "조직도 구조가 올바르지 않습니다 (중복/순환/잘못된 상위 직책).",
  });

// 조직도 차트 설정 (레이아웃·간격)
const orgChartSettingsInput = z
  .object({
    layout: z.enum(["auto", "free"]).optional(),
    spacing: z.number().int().min(0).max(400).optional(),
  })
  .optional();

const postCreateInput = z.object({
  category: categoryEnum,
  title: z.string().min(2).max(200),
  content: z.string().min(1, "내용을 최소 1자 이상 입력해주세요."),
  capacity: z.number().int().min(1).max(999),
  deadline: z.string().optional(), // ISO 문자열 형태의 마감기한
  keywords: z.array(z.string().max(30)).max(10).optional(),
  meetingType: z.enum(["온라인", "오프라인", "온오프라인", "미정"]).optional(),
  imageUrl: z.string().optional(),
  hasInterview: z.number().int().min(0).max(1).optional().default(0),
  formSchema: formSchemaInput,
  orgChart: orgChartInput, // 모집 직책 조직도 (null = 미사용)
  orgChartSettings: orgChartSettingsInput, // 조직도 레이아웃·간격 설정
  groupId: z.number().optional(), // 연동할 그룹 ID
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
      if (ctx.user) {
        logAuditFromCtx(ctx, AuditAction.LOGOUT);
      }
      return { success: true } as const;
    }),

    // 회원 탈퇴 (본인 계정 삭제)
    withdraw: protectedProcedure.mutation(async ({ ctx }) => {
      await deleteUser(ctx.user.id);
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),

    // ───────────────────────────────────────────────────────────────────────
    // 학교 이메일 인증 코드 발송
    //   - 로그인 필수 (PENDING 도 가입 흐름을 완료할 수 있어야 함)
    //   - 도메인 강제: @hufs.ac.kr
    //   - Rate limit: 이메일별 1h 5회 / 24h 10회, IP별 1분 3회
    //   - 응답: 항상 expiresIn=300(초) — 사용자 열거 방어를 위해 도메인 외엔 메시지 통일
    // ───────────────────────────────────────────────────────────────────────
    requestEmailVerification: protectedProcedure
      .input(z.object({ email: z.string().email().max(320) }))
      .mutation(async ({ ctx, input }) => {
        // 0) 정회원은 가입 흐름 재진입 차단 (이미 verified 상태면 의미 없음)
        if (ctx.user.status === "verified") {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "이미 학교 이메일 인증이 완료된 계정입니다.",
          });
        }

        // 1) 도메인 강제 검증
        const email = normalizeSchoolEmail(input.email);
        if (!email) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "한국외국어대학교 이메일(@hufs.ac.kr)만 사용할 수 있습니다.",
          });
        }

        // 2) 이미 다른 사용자에게 인증된 이메일인지 확인 (1인 1계정 보장)
        const owner = await getUserByVerifiedEmail(email);
        if (owner && owner.id !== ctx.user.id) {
          throw new TRPCError({
            code: "CONFLICT",
            message: "이미 다른 계정에서 인증된 학교 이메일입니다.",
          });
        }

        // 3) Rate limit — 이메일별 다중 윈도우 (10회 실패/요청 시 1시간 대기)
        const emailRl = consumeMulti(`email-verify-send:${email}`, [
          { max: 10, windowMs: 60 * 60_000, label: "hour" },
        ]);
        if (!emailRl.ok) {
          throw new TRPCError({
            code: "TOO_MANY_REQUESTS",
            message: `너무 잦은 요청입니다. ${emailRl.retryAfterSec}초 후 다시 시도해주세요.`,
          });
        }

        // 4) Rate limit — IP별 (스팸/봇 방어)
        const ip = getClientIp(ctx.req);
        const ipRl = consume(`ip:email-verify-send:${ip}`, 3, 60_000);
        if (!ipRl.ok) {
          throw new TRPCError({
            code: "TOO_MANY_REQUESTS",
            message: `너무 잦은 요청입니다. ${ipRl.retryAfterSec}초 후 다시 시도해주세요.`,
          });
        }

        // 5) 코드 생성/해시/저장 → 발송
        const code = generateCode();
        const userAgent =
          typeof ctx.req.headers["user-agent"] === "string"
            ? ctx.req.headers["user-agent"]
            : null;

        await createEmailVerification({
          userId: ctx.user.id,
          email,
          codeHash: hashCode(code),
          expiresAt: new Date(Date.now() + CODE_TTL_MS),
          ipAddress: ip,
          userAgent,
        });

        try {
          await sendVerificationEmail(email, code);
        } catch (e) {
          console.error("[auth] 이메일 발송 실패:", e);
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "메일 발송에 실패했습니다. 잠시 후 다시 시도해주세요.",
          });
        }

        logAuditFromCtx(ctx, AuditAction.EMAIL_VERIFY_REQUEST, { email });

        return {
          expiresIn: Math.floor(CODE_TTL_MS / 1000),
          email,
        } as const;
      }),

    // ───────────────────────────────────────────────────────────────────────
    // 코드 검증
    //   - attempts 카운터 증가, 5회 초과 시 차단
    //   - 만료 시 별도 에러 코드
    //   - 성공 시 verifiedAt 마킹 (검증 토큰 발급은 Step 5 에서)
    //   - Rate limit: IP별 1분 10회 — 무차별 대입 방어
    // ───────────────────────────────────────────────────────────────────────
    verifyEmailCode: protectedProcedure
      .input(
        z.object({
          email: z.string().email().max(320),
          code: z.string().regex(/^\d{6}$/, "6자리 숫자여야 합니다."),
        })
      )
      .mutation(async ({ ctx, input }) => {
        if (ctx.user.status === "verified") {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "이미 학교 이메일 인증이 완료된 계정입니다.",
          });
        }

        const email = normalizeSchoolEmail(input.email);
        if (!email) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "한국외국어대학교 이메일(@hufs.ac.kr)만 사용할 수 있습니다.",
          });
        }

        // IP별 rate limit (무차별 대입 방어)
        const ip = getClientIp(ctx.req);
        const ipRl = consume(`ip:email-verify-confirm:${ip}`, 10, 60_000);
        if (!ipRl.ok) {
          throw new TRPCError({
            code: "TOO_MANY_REQUESTS",
            message: `너무 잦은 요청입니다. ${ipRl.retryAfterSec}초 후 다시 시도해주세요.`,
          });
        }

        const v = await getLatestPendingVerification(ctx.user.id, email);
        if (!v) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "인증 요청을 찾을 수 없습니다. 인증 코드를 다시 요청해주세요.",
          });
        }

        if (v.expiresAt.getTime() < Date.now()) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "인증 코드가 만료되었습니다. 코드를 다시 요청해주세요.",
          });
        }

        if (v.attempts >= MAX_ATTEMPTS) {
          throw new TRPCError({
            code: "TOO_MANY_REQUESTS",
            message:
              "인증 시도 횟수를 초과했습니다. 코드를 다시 요청해주세요.",
          });
        }

        if (!verifyCodeHash(input.code, v.codeHash)) {
          const newAttempts = await incrementVerificationAttempts(v.id);
          const left = Math.max(0, MAX_ATTEMPTS - newAttempts);
          logAuditFromCtx(ctx, AuditAction.EMAIL_VERIFY_FAIL, {
            email,
            verificationId: v.id,
            attemptsLeft: left,
          });
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: `인증 코드가 일치하지 않습니다. 남은 시도: ${left}회`,
          });
        }

        // 성공 — verifiedAt 마킹 후 검증 토큰 발급 (JWT + DB row 한 묶음으로 1회용 보장)
        await markVerificationSucceeded(v.id);

        const jti = generateJti();
        const expiresAt = new Date(Date.now() + VERIFICATION_TOKEN_TTL_MS);

        await createVerificationTokenRow({
          jti,
          userId: ctx.user.id,
          purpose: "school_email",
          verificationId: v.id,
          expiresAt,
        });

        const verificationToken = await signVerificationToken({
          jti,
          userId: ctx.user.id,
          email,
          verificationId: v.id,
        });

        logAuditFromCtx(ctx, AuditAction.EMAIL_VERIFY_SUCCESS, {
          email,
          verificationId: v.id,
        });

        return {
          success: true as const,
          verificationToken,
          expiresIn: Math.floor(VERIFICATION_TOKEN_TTL_MS / 1000),
          email,
        };
      }),

    // ───────────────────────────────────────────────────────────────────────
    // 회원가입 완료 — 검증 토큰 + 실명/학번/학과/입학년도로 PENDING → VERIFIED 전환
    //   - 검증 토큰 JWT 검증 (서명 / 만료 / type / sub)
    //   - DB 트랜잭션 안에서:
    //       · verificationTokens.consumedAt 마킹 (1회용 보장)
    //       · emailVerifications.consumedAt 마킹
    //       · users 업데이트 (status='verified')
    //   - 학번/이메일 UNIQUE 충돌 → 명시 에러
    //   - 토큰 탈취 방어: payload.sub 가 현재 로그인 사용자와 일치해야 함
    // ───────────────────────────────────────────────────────────────────────
    completeRegistration: protectedProcedure
      .input(
        z.object({
          verificationToken: z.string().min(20).max(2000),
          realName: z.string().trim().min(1, "실명을 입력해주세요.").max(50),
          studentId: z
            .string()
            .regex(/^\d{9,10}$/, "학번은 9~10자리 숫자입니다."),
          admissionYear: z
            .number()
            .int()
            .min(1990)
            .max(new Date().getFullYear() + 1),
          departmentId: z.number().int().positive(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        // 0) 이미 정회원이면 거부
        if (ctx.user.status === "verified") {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "이미 가입이 완료된 계정입니다.",
          });
        }

        // 1) 검증 토큰 디코드 + 서명 검증
        let payload;
        try {
          payload = await verifyVerificationToken(input.verificationToken);
        } catch (e) {
          throw new TRPCError({
            code: "UNAUTHORIZED",
            message: "유효하지 않거나 만료된 인증 토큰입니다. 처음부터 다시 시도해주세요.",
          });
        }

        // 2) 토큰의 userId 와 세션의 userId 가 일치해야 함 (탈취 방어)
        if (payload.sub !== String(ctx.user.id)) {
          throw new TRPCError({
            code: "FORBIDDEN",
            message: "토큰과 세션이 일치하지 않습니다.",
          });
        }

        // 3) 학과 FK 사전 검증 (DB 무결성 에러를 친절한 메시지로 변환)
        const dept = await getDepartmentById(input.departmentId);
        if (!dept) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "존재하지 않는 학과입니다.",
          });
        }

        // 4) 트랜잭션 — 모든 mutation 을 하나로 묶기
        try {
          const result = await completeRegistrationTx({
            jti: payload.jti,
            userId: ctx.user.id,
            email: payload.email,
            verificationId: payload.verificationId,
            realName: input.realName.trim(),
            studentId: input.studentId,
            admissionYear: input.admissionYear,
            departmentId: input.departmentId,
          });
          logAuditFromCtx(ctx, AuditAction.REGISTER_COMPLETE, {
            email: payload.email,
            departmentId: input.departmentId,
          });
          return { success: true as const, user: result.user };
        } catch (e) {
          const msg = (e as Error).message;
          logAuditFromCtx(ctx, AuditAction.REGISTER_FAILED, {
            email: payload.email,
            reason: msg,
          });
          switch (msg) {
            case "TOKEN_NOT_FOUND":
            case "TOKEN_REUSE":
              throw new TRPCError({
                code: "UNAUTHORIZED",
                message: "사용 완료된 인증 토큰입니다. 처음부터 다시 시도해주세요.",
              });
            case "TOKEN_USER_MISMATCH":
            case "TOKEN_VERIFICATION_MISMATCH":
              throw new TRPCError({
                code: "FORBIDDEN",
                message: "토큰 정보가 일치하지 않습니다.",
              });
            case "STUDENT_ID_TAKEN":
              throw new TRPCError({
                code: "CONFLICT",
                message: "이미 등록된 학번입니다.",
              });
            case "VERIFIED_EMAIL_TAKEN":
              throw new TRPCError({
                code: "CONFLICT",
                message: "이미 다른 계정에서 인증된 학교 이메일입니다.",
              });
            case "USER_NOT_FOUND":
              throw new TRPCError({
                code: "NOT_FOUND",
                message: "사용자를 찾을 수 없습니다.",
              });
            case "DB_UNAVAILABLE":
              throw new TRPCError({
                code: "INTERNAL_SERVER_ERROR",
                message: "데이터베이스에 연결할 수 없습니다.",
              });
            default:
              // PostgreSQL UNIQUE 위반이 트랜잭션 안에서 발생할 수도 있다 (사전 체크와 INSERT 사이 race)
              if (msg.includes("users_studentId_unique")) {
                throw new TRPCError({
                  code: "CONFLICT",
                  message: "이미 등록된 학번입니다.",
                });
              }
              if (msg.includes("users_verifiedEmail_unique")) {
                throw new TRPCError({
                  code: "CONFLICT",
                  message: "이미 다른 계정에서 인증된 학교 이메일입니다.",
                });
              }
              console.error("[completeRegistration] 예상치 못한 에러:", e);
              throw new TRPCError({
                code: "INTERNAL_SERVER_ERROR",
                message: "회원가입 처리 중 오류가 발생했습니다.",
              });
          }
        }
      }),

    // SMTP 상태 조회 (관리자 디버깅용 — 권한 분리는 Step 별도로)
    getSmtpStatus: protectedProcedure.query(async () => {
      return getSmtpStatus();
    }),
  }),

  // [학과 데이터 API]
  department: router({
    // 학과 목록 조회 — 회원가입 폼/프로필 폼에서 사용 (비로그인도 접근 가능)
    list: publicProcedure.query(async () => {
      return listDepartments();
    }),
  }),

  // [댓글 관련 API]
  comment: router({
    // 특정 게시글의 댓글 목록 조회
    list: publicProcedure
      .input(z.object({ postId: z.number() }))
      .query(async ({ ctx, input }) => {
        return getCommentsByPost(input.postId, ctx.user?.id);
      }),

    // 댓글 작성 — 정회원만
    create: protectedVerifiedProcedure
      .input(z.object({
        postId: z.number(),
        content: z.string().min(1).max(500),
        parentId: z.number().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        return createComment({
          postId: input.postId,
          authorId: ctx.user.id,
          content: input.content,
          parentId: input.parentId ?? null,
        });
      }),

    // 댓글 삭제 — 정회원만
    delete: protectedVerifiedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ ctx, input }) => {
        await deleteComment(input.id, ctx.user.id);
        return { success: true };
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

    // 프로필 생성 또는 수정 — 정회원만
    upsert: protectedVerifiedProcedure
      .input(profileInput)
      .mutation(async ({ ctx, input }) => {
        // departmentId 변경 시 학과 존재 확인 (FK 위반 친절하게 변환)
        if (input.departmentId !== undefined) {
          const dept = await getDepartmentById(input.departmentId);
          if (!dept) {
            throw new TRPCError({
              code: "BAD_REQUEST",
              message: "존재하지 않는 학과입니다.",
            });
          }
        }
        return upsertProfile({
          userId: ctx.user.id,
          department: null, // @deprecated — users.departmentId 사용
          grade: input.grade ?? null,
          bio: input.bio ?? null,
          keywords: input.keywords ? JSON.stringify(input.keywords) : null,
          avatarUrl: input.avatarUrl,
          departmentId: input.departmentId,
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
          startDate: z.string().optional(),
          endDate: z.string().optional(),
          department: z.string().optional(),
          sortBy: z.enum(["views", "recommended"]).optional(),
        })
      )
      .query(async ({ ctx, input }) => {
        return listPosts({ ...input, userId: ctx.user?.id });
      }),

    // 특정 게시글 상세 조회
    get: publicProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ ctx, input }) => {
        const result = await getPostById(input.id, ctx.user?.id);
        if (!result) throw new TRPCError({ code: "NOT_FOUND", message: "게시글을 찾을 수 없습니다." });
        return result;
      }),

    // 조회수 증가 (상세 페이지 진입 시에만 별도 호출)
    incrementView: publicProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        await incrementViewCount(input.id);
        return { success: true };
      }),

    // 게시글 작성 — 정회원만
    create: protectedVerifiedProcedure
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
          imageUrl: input.imageUrl,
          hasInterview: input.hasInterview,
          formSchema: input.formSchema,
          orgChart: input.orgChart,
          orgChartSettings: input.orgChartSettings,
          groupId: input.groupId,
        });
      }),

    // 게시글 수정 (작성자 또는 관리자만 가능) — 정회원 전제
    update: protectedVerifiedProcedure
      .input(z.object({ id: z.number(), data: postUpdateInput }))
      .mutation(async ({ ctx, input }) => {
        const existing = await getPostById(input.id);
        if (!existing) throw new TRPCError({ code: "NOT_FOUND", message: "게시글을 찾을 수 없습니다." });
        if (existing.post.authorId !== ctx.user.id && ctx.user.role !== "admin") {
          throw new TRPCError({ code: "FORBIDDEN", message: "수정 권한이 없습니다." });
        }
        const updated = await updatePost(input.id, {
          ...input.data,
          deadline: input.data.deadline ? new Date(input.data.deadline) : undefined,
          keywords: input.data.keywords ? JSON.stringify(input.data.keywords) : undefined,
          imageUrl: input.data.imageUrl,
          hasInterview: input.data.hasInterview,
          formSchema: input.data.formSchema,
          orgChart: input.data.orgChart,
          orgChartSettings: input.data.orgChartSettings,
          groupId: input.data.groupId,
        });

        // 조직도가 이번 수정에 포함됐다면, 사라진 직책을 가리키는 배치/희망 참조를 정리한다
        // (소프트참조 무결성 — 삭제된 직책에 묶인 지원자가 보드에서 증발하는 것 방지).
        if (input.data.orgChart !== undefined) {
          const { getDb } = await import("./db");
          const rdb = await getDb();
          if (rdb) {
            const { applications } = await import("../drizzle/schema");
            const { eq, and, isNotNull, notInArray } = await import("drizzle-orm");
            const validIds = Array.isArray(input.data.orgChart)
              ? input.data.orgChart.map((p) => p.id)
              : [];
            if (validIds.length > 0) {
              await rdb
                .update(applications)
                .set({ assignedPositionId: null })
                .where(and(eq(applications.postId, input.id), isNotNull(applications.assignedPositionId), notInArray(applications.assignedPositionId, validIds)));
              await rdb
                .update(applications)
                .set({ hopedPositionId: null })
                .where(and(eq(applications.postId, input.id), isNotNull(applications.hopedPositionId), notInArray(applications.hopedPositionId, validIds)));
            } else {
              await rdb
                .update(applications)
                .set({ assignedPositionId: null })
                .where(and(eq(applications.postId, input.id), isNotNull(applications.assignedPositionId)));
              await rdb
                .update(applications)
                .set({ hopedPositionId: null })
                .where(and(eq(applications.postId, input.id), isNotNull(applications.hopedPositionId)));
            }
          }
        }

        return updated;
      }),

    // 게시글 삭제 (작성자 또는 관리자만 가능) — 정회원 전제
    delete: protectedVerifiedProcedure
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

    // 개인화된 추천 — 정회원만 (키워드 매칭은 프로필 완성 후 의미)
    recommended: protectedVerifiedProcedure
      .input(z.object({ limit: z.number().int().min(1).max(20).optional() }))
      .query(async ({ ctx, input }) => {
        return getRecommendedPosts(ctx.user.id, input.limit ?? 6);
      }),

    // 좋아요 토글 — 정회원만
    toggleLike: protectedVerifiedProcedure
      .input(z.object({ postId: z.number() }))
      .mutation(async ({ ctx, input }) => {
        return toggleLike(ctx.user.id, input.postId);
      }),

    // 북마크 토글 — 정회원만
    toggleBookmark: protectedVerifiedProcedure
      .input(z.object({ postId: z.number() }))
      .mutation(async ({ ctx, input }) => {
        return toggleBookmark(ctx.user.id, input.postId);
      }),

    // 내가 북마크한 글 목록 조회
    myBookmarks: protectedProcedure.query(async ({ ctx }) => {
      return getBookmarkedPosts(ctx.user.id);
    }),
    
    // 특정 작성자의 글 목록 조회
    getByAuthorId: publicProcedure
      .input(z.object({ authorId: z.number() }))
      .query(async ({ input }) => {
        return getPostsByAuthor(input.authorId);
      }),
      
    // 전체 고유 키워드 조회 (자동완성용)
    getAllKeywords: publicProcedure
      .input(z.object({ query: z.string().optional() }))
      .query(async ({ input }) => {
        const { getAllKeywords } = await import("./db");
        return getAllKeywords(input.query);
      }),
  }),

  // [신청 관련 API]
  application: router({
    // 모집 신청서 제출 — 정회원만
    submit: protectedVerifiedProcedure
      .input(
        z.object({
          postId: z.number(),
          introduction: z.string().max(300).optional(),
          answers: z.any().optional(),
          hopedPositionId: z.string().max(30).optional(), // 희망 직책 (조직도)
          publicContactConsent: z.number().int().min(0).max(1).optional(), // 조직도 연락처 공개 동의
          publicContact: z.string().max(100).optional(), // 공개 연락 수단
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
        // 희망 직책: 조직도가 있을 때만 검증, 없으면 무시(null 저장)
        let hopedPositionId: string | null = null;
        if (input.hopedPositionId && Array.isArray(post.post.orgChart)) {
          const exists = post.post.orgChart.some((p) => p.id === input.hopedPositionId);
          if (!exists) {
            throw new TRPCError({ code: "BAD_REQUEST", message: "유효하지 않은 희망 직책입니다." });
          }
          hopedPositionId = input.hopedPositionId;
        }
        // 조직도 연락처 공개 동의: 동의(1)하면 연락처 필수
        const consent = input.publicContactConsent === 1 ? 1 : 0;
        const publicContact = input.publicContact?.trim() || null;
        if (consent === 1 && !publicContact) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "연락처 공개에 동의하려면 연락처를 입력해야 합니다." });
        }
        return createApplication({
          postId: input.postId,
          applicantId: ctx.user.id,
          introduction: input.introduction ?? null,
          answers: input.answers,
          hopedPositionId,
          publicContactConsent: consent,
          publicContact: consent === 1 ? publicContact : null,
        });
      }),

    // 조직도 연락처 공개 동의 설정/철회 — 본인 신청만
    setPublicConsent: protectedVerifiedProcedure
      .input(
        z.object({
          applicationId: z.number(),
          consent: z.number().int().min(0).max(1),
          publicContact: z.string().max(100).optional(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        const application = await getApplicationById(input.applicationId);
        if (!application) throw new TRPCError({ code: "NOT_FOUND", message: "신청 내역을 찾을 수 없습니다." });
        if (application.applicantId !== ctx.user.id) {
          throw new TRPCError({ code: "FORBIDDEN", message: "본인의 신청만 설정할 수 있습니다." });
        }
        const contact = input.publicContact?.trim() || null;
        if (input.consent === 1 && !contact) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "연락처 공개에 동의하려면 연락처를 입력해야 합니다." });
        }
        const { getDb } = await import("./db");
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
        const { applications } = await import("../drizzle/schema");
        const { eq } = await import("drizzle-orm");
        await db
          .update(applications)
          .set({
            publicContactConsent: input.consent,
            publicContact: input.consent === 1 ? contact : null,
          })
          .where(eq(applications.id, input.applicationId));
        return { success: true };
      }),

    // 공개 조직도용 — 직책별 '수락' 확정 배치자 (동의자만 연락처 포함, publicProcedure)
    orgChartMembers: publicProcedure
      .input(z.object({ postId: z.number() }))
      .query(async ({ input }) => {
        const { getOrgChartPublicMembers } = await import("./db");
        return getOrgChartPublicMembers(input.postId);
      }),

    // 특정 글에 대한 나의 신청 여부 확인
    checkMyApplication: protectedProcedure
      .input(z.object({ postId: z.number() }))
      .query(async ({ ctx, input }) => {
        return getApplicationByPostAndUser(input.postId, ctx.user.id);
      }),

    // 특정 게시물의 신청자 목록 조회 (작성자 전용) — 정회원 전제
    listByPost: protectedVerifiedProcedure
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

    // 신청 취소 - 본인의 대기중 신청만 가능
    cancel: protectedProcedure
      .input(z.object({ applicationId: z.number() }))
      .mutation(async ({ ctx, input }) => {
        const application = await getApplicationById(input.applicationId);
        
        if (!application) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "신청 내역을 찾을 수 없습니다.",
          });
        }
        
        if (application.applicantId !== ctx.user.id) {
          throw new TRPCError({
            code: "FORBIDDEN",
            message: "본인의 신청만 취소할 수 있습니다.",
          });
        }
        
        if (application.status !== "대기중") {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "대기중인 신청만 취소할 수 있습니다.",
          });
        }
        
        const deleted = await deleteApplication(input.applicationId, ctx.user.id);
        
        if (!deleted) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "신청 취소에 실패했습니다.",
          });
        }
        
        return { success: true };
      }),

    // 신청 상태 업데이트 (수락/거절/1차합격) — 정회원 전제
    updateStatus: protectedVerifiedProcedure
      .input(
        z.object({
          applicationId: z.number(),
          status: z.enum(["1차합격", "수락", "거절"]),
          rejectReason: z.string().optional(),
          interviewDetails: z.string().optional(),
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

        const result = await updateApplicationStatus(
          input.applicationId, 
          input.status, 
          input.rejectReason,
          input.interviewDetails
        );

        // 최종 수락(합격)인 경우 자동으로 그룹 멤버로 등록하여 집단 활동을 활성화함.
        if (input.status === "수락" && post.post.groupId) {
          try {
            await autoJoinGroupMember(app.applicantId, post.post.groupId);
          } catch (err) {
            console.error("[application.updateStatus] 그룹 자동 멤버 가입 실패:", err);
          }
        }

        return result;
      }),

    // 지원자를 직책에 배치/해제 (작성자/관리자 전용) — 조직도 기능
    assignPosition: protectedVerifiedProcedure
      .input(
        z.object({
          applicationId: z.number(),
          positionId: z.string().max(30).nullable(), // null = 배치 해제
        })
      )
      .mutation(async ({ ctx, input }) => {
        const { getDb } = await import("./db");
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
        const { applications } = await import("../drizzle/schema");
        const { eq, and, ne, sql } = await import("drizzle-orm");

        const rows = await db
          .select()
          .from(applications)
          .where(eq(applications.id, input.applicationId))
          .limit(1);
        if (!rows[0]) throw new TRPCError({ code: "NOT_FOUND", message: "신청을 찾을 수 없습니다." });
        const app = rows[0];

        const post = await getPostById(app.postId);
        if (!post) throw new TRPCError({ code: "NOT_FOUND" });
        if (post.post.authorId !== ctx.user.id && ctx.user.role !== "admin") {
          throw new TRPCError({ code: "FORBIDDEN", message: "처리 권한이 없습니다." });
        }

        // 배치 해제는 검증 없이 처리
        if (input.positionId === null) {
          await db
            .update(applications)
            .set({ assignedPositionId: null })
            .where(eq(applications.id, input.applicationId));
          return { success: true };
        }

        // 거절된 지원자는 직책에 배치할 수 없다
        if (app.status === "거절") {
          throw new TRPCError({ code: "BAD_REQUEST", message: "거절된 지원자는 직책에 배치할 수 없습니다." });
        }

        const orgChart = post.post.orgChart;
        if (!Array.isArray(orgChart)) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "이 글에는 조직도가 없습니다." });
        }
        const position = orgChart.find((p) => p.id === input.positionId);
        if (!position) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "존재하지 않는 직책입니다." });
        }
        const positionId = input.positionId;

        // 정원 검증과 배치를 한 트랜잭션에서 직책 단위 advisory lock 으로 직렬화한다
        // (동시 배치 요청이 같은 정원을 함께 통과해 초과 배치되는 race 방지).
        await db.transaction(async (tx) => {
          await tx.execute(sql`SELECT pg_advisory_xact_lock(${app.postId}, hashtext(${positionId}))`);
          // 정원: 거절 제외 + 현재 건 제외, 같은 직책 배치 수 < capacity
          const occupants = await tx
            .select({ id: applications.id })
            .from(applications)
            .where(
              and(
                eq(applications.postId, app.postId),
                eq(applications.assignedPositionId, positionId),
                ne(applications.status, "거절"),
                ne(applications.id, input.applicationId)
              )
            );
          if (occupants.length >= position.capacity) {
            throw new TRPCError({
              code: "CONFLICT",
              message: `직책 정원(${position.capacity}명)을 초과했습니다.`,
            });
          }
          await tx
            .update(applications)
            .set({ assignedPositionId: positionId })
            .where(eq(applications.id, input.applicationId));
        });
        return { success: true };
      }),
  }),

  // [캘린더 관련 API]
  calendar: router({
    // 일정 목록 조회 (학사일정 + 공휴일 + 내 개인일정 + 북마크/신청 글 마감일)
    list: publicProcedure.query(async ({ ctx }) => {
      const userId = ctx.user?.id ?? null;
      
      // 1. DB에서 학사일정 + 공휴일 + 개인 일정 조회
      const events = await listCalendarEvents(userId);
      
      const unifiedEvents: any[] = events.map(e => ({
        id: `db-${e.id}`,
        dbId: e.id,
        groupId: e.groupId ?? undefined,
        title: e.title,
        description: e.description,
        startDate: e.startDate,
        endDate: e.endDate,
        category: e.category,
        isPrivate: e.isPrivate,
      }));

      // 2. 로그인된 경우 북마크 및 신청한 모집글 마감일 자동 연동
      if (userId !== null) {
        // 북마크 모집글
        const bookmarksList = await getBookmarkedPosts(userId);
        bookmarksList.forEach(b => {
          if (b.post.deadline) {
            unifiedEvents.push({
              id: `bookmark-${b.post.id}`,
              title: `[마감] ${b.post.title}`,
              description: `${b.post.category} 모집 마감일`,
              startDate: new Date(b.post.deadline),
              endDate: new Date(b.post.deadline),
              category: "recruitment", // "recruitment" 카테고리를 활용하여 핑크색으로 매핑
              postId: b.post.id,
            });
          }
        });

        // 신청한 모집글
        const appsList = await getApplicationsByUser(userId);
        appsList.forEach(a => {
          if (a.post && a.post.deadline) {
            // 중복 회피 (북마크도 하고 신청도 한 경우 하나만 노출)
            const exists = unifiedEvents.some(e => e.id === `bookmark-${a.post!.id}` || e.id === `app-${a.post!.id}`);
            if (!exists) {
              unifiedEvents.push({
                id: `app-${a.post.id}`,
                title: `[신청 마감] ${a.post.title}`,
                description: `${a.post.category} 지원 완료 글의 마감일`,
                startDate: new Date(a.post.deadline),
                endDate: new Date(a.post.deadline),
                category: "recruitment", // 동일하게 핑크색으로 매핑
                postId: a.post.id,
              });
            }
          }
        });

        // 3. 내가 참여하고 있거나 리더인 그룹의 모든 일정 자동 연동
        try {
          const groupEvents = await listUserGroupCalendarEvents(userId);
          groupEvents.forEach(ge => {
            unifiedEvents.push({
              id: `group-${ge.event.id}`,
              dbId: ge.event.id,
              groupId: ge.event.groupId,
              title: `[${ge.groupName}] ${ge.event.title}`,
              description: ge.event.description,
              startDate: ge.event.startDate,
              endDate: ge.event.endDate,
              category: ge.event.category, // "group" 카테고리 또는 개별 카테고리 사용 가능
              isPrivate: ge.event.isPrivate,
            });
          });
        } catch (err) {
          console.error("[calendar.list] 그룹 일정 로드 실패:", err);
        }
      }

      return unifiedEvents;
    }),

    // 개인 일정 생성
    create: protectedVerifiedProcedure
      .input(
        z.object({
          title: z.string().min(1, "제목을 입력해주세요.").max(200),
          description: z.string().max(1000).optional(),
          startDate: z.string(), // ISO date
          endDate: z.string(), // ISO date
        })
      )
      .mutation(async ({ ctx, input }) => {
        return createCalendarEvent({
          userId: ctx.user.id,
          title: input.title,
          description: input.description ?? null,
          startDate: new Date(input.startDate),
          endDate: new Date(input.endDate),
          category: "personal",
        });
      }),

    // 개인 일정 수정
    update: protectedVerifiedProcedure
      .input(
        z.object({
          id: z.number(),
          title: z.string().min(1, "제목을 입력해주세요.").max(200),
          description: z.string().max(1000).optional(),
          startDate: z.string(),
          endDate: z.string(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        return updateCalendarEvent(input.id, ctx.user.id, {
          title: input.title,
          description: input.description ?? null,
          startDate: new Date(input.startDate),
          endDate: new Date(input.endDate),
        });
      }),

    // 개인 일정 삭제
    delete: protectedVerifiedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ ctx, input }) => {
        return deleteCalendarEvent(input.id, ctx.user.id);
      }),
  }),

  // [차단 관련 API]
  block: router({
    list: protectedVerifiedProcedure.query(async ({ ctx }) => {
      const { listBlockedUsers } = await import("./db");
      return listBlockedUsers(ctx.user.id);
    }),
    block: protectedVerifiedProcedure
      .input(z.object({ blockedId: z.number() }))
      .mutation(async ({ ctx, input }) => {
        if (ctx.user.id === input.blockedId) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "자기 자신을 차단할 수 없습니다." });
        }
        const { createBlock } = await import("./db");
        return createBlock(ctx.user.id, input.blockedId);
      }),
    unblock: protectedVerifiedProcedure
      .input(z.object({ blockedId: z.number() }))
      .mutation(async ({ ctx, input }) => {
        const { deleteBlock } = await import("./db");
        await deleteBlock(ctx.user.id, input.blockedId);
        return { success: true };
      }),
    check: protectedVerifiedProcedure
      .input(z.object({ blockedId: z.number() }))
      .query(async ({ ctx, input }) => {
        const { getBlockedUserIds } = await import("./db");
        const blockedIds = await getBlockedUserIds(ctx.user.id);
        return blockedIds.includes(input.blockedId);
      }),
  }),

  // [관리자 전용 API] — adminProcedure 가 role/disabled 를 일괄 검사
  admin: router({
    // 전체 사용자 목록 조회
    listUsers: adminProcedure.query(async () => {
      return getAllUsers();
    }),

    // 사용자 계정 삭제
    deleteUser: adminProcedure
      .input(z.object({ userId: z.number() }))
      .mutation(async ({ ctx, input }) => {
        if (input.userId === ctx.user.id) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "본인은 삭제할 수 없습니다." });
        }
        await deleteUser(input.userId);
        logAuditFromCtx(ctx, AuditAction.ADMIN_DELETE_USER, {
          targetUserId: input.userId,
        });
        return { success: true };
      }),

    // 신고 내역 목록 조회
    listReports: adminProcedure.query(async () => {
      return listReports();
    }),

    // 신고 상태 업데이트
    updateReportStatus: adminProcedure
      .input(z.object({ id: z.number(), status: z.enum(["pending", "resolved", "dismissed"]) }))
      .mutation(async ({ input }) => {
        await updateReportStatus(input.id, input.status);
        return { success: true };
      }),

    // 유저 상태(정지 등) 업데이트
    updateUserStatus: adminProcedure
      .input(z.object({ userId: z.number(), status: z.enum(["pending", "verified", "disabled"]) }))
      .mutation(async ({ input }) => {
        await updateUserStatus(input.userId, input.status);
        return { success: true };
      }),
  }),
  
  // [신고 관련 API]
  report: router({
    create: protectedVerifiedProcedure
      .input(z.object({
        targetType: z.enum(["post", "user", "comment", "message"]),
        targetId: z.number(),
        reason: z.string().min(1).max(500),
      }))
      .mutation(async ({ ctx, input }) => {
        // 본인 신고 방지
        if (input.targetType === "user" && input.targetId === ctx.user.id) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "본인을 신고할 수 없습니다." });
        }
        return createReport({
          reporterId: ctx.user.id,
          targetType: input.targetType,
          targetId: input.targetId,
          reason: input.reason,
        });
      }),
  }),



  // [메시지 관련 API] — 모두 정회원만
  message: router({
    send: protectedVerifiedProcedure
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
        const { getBlockRelationUserIds } = await import("./db");
        const blockRelationIds = await getBlockRelationUserIds(ctx.user.id);
        if (blockRelationIds.includes(input.receiverId)) {
          throw new TRPCError({ code: "FORBIDDEN", message: "차단 관계로 인해 메시지를 보낼 수 없습니다." });
        }
        return sendMessage({
          senderId: ctx.user.id,
          receiverId: input.receiverId,
          postId: input.postId ?? null,
          content: input.content,
        });
      }),

    list: protectedVerifiedProcedure
      .input(z.object({ otherUserId: z.number() }))
      .query(async ({ ctx, input }) => {
        const { getBlockRelationUserIds } = await import("./db");
        const blockRelationIds = await getBlockRelationUserIds(ctx.user.id);
        if (blockRelationIds.includes(input.otherUserId)) {
          throw new TRPCError({ code: "FORBIDDEN", message: "차단된 상대방과는 메시지를 주고받을 수 없습니다." });
        }
        await markMessagesAsRead(ctx.user.id, input.otherUserId);
        return getMessages(ctx.user.id, input.otherUserId);
      }),

    listConversations: protectedVerifiedProcedure.query(async ({ ctx }) => {
      return getConversations(ctx.user.id);
    }),

    markAsRead: protectedVerifiedProcedure
      .input(z.object({ otherUserId: z.number() }))
      .mutation(async ({ ctx, input }) => {
        await markMessagesAsRead(ctx.user.id, input.otherUserId);
        return { success: true };
      }),

    totalUnreadCount: protectedVerifiedProcedure.query(async ({ ctx }) => {
      return getTotalUnreadCount(ctx.user.id);
    }),

    delete: protectedVerifiedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ ctx, input }) => {
        await deleteMessage(input.id, ctx.user.id);
        return { success: true };
      }),

    update: protectedVerifiedProcedure
      .input(z.object({ id: z.number(), content: z.string().min(1).max(1000) }))
      .mutation(async ({ ctx, input }) => {
        await updateMessage(input.id, ctx.user.id, input.content);
        return { success: true };
      }),
  }),

  // [파일 업로드] — 정회원만
  upload: router({
    image: protectedVerifiedProcedure
      .input(z.object({ 
        data: z.string(), // Base64 데이터
        name: z.string(),
        type: z.string(),
      }))
      .mutation(async ({ ctx, input }) => {
        // Base64 데이터를 Buffer로 변환
        const base64Data = input.data.replace(/^data:image\/\w+;base64,/, "");
        const buffer = Buffer.from(base64Data, "base64");
        
        // 스토리지에 저장 (경로 형식: uploads/userId/timestamp_filename)
        const path = `uploads/${ctx.user.id}/${Date.now()}_${input.name}`;
        const result = await storagePut(path, buffer, input.type);
        
        return { url: result.url };
      }),
  }),

  // [그룹 관련 API]
  group: router({
    // 내가 리더인 그룹 조회
    myGroups: protectedVerifiedProcedure.query(async ({ ctx }) => {
      return getGroupsByLeader(ctx.user.id);
    }),

    // 고유 키로 그룹 참여하기
    join: protectedVerifiedProcedure
      .input(z.object({ accessKey: z.string().trim().min(1, "고유 키를 입력해주세요.") }))
      .mutation(async ({ ctx, input }) => {
        return joinGroupWithKey(ctx.user.id, input.accessKey);
      }),

    // 특정 그룹의 멤버 조회 (리더 또는 관리자 전용)
    listMembers: protectedVerifiedProcedure
      .input(z.object({ groupId: z.number() }))
      .query(async ({ ctx, input }) => {
        const group = await getGroupById(input.groupId);
        if (!group) throw new TRPCError({ code: "NOT_FOUND", message: "그룹을 찾을 수 없습니다." });
        if (group.leaderId !== ctx.user.id && ctx.user.role !== "admin") {
          throw new TRPCError({ code: "FORBIDDEN", message: "그룹 리더만 조회 가능합니다." });
        }
        return getGroupMembers(input.groupId);
      }),

    // 특정 그룹의 일정 조회 (연동 게시글 조회용)
    listEvents: publicProcedure
      .input(z.object({ groupId: z.number() }))
      .query(async ({ ctx, input }) => {
        if (ctx.user) {
          const { checkGroupPermissions, getGroupEventsWithPrivate } = await import("./db");
          const perm = await checkGroupPermissions(ctx.user.id, input.groupId);
          const canViewPrivate = perm.isLeader || perm.canViewPrivateEvent || ctx.user.role === "admin";
          if (canViewPrivate) {
            return getGroupEventsWithPrivate(input.groupId);
          }
        }
        return getGroupEvents(input.groupId);
      }),

    // 모든 그룹 조회 (관리자 전용)
    listAll: adminProcedure.query(async () => {
      return getAllGroups();
    }),

    // 그룹 삭제 및 키 회수 (관리자 전용)
    delete: adminProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        return deleteGroup(input.id);
      }),

    // 그룹 생성 (관리자 전용)
    create: adminProcedure
      .input(z.object({ name: z.string().min(1, "그룹명을 입력해주세요.").max(100), leaderId: z.number() }))
      .mutation(async ({ input }) => {
        // 영문 대문자 + 숫자로 구성된 XXXX-XXXX-XXXX 형식의 고유 키 생성
        const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
        const rand4 = () => {
          let s = "";
          for (let i = 0; i < 4; i++) {
            s += chars.charAt(Math.floor(Math.random() * chars.length));
          }
          return s;
        };
        const accessKey = `${rand4()}-${rand4()}-${rand4()}`;
        return createGroup({
          name: input.name,
          leaderId: input.leaderId,
          accessKey,
        });
      }),

    // 그룹 일정 생성 (리더 또는 스케줄 권한자 전용)
    createEvent: protectedVerifiedProcedure
      .input(
        z.object({
          groupId: z.number(),
          title: z.string().min(1, "제목을 입력해주세요.").max(200),
          description: z.string().max(1000).optional(),
          startDate: z.string(),
          endDate: z.string(),
          isPrivate: z.number().default(0),
        })
      )
      .mutation(async ({ ctx, input }) => {
        const group = await getGroupById(input.groupId);
        if (!group) throw new TRPCError({ code: "NOT_FOUND", message: "그룹을 찾을 수 없습니다." });
        
        const perm = await checkGroupPermissions(ctx.user.id, input.groupId);
        const canManage = perm.isLeader || perm.canManageSchedule || ctx.user.role === "admin";
        if (!canManage) {
          throw new TRPCError({ code: "FORBIDDEN", message: "그룹 리더 또는 일정 관리 권한자만 일정을 생성할 수 있습니다." });
        }

        return createGroupCalendarEvent({
          groupId: input.groupId,
          title: input.title,
          description: input.description ?? null,
          startDate: new Date(input.startDate),
          endDate: new Date(input.endDate),
          category: "group",
          isPrivate: input.isPrivate,
        });
      }),

    // 그룹 일정 수정 (리더 또는 스케줄 권한자 전용)
    updateEvent: protectedVerifiedProcedure
      .input(
        z.object({
          id: z.number(),
          groupId: z.number(),
          title: z.string().min(1, "제목을 입력해주세요.").max(200),
          description: z.string().max(1000).optional(),
          startDate: z.string(),
          endDate: z.string(),
          isPrivate: z.number().default(0),
        })
      )
      .mutation(async ({ ctx, input }) => {
        const group = await getGroupById(input.groupId);
        if (!group) throw new TRPCError({ code: "NOT_FOUND", message: "그룹을 찾을 수 없습니다." });
        
        const perm = await checkGroupPermissions(ctx.user.id, input.groupId);
        const canManage = perm.isLeader || perm.canManageSchedule || ctx.user.role === "admin";
        if (!canManage) {
          throw new TRPCError({ code: "FORBIDDEN", message: "그룹 리더 또는 일정 관리 권한자만 일정을 수정할 수 있습니다." });
        }

        return updateGroupCalendarEvent(input.id, input.groupId, {
          title: input.title,
          description: input.description ?? null,
          startDate: new Date(input.startDate),
          endDate: new Date(input.endDate),
          isPrivate: input.isPrivate,
        });
      }),

    // 그룹 일정 삭제 (리더 또는 스케줄 권한자 전용)
    deleteEvent: protectedVerifiedProcedure
      .input(z.object({ id: z.number(), groupId: z.number() }))
      .mutation(async ({ ctx, input }) => {
        const group = await getGroupById(input.groupId);
        if (!group) throw new TRPCError({ code: "NOT_FOUND", message: "그룹을 찾을 수 없습니다." });
        
        const perm = await checkGroupPermissions(ctx.user.id, input.groupId);
        const canManage = perm.isLeader || perm.canManageSchedule || ctx.user.role === "admin";
        if (!canManage) {
          throw new TRPCError({ code: "FORBIDDEN", message: "그룹 리더 또는 일정 관리 권한자만 일정을 삭제할 수 있습니다." });
        }
        return deleteGroupCalendarEvent(input.id, input.groupId);
      }),

    // 내가 가입해 있거나 리더인 모든 그룹 조회 (멤버 수, 지위 명칭 포함)
    myJoinedGroups: protectedVerifiedProcedure.query(async ({ ctx }) => {
      return getUserJoinedAndLedGroups(ctx.user.id);
    }),

    // 특정 그룹에서 멤버 연동 해제 (리더 전용)
    removeMember: protectedVerifiedProcedure
      .input(z.object({ groupId: z.number(), userId: z.number() }))
      .mutation(async ({ ctx, input }) => {
        const group = await getGroupById(input.groupId);
        if (!group) throw new TRPCError({ code: "NOT_FOUND", message: "그룹을 찾을 수 없습니다." });
        if (group.leaderId !== ctx.user.id && ctx.user.role !== "admin") {
          throw new TRPCError({ code: "FORBIDDEN", message: "그룹 리더만 멤버 일정을 강제 연동 해제할 수 있습니다." });
        }
        await removeGroupMember(input.groupId, input.userId);
        return { success: true };
      }),

    // 특정 그룹의 지위(역할) 목록 조회
    listRoles: protectedVerifiedProcedure
      .input(z.object({ groupId: z.number() }))
      .query(async ({ ctx, input }) => {
        const perm = await checkGroupPermissions(ctx.user.id, input.groupId);
        if (!perm.isLeader && !perm.roleName && ctx.user.role !== "admin") {
          throw new TRPCError({ code: "FORBIDDEN", message: "그룹 멤버만 지위 목록을 조회할 수 있습니다." });
        }
        return getGroupRoles(input.groupId);
      }),

    // 특정 그룹에 신규 지위(역할) 생성 (리더 전용)
    createRole: protectedVerifiedProcedure
      .input(
        z.object({
          groupId: z.number(),
          name: z.string().min(1, "지위 이름을 입력해주세요.").max(50),
          canManageSchedule: z.number().default(0),
          canManageNotice: z.number().default(0),
          canViewPrivateEvent: z.number().default(0),
        })
      )
      .mutation(async ({ ctx, input }) => {
        const group = await getGroupById(input.groupId);
        if (!group) throw new TRPCError({ code: "NOT_FOUND", message: "그룹을 찾을 수 없습니다." });
        if (group.leaderId !== ctx.user.id && ctx.user.role !== "admin") {
          throw new TRPCError({ code: "FORBIDDEN", message: "그룹 리더만 새로운 지위를 생성할 수 있습니다." });
        }
        return createGroupRole(input);
      }),

    // 특정 그룹의 지위 권한 정보 수정 (리더 전용)
    updateRole: protectedVerifiedProcedure
      .input(
        z.object({
          groupId: z.number(),
          roleId: z.number(),
          data: z.object({
            name: z.string().min(1).max(50).optional(),
            canManageSchedule: z.number().optional(),
            canManageNotice: z.number().optional(),
            canViewPrivateEvent: z.number().optional(),
          }),
        })
      )
      .mutation(async ({ ctx, input }) => {
        const group = await getGroupById(input.groupId);
        if (!group) throw new TRPCError({ code: "NOT_FOUND", message: "그룹을 찾을 수 없습니다." });
        if (group.leaderId !== ctx.user.id && ctx.user.role !== "admin") {
          throw new TRPCError({ code: "FORBIDDEN", message: "그룹 리더만 지위를 수정할 수 있습니다." });
        }
        return updateGroupRole(input.roleId, input.data);
      }),

    // 특정 그룹의 지위 제거 (리더 전용)
    deleteRole: protectedVerifiedProcedure
      .input(z.object({ groupId: z.number(), roleId: z.number() }))
      .mutation(async ({ ctx, input }) => {
        const group = await getGroupById(input.groupId);
        if (!group) throw new TRPCError({ code: "NOT_FOUND", message: "그룹을 찾을 수 없습니다." });
        if (group.leaderId !== ctx.user.id && ctx.user.role !== "admin") {
          throw new TRPCError({ code: "FORBIDDEN", message: "그룹 리더만 지위를 삭제할 수 있습니다." });
        }
        await deleteGroupRole(input.roleId);
        return { success: true };
      }),

    // 멤버에게 특정 지위(역할) 부여 (리더 전용)
    assignRole: protectedVerifiedProcedure
      .input(z.object({ groupId: z.number(), userId: z.number(), roleId: z.number().nullable() }))
      .mutation(async ({ ctx, input }) => {
        const group = await getGroupById(input.groupId);
        if (!group) throw new TRPCError({ code: "NOT_FOUND", message: "그룹을 찾을 수 없습니다." });
        if (group.leaderId !== ctx.user.id && ctx.user.role !== "admin") {
          throw new TRPCError({ code: "FORBIDDEN", message: "그룹 리더만 지위를 부여할 수 있습니다." });
        }
        await assignMemberRole(input.groupId, input.userId, input.roleId);
        return { success: true };
      }),

    // 현재 사용자의 특정 그룹 권한 정보 확인
    checkPermissions: protectedVerifiedProcedure
      .input(z.object({ groupId: z.number() }))
      .query(async ({ ctx, input }) => {
        return checkGroupPermissions(ctx.user.id, input.groupId);
      }),

    // 그룹 내 공지사항 목록 조회
    listAnnouncements: protectedVerifiedProcedure
      .input(z.object({ groupId: z.number() }))
      .query(async ({ ctx, input }) => {
        const perm = await checkGroupPermissions(ctx.user.id, input.groupId);
        if (!perm.isLeader && !perm.roleName && ctx.user.role !== "admin") {
          throw new TRPCError({ code: "FORBIDDEN", message: "그룹 소속 인원만 공지사항을 열람할 수 있습니다." });
        }
        return getGroupAnnouncements(input.groupId);
      }),

    // 그룹 내 신규 공지사항 작성 (리더 또는 공지권한자 전용)
    createAnnouncement: protectedVerifiedProcedure
      .input(
        z.object({
          groupId: z.number(),
          title: z.string().min(1, "제목을 입력해주세요.").max(200),
          content: z.string().min(1, "내용을 입력해주세요."),
        })
      )
      .mutation(async ({ ctx, input }) => {
        const group = await getGroupById(input.groupId);
        if (!group) throw new TRPCError({ code: "NOT_FOUND", message: "그룹을 찾을 수 없습니다." });

        const perm = await checkGroupPermissions(ctx.user.id, input.groupId);
        const canNotice = perm.isLeader || perm.canManageNotice || ctx.user.role === "admin";
        if (!canNotice) {
          throw new TRPCError({ code: "FORBIDDEN", message: "공지사항 작성 권한이 없습니다." });
        }

        return createGroupAnnouncement({
          groupId: input.groupId,
          authorId: ctx.user.id,
          title: input.title,
          content: input.content,
        });
      }),

    // 공지사항 삭제 (리더 또는 공지권한자 전용)
    deleteAnnouncement: protectedVerifiedProcedure
      .input(z.object({ groupId: z.number(), id: z.number() }))
      .mutation(async ({ ctx, input }) => {
        const group = await getGroupById(input.groupId);
        if (!group) throw new TRPCError({ code: "NOT_FOUND", message: "그룹을 찾을 수 없습니다." });

        const perm = await checkGroupPermissions(ctx.user.id, input.groupId);
        const canNotice = perm.isLeader || perm.canManageNotice || ctx.user.role === "admin";
        if (!canNotice) {
          throw new TRPCError({ code: "FORBIDDEN", message: "공지사항 삭제 권한이 없습니다." });
        }

        await deleteGroupAnnouncement(input.id);
        return { success: true };
      }),

    // 그룹 대화방 메시지 목록 조회
    listChatMessages: protectedVerifiedProcedure
      .input(z.object({ groupId: z.number(), limit: z.number().int().min(1).max(200).optional() }))
      .query(async ({ ctx, input }) => {
        const perm = await checkGroupPermissions(ctx.user.id, input.groupId);
        if (!perm.isLeader && !perm.roleName && ctx.user.role !== "admin") {
          throw new TRPCError({ code: "FORBIDDEN", message: "그룹 소속 인원만 대화방에 참여할 수 있습니다." });
        }
        return getGroupChatMessages(input.groupId, input.limit ?? 100);
      }),

    // 그룹 대화방 메시지 전송
    sendChatMessage: protectedVerifiedProcedure
      .input(z.object({ groupId: z.number(), content: z.string().min(1).max(2000) }))
      .mutation(async ({ ctx, input }) => {
        const perm = await checkGroupPermissions(ctx.user.id, input.groupId);
        if (!perm.isLeader && !perm.roleName && ctx.user.role !== "admin") {
          throw new TRPCError({ code: "FORBIDDEN", message: "그룹 소속 인원만 대화를 나눌 수 있습니다." });
        }
        return createGroupChatMessage({
          groupId: input.groupId,
          senderId: ctx.user.id,
          content: input.content,
        });
      }),
  }),
});

export type AppRouter = typeof appRouter;
