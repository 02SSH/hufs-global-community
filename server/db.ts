import { and, desc, eq, like, or, sql, inArray, gte, lt, isNotNull } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import {
  Application,
  InsertApplication,
  InsertPost,
  InsertProfile,
  InsertUser,
  Post,
  applications,
  posts,
  profiles,
  users,
  messages,
  Message,
  InsertMessage,
  comments,
  likes,
  bookmarks,
  Comment,
  InsertComment,
} from "../drizzle/schema";
import { ENV } from "./_core/env";

// * 데이터베이스 연결 관리를 위한 변수
let _db: ReturnType<typeof drizzle> | null = null;

// * 데이터베이스 인스턴스를 가져오는 함수 (싱글톤 패턴)
export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      const queryClient = postgres(process.env.DATABASE_URL);
      _db = drizzle(queryClient);
    } catch (error) {
      console.warn("[Database] 연결 실패:", error);
      _db = null;
    }
  }
  return _db;
}

// ─── 사용자(Users) 관련 함수 ───────────────────────────────────────────────────

// * 사용자 정보를 생성하거나 이미 있다면 업데이트(Upsert)하는 함수
export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) throw new Error("사용자 openId가 필요합니다.");
  const db = await getDb();
  if (!db) { console.warn("[Database] DB 사용 불가능"); return; }

  const values: InsertUser = { openId: user.openId };
  const updateSet: Record<string, unknown> = {};

  const textFields = ["name", "email", "loginMethod", "avatarUrl"] as const;
  type TextField = (typeof textFields)[number];
  
  // 변경된 필드만 추출하여 업데이트 세트 구성
  const assignNullable = (field: TextField) => {
    const value = (user as any)[field];
    if (value === undefined) return;
    const normalized = value ?? null;
    (values as any)[field] = normalized;
    updateSet[field] = normalized;
  };
  textFields.forEach(assignNullable);

  if (user.lastSignedIn !== undefined) { values.lastSignedIn = user.lastSignedIn; updateSet.lastSignedIn = user.lastSignedIn; }
  
  // 관리자 여부 확인 (환경변수의 OWNER_OPEN_ID와 일치하면 admin 부여)
  if (user.role !== undefined) { values.role = user.role; updateSet.role = user.role; }
  else if (user.openId === ENV.ownerOpenId) { values.role = "admin"; updateSet.role = "admin"; }
  
  if (!values.lastSignedIn) values.lastSignedIn = new Date();
  if (Object.keys(updateSet).length === 0) updateSet.lastSignedIn = new Date();

  // openId가 충돌(중복)될 경우 정보를 업데이트
  await db.insert(users).values(values).onConflictDoUpdate({ target: users.openId, set: updateSet });
}

// * Kakao OpenID로 사용자 정보를 조회하는 함수
export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

// * 모든 사용자 목록을 최신순으로 가져오는 함수 (관리자용)
export async function getAllUsers() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(users).orderBy(desc(users.createdAt));
}

// * 특정 ID의 사용자를 삭제하는 함수 (연관 데이터 포함)
export async function deleteUser(id: number) {
  const db = await getDb();
  if (!db) throw new Error("DB 사용 불가능");

  // 1. 프로필 삭제
  await db.delete(profiles).where(eq(profiles.userId, id));
  
  // 2. 게시글 삭제 (게시글에 달린 댓글, 좋아요 등은 별도 처리가 필요할 수 있으나, 
  // 여기서는 사용자가 작성한 게시글만 삭제함. 게시글 삭제 시 게시글 ID를 참조하는 다른 테이블들도 정리)
  const userPosts = await db.select({ id: posts.id }).from(posts).where(eq(posts.authorId, id));
  for (const post of userPosts) {
    await deletePost(post.id);
  }

  // 3. 사용자가 작성한 댓글 삭제
  await db.delete(comments).where(eq(comments.authorId, id));

  // 4. 좋아요 및 북마크 삭제
  await db.delete(likes).where(eq(likes.userId, id));
  await db.delete(bookmarks).where(eq(bookmarks.userId, id));

  // 5. 모집 신청 내역 삭제
  await db.delete(applications).where(eq(applications.applicantId, id));

  // 6. 주고받은 메시지 삭제
  await db.delete(messages).where(or(eq(messages.senderId, id), eq(messages.receiverId, id)));

  // 7. 최종적으로 사용자 계정 삭제
  await db.delete(users).where(eq(users.id, id));
}

// ─── 프로필(Profiles) 관련 함수 ───────────────────────────────────────────────

// * 특정 사용자의 프로필 정보를 조회하는 함수 (유저 정보 포함)
export async function getProfileByUserId(userId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db
    .select({
      profile: profiles,
      name: users.name,
      avatarUrl: users.avatarUrl,
      email: users.email,
    })
    .from(users)
    .leftJoin(profiles, eq(users.id, profiles.userId))
    .where(eq(users.id, userId))
    .limit(1);
  return result.length > 0 ? result[0] : undefined;
}

// * 프로필 정보를 생성하거나 업데이트하는 함수
export async function upsertProfile(data: InsertProfile & { avatarUrl?: string | null }) {
  const db = await getDb();
  if (!db) throw new Error("DB 사용 불가능");

  const { avatarUrl, ...profileData } = data;

  // 1. 프로필 정보 업데이트
  await db
    .insert(profiles)
    .values(profileData)
    .onConflictDoUpdate({
      target: profiles.userId,
      set: {
        department: profileData.department,
        grade: profileData.grade,
        bio: profileData.bio,
        keywords: profileData.keywords,
      },
    });

  // 2. 아바타 URL이 제공된 경우 유저 정보 업데이트
  if (avatarUrl !== undefined) {
    await db.update(users).set({ avatarUrl }).where(eq(users.id, data.userId));
  }

  return getProfileByUserId(data.userId);
}

// ─── 게시글(Posts) 관련 함수 ────────────────────────────────────────────────────

// * 게시글 목록을 조회하는 함수 (좋아요/댓글 수 포함)
// * 게시글 목록을 조회하는 함수 (좋아요/댓글 수 포함)
export async function listPosts(opts: {
  category?: "동아리" | "학회" | "스터디";
  keyword?: string;
  search?: string;
  status?: "모집중" | "마감";
  sort?: "latest" | "deadline";
  limit?: number;
  offset?: number;

  startDate?: string;                   
  endDate?: string;                     
  department?: string;                   
  sortBy?: "views" | "recommended"; 
}) {
  const db = await getDb();
  if (!db) return [];

  const conditions = [];
  try {
    if (opts.category) conditions.push(eq(posts.category, opts.category));
    
    // 마감된 글 제외 필터 (일반 목록 조회 시 기본 적용)
    // 명시적으로 '마감'을 요청하지 않은 경우, 마감된 글은 제외함
    if (opts.status === "마감") {
      conditions.push(eq(posts.status, "마감"));
    } else {
      // '모집중' 이거나 상태 필터가 없는 경우
      conditions.push(and(
        eq(posts.status, "모집중"),
        or(sql`${posts.deadline} IS NULL`, sql`${posts.deadline} > NOW()`)
      ));
    }
    
    if (opts.keyword) {
      conditions.push(like(posts.keywords, `%${opts.keyword}%`));
    }
    
    if (opts.search) {
      conditions.push(
        or(
          like(posts.title, `%${opts.search}%`),
          like(posts.keywords, `%${opts.search}%`)
        )
      );
    }

    // 작성 날짜 필터 
    if (opts.startDate) {
      const startDate = new Date(opts.startDate);
      conditions.push(gte(posts.createdAt, startDate));
    }
    if (opts.endDate) {
      const endDate = new Date(opts.endDate);
      endDate.setDate(endDate.getDate() + 1); 
      conditions.push(lt(posts.createdAt, endDate));
    }

    // 학과 필터 
    if (opts.department) {
      conditions.push(
        inArray(
          posts.authorId,
          db.select({ userId: profiles.userId })
            .from(profiles)
            .where(eq(profiles.department, opts.department))
        )
      );
    }

    // 마감임박 정렬 시 진짜 마감이 임박한 글(24시간 이내)만 보기
    if (opts.sort === "deadline") {
      const now = new Date();
      const tomorrow = new Date();
      tomorrow.setHours(tomorrow.getHours() + 24);
      conditions.push(and(
        isNotNull(posts.deadline),
        gte(posts.deadline, now),
        lt(posts.deadline, tomorrow)
      ));
    }

    const orderByExpr =                          
      opts.sortBy === "views"
        ? desc(posts.viewCount)
        : opts.sortBy === "recommended"
        ? desc(sql<number>`(SELECT count(*)::int FROM likes WHERE likes."postId" = posts.id)`)
        : opts.sort === "deadline"
        ? sql`CASE WHEN ${posts.deadline} IS NULL THEN 1 ELSE 0 END, ${posts.deadline} ASC`
        : desc(posts.createdAt);

    const query = db
      .select({
        post: posts,
        authorName: users.name,
        authorAvatarUrl: users.avatarUrl,
        likeCount: sql<number>`(SELECT count(*)::int FROM likes WHERE likes."postId" = posts.id)`,
        commentCount: sql<number>`(SELECT count(*)::int FROM comments WHERE comments."postId" = posts.id)`,
      })
      .from(posts)
      .leftJoin(users, eq(posts.authorId, users.id))
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(orderByExpr)                      
      .limit(opts.limit ?? 20)
      .offset(opts.offset ?? 0);

    const result = await query;
    return result.map(r => ({
      ...r,
      likeCount: Number(r.likeCount || 0),
      commentCount: Number(r.commentCount || 0),
    }));
  } catch (error) {
    console.warn("[Database] listPosts 쿼리 실패 (테이블 부재 가능성):", error);
    try {
      const fallbackQuery = db
        .select({ post: posts, authorName: users.name })
        .from(posts)
        .leftJoin(users, eq(posts.authorId, users.id))
        .where(conditions.length > 0 ? and(...conditions) : undefined)
        .limit(opts.limit ?? 20);
      const res = await fallbackQuery;
      return res.map(r => ({ ...r, likeCount: 0, commentCount: 0 }));
    } catch (e) {
      return [];
    }
  }
}

// * 게시글 상세 정보(작성자 정보 포함)를 조회하는 함수
export async function getPostById(id: number, userId?: number) {
  const db = await getDb();
  if (!db) return undefined;
  
  try {
    // 1. 기본 게시글 정보 조회
    const result = await db
      .select({
        post: posts,
        authorName: users.name,
        authorOpenId: users.openId,
        authorAvatarUrl: users.avatarUrl,
        authorKeywords: profiles.keywords,
      })
      .from(posts)
      .leftJoin(users, eq(posts.authorId, users.id))
      .leftJoin(profiles, eq(users.id, profiles.userId))
      .where(eq(posts.id, id))
      .limit(1);

    if (result.length === 0) return undefined;
    const postData = result[0];

    // 2. 좋아요 및 북마크 카운트 조회 (개별 에러 처리)
    let likeCount = 0;
    let bookmarkCount = 0;
    let isLiked = false;
    let isBookmarked = false;

    try {
      const lRes = await db.select({ count: sql<number>`count(*)::int` }).from(likes).where(eq(likes.postId, id));
      likeCount = Number(lRes[0]?.count || 0);
      if (userId) {
        const uLike = await db.select().from(likes).where(and(eq(likes.userId, userId), eq(likes.postId, id))).limit(1);
        isLiked = uLike.length > 0;
      }
    } catch { /* ignore */ }

    try {
      const bRes = await db.select({ count: sql<number>`count(*)::int` }).from(bookmarks).where(eq(bookmarks.postId, id));
      bookmarkCount = Number(bRes[0]?.count || 0);
      if (userId) {
        const uBookmark = await db.select().from(bookmarks).where(and(eq(bookmarks.userId, userId), eq(bookmarks.postId, id))).limit(1);
        isBookmarked = uBookmark.length > 0;
      }
    } catch { /* ignore */ }

    return {
      ...postData,
      likeCount,
      bookmarkCount,
      isLiked,
      isBookmarked,
    };
  } catch (error) {
    console.error("[Database] getPostById 에러:", error);
    return undefined;
  }
}

// * 새로운 게시글을 작성하는 함수
export async function createPost(data: InsertPost) {
  const db = await getDb();
  if (!db) throw new Error("DB 사용 불가능");
  const result = await db.insert(posts).values(data).returning({ id: posts.id });
  return getPostById(result[0].id);
}

// * 게시글을 수정하는 함수
export async function updatePost(id: number, data: Partial<InsertPost>) {
  const db = await getDb();
  if (!db) throw new Error("DB 사용 불가능");
  await db.update(posts).set(data).where(eq(posts.id, id));
  return getPostById(id);
}

// * 게시글을 삭제하는 함수
export async function deletePost(id: number) {
  const db = await getDb();
  if (!db) throw new Error("DB 사용 불가능");
  await db.delete(posts).where(eq(posts.id, id));
}

// * 조회수를 1 증가시키는 함수
export async function incrementViewCount(id: number) {
  const db = await getDb();
  if (!db) return;
  await db.update(posts).set({ viewCount: sql`COALESCE(${posts.viewCount}, 0) + 1` }).where(eq(posts.id, id));
}

// * 특정 작성자가 쓴 게시글 목록을 조회하는 함수
export async function getPostsByAuthor(authorId: number) {
  const db = await getDb();
  if (!db) return [];
  
  try {
    const result = await db
      .select({
        post: posts,
        authorName: users.name,
        authorAvatarUrl: users.avatarUrl,
        likeCount: sql<number>`(SELECT count(*)::int FROM likes WHERE likes."postId" = posts.id)`,
        commentCount: sql<number>`(SELECT count(*)::int FROM comments WHERE comments."postId" = posts.id)`,
      })
      .from(posts)
      .leftJoin(users, eq(posts.authorId, users.id))
      .where(eq(posts.authorId, authorId))
      .orderBy(desc(posts.createdAt));
      
    return result.map(r => ({
      ...r,
      likeCount: Number(r.likeCount || 0),
      commentCount: Number(r.commentCount || 0),
    }));
  } catch (error) {
    console.warn("[Database] getPostsByAuthor 쿼리 실패:", error);
    const fallback = await db.select().from(posts).where(eq(posts.authorId, authorId)).orderBy(desc(posts.createdAt));
    return fallback.map(p => ({ post: p, authorName: null, likeCount: 0, commentCount: 0 }));
  }
}

// ─── 댓글(Comments) 관련 함수 ───────────────────────────────────────────────────

// * 특정 게시글의 모든 댓글을 최신순으로 조회하는 함수
export async function getCommentsByPost(postId: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select({
      comment: comments,
      authorName: users.name,
      authorAvatarUrl: users.avatarUrl,
    })
    .from(comments)
    .leftJoin(users, eq(comments.authorId, users.id))
    .where(eq(comments.postId, postId))
    .orderBy(comments.createdAt);
}

// * 새로운 댓글을 작성하는 함수
export async function createComment(data: InsertComment) {
  const db = await getDb();
  if (!db) throw new Error("DB 사용 불가능");
  const result = await db.insert(comments).values(data).returning();
  return result[0];
}

// * 댓글을 삭제하는 함수
export async function deleteComment(id: number, userId: number) {
  const db = await getDb();
  if (!db) throw new Error("DB 사용 불가능");
  await db.delete(comments).where(and(eq(comments.id, id), eq(comments.authorId, userId)));
}

// ─── 좋아요 및 북마크(Likes & Bookmarks) 관련 함수 ───────────────────────────────

// * 좋아요 토글 함수
export async function toggleLike(userId: number, postId: number) {
  const db = await getDb();
  if (!db) throw new Error("DB 사용 불가능");
  
  const existing = await db
    .select()
    .from(likes)
    .where(and(eq(likes.userId, userId), eq(likes.postId, postId)))
    .limit(1);

  if (existing.length > 0) {
    await db.delete(likes).where(and(eq(likes.userId, userId), eq(likes.postId, postId)));
    return { liked: false };
  } else {
    await db.insert(likes).values({ userId, postId });
    return { liked: true };
  }
}

// * 북마크 토글 함수
export async function toggleBookmark(userId: number, postId: number) {
  const db = await getDb();
  if (!db) throw new Error("DB 사용 불가능");
  
  const existing = await db
    .select()
    .from(bookmarks)
    .where(and(eq(bookmarks.userId, userId), eq(bookmarks.postId, postId)))
    .limit(1);

  if (existing.length > 0) {
    await db.delete(bookmarks).where(and(eq(bookmarks.userId, userId), eq(bookmarks.postId, postId)));
    return { bookmarked: false };
  } else {
    await db.insert(bookmarks).values({ userId, postId });
    return { bookmarked: true };
  }
}

// * 사용자가 북마크한 게시글 목록을 조회하는 함수
export async function getBookmarkedPosts(userId: number) {
  const db = await getDb();
  if (!db) return [];
  
  try {
    const result = await db
      .select({
        post: posts,
        authorName: users.name,
        authorAvatarUrl: users.avatarUrl,
        likeCount: sql<number>`(SELECT count(*)::int FROM likes WHERE likes."postId" = posts.id)`,
        commentCount: sql<number>`(SELECT count(*)::int FROM comments WHERE comments."postId" = posts.id)`,
      })
      .from(bookmarks)
      .innerJoin(posts, eq(bookmarks.postId, posts.id))
      .leftJoin(users, eq(posts.authorId, users.id))
      .where(eq(bookmarks.userId, userId))
      .orderBy(desc(bookmarks.createdAt));
      
    return result.map(r => ({
      ...r,
      likeCount: Number(r.likeCount || 0),
      commentCount: Number(r.commentCount || 0),
    }));
  } catch (error) {
    console.warn("[Database] getBookmarkedPosts 쿼리 실패:", error);
    try {
      const fallback = await db
        .select({ post: posts, authorName: users.name })
        .from(bookmarks)
        .innerJoin(posts, eq(bookmarks.postId, posts.id))
        .leftJoin(users, eq(posts.authorId, users.id))
        .where(eq(bookmarks.userId, userId));
      return fallback.map(r => ({ ...r, likeCount: 0, commentCount: 0 }));
    } catch (e) {
      return [];
    }
  }
}

// ─── 모집 신청(Applications) 관련 함수 ──────────────────────────────────────────

// * 특정 유저가 해당 게시글에 이미 신청했는지 확인하는 함수
export async function getApplicationByPostAndUser(postId: number, applicantId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db
    .select()
    .from(applications)
    .where(and(eq(applications.postId, postId), eq(applications.applicantId, applicantId)))
    .limit(1);
  return result.length > 0 ? result[0] : undefined;
}

// * 모집 신청서를 생성하는 함수
export async function createApplication(data: InsertApplication) {
  const db = await getDb();
  if (!db) throw new Error("DB 사용 불가능");
  const result = await db.insert(applications).values(data).returning();
  return result[0];
}

// * 특정 게시물에 달린 모든 신청서 목록을 조회하는 함수 (작성자용)
export async function getApplicationsByPost(postId: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select({
      application: applications,
      applicantName: users.name,
      applicantOpenId: users.openId,
      applicantId: users.id,
    })
    .from(applications)
    .leftJoin(users, eq(applications.applicantId, users.id))
    .where(eq(applications.postId, postId))
    .orderBy(desc(applications.createdAt));
}

// * 특정 사용자가 신청한 내역들을 조회하는 함수 (내 신청 현황용)
export async function getApplicationsByUser(applicantId: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select({
      application: applications,
      post: posts,
    })
    .from(applications)
    .leftJoin(posts, eq(applications.postId, posts.id))
    .where(eq(applications.applicantId, applicantId))
    .orderBy(desc(applications.createdAt));
}

// * 신청서의 상태(수락/거절)를 업데이트하는 함수
export async function updateApplicationStatus(
  id: number,
  status: Application["status"]
) {
  const db = await getDb();
  if (!db) throw new Error("DB 사용 불가능");
  await db.update(applications).set({ status }).where(eq(applications.id, id));
  const rows = await db.select().from(applications).where(eq(applications.id, id)).limit(1);
  return rows[0];
}

// ─── 추천 시스템(Recommendation) 관련 함수 ───────────────────────────────────────

// * 사용자의 관심 키워드와 매칭되는 추천 게시글을 가져오는 함수
export async function getRecommendedPosts(userId: number, limit = 6) {
  const db = await getDb();
  if (!db) return [];

  try {
    // 사용자 프로필 키워드 조회
    const profile = await getProfileByUserId(userId);
    
    // 기본 쿼리 베이스 (좋아요/댓글 수 포함)
    const baseQuery = db
      .select({
        post: posts,
        authorName: users.name,
        authorAvatarUrl: users.avatarUrl,
        likeCount: sql<number>`(SELECT count(*)::int FROM likes WHERE likes."postId" = posts.id)`,
        commentCount: sql<number>`(SELECT count(*)::int FROM comments WHERE comments."postId" = posts.id)`,
      })
      .from(posts)
      .leftJoin(users, eq(posts.authorId, users.id))
      .where(and(
        eq(posts.status, "모집중"),
        or(sql`${posts.deadline} IS NULL`, sql`${posts.deadline} > NOW()`)
      ));

    if (!profile?.keywords) {
      const result = await baseQuery.orderBy(desc(posts.createdAt)).limit(limit);
      return result.map(r => ({ ...r, likeCount: Number(r.likeCount || 0), commentCount: Number(r.commentCount || 0) }));
    }

    let userKeywords: string[] = [];
    try { userKeywords = JSON.parse(profile.keywords); } catch { userKeywords = []; }

    if (userKeywords.length === 0) {
      const result = await baseQuery.orderBy(desc(posts.createdAt)).limit(limit);
      return result.map(r => ({ ...r, likeCount: Number(r.likeCount || 0), commentCount: Number(r.commentCount || 0) }));
    }

    // 키워드 매칭
    const keywordConditions = userKeywords.map((kw) => like(posts.keywords, `%${kw}%`));
    const allPosts = await baseQuery
      .where(and(
        eq(posts.status, "모집중"),
        or(sql`${posts.deadline} IS NULL`, sql`${posts.deadline} > NOW()`),
        or(...keywordConditions)
      ))
      .orderBy(desc(posts.createdAt))
      .limit(limit * 3);

    // 매칭 점수 계산
    const scored = allPosts.map((row) => {
      let score = 0;
      try {
        const postKws: string[] = JSON.parse(row.post.keywords ?? "[]");
        for (const uk of userKeywords) {
          if (postKws.some((pk) => pk.toLowerCase().includes(uk.toLowerCase()))) score++;
        }
      } catch { /* ignore */ }
      return { 
        ...row, 
        likeCount: Number(row.likeCount || 0), 
        commentCount: Number(row.commentCount || 0),
        score 
      };
    });

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, limit);
  } catch (error) {
  }
}

// * 모든 게시글에서 고유한 키워드 목록을 가져오는 함수 (자동완성용)
export async function getAllKeywords(query?: string) {
  const db = await getDb();
  if (!db) return [];

  try {
    const allPosts = await db.select({ keywords: posts.keywords }).from(posts);
    const keywordSet = new Set<string>();
    
    allPosts.forEach((p) => {
      if (p.keywords) {
        try {
          const kws: string[] = JSON.parse(p.keywords);
          kws.forEach((kw) => {
            if (!query || kw.toLowerCase().includes(query.toLowerCase())) {
              keywordSet.add(kw);
            }
          });
        } catch { /* ignore */ }
      }
    });
    
    return Array.from(keywordSet).slice(0, 10); // 최대 10개 제안
  } catch (error) {
    console.warn("[Database] getAllKeywords 실패:", error);
    return [];
  }
}

// ─── 메시지(Messages) 관련 함수 ────────────────────────────────────────────────

// * 메시지를 전송하는 함수
export async function sendMessage(data: InsertMessage) {
  const db = await getDb();
  if (!db) throw new Error("DB 사용 불가능");
  const result = await db.insert(messages).values(data).returning();
  return result[0];
}

// * 두 사용자 간의 메시지 내역을 조회하는 함수
export async function getMessages(userId: number, otherUserId: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(messages)
    .where(
      or(
        and(eq(messages.senderId, userId), eq(messages.receiverId, otherUserId)),
        and(eq(messages.senderId, otherUserId), eq(messages.receiverId, userId))
      )
    )
    .orderBy(messages.createdAt);
}

// * 나의 대화 목록을 조회하는 함수 (최근 메시지 포함)
export async function getConversations(userId: number) {
  const db = await getDb();
  if (!db) return [];

  // 1. 내가 참여한 모든 메시지의 상대방 ID 목록 가져오기
  const userMessages = await db
    .select({
      senderId: messages.senderId,
      receiverId: messages.receiverId,
    })
    .from(messages)
    .where(or(eq(messages.senderId, userId), eq(messages.receiverId, userId)));

  const otherUserIds = Array.from(
    new Set(
      userMessages.map((m) => (m.senderId === userId ? m.receiverId : m.senderId))
    )
  );

  if (otherUserIds.length === 0) return [];

  // 2. 상대방 정보 및 최근 메시지 가져오기
  const conversations = await Promise.all(
    otherUserIds.map(async (otherId) => {
      const otherUser = await db.select().from(users).where(eq(users.id, otherId)).limit(1);
      const lastMsg = await db
        .select()
        .from(messages)
        .where(
          or(
            and(eq(messages.senderId, userId), eq(messages.receiverId, otherId)),
            and(eq(messages.senderId, otherId), eq(messages.receiverId, userId))
          )
        )
        .orderBy(desc(messages.createdAt))
        .limit(1);
      
      const unreadCount = await db
        .select({ count: sql`count(*)` })
        .from(messages)
        .where(
          and(
            eq(messages.senderId, otherId),
            eq(messages.receiverId, userId),
            eq(messages.isRead, 0)
          )
        );

      return {
        otherUser: otherUser[0],
        lastMessage: lastMsg[0],
        unreadCount: Number((unreadCount[0] as any).count || 0),
      };
    })
  );

  // 최근 메시지 순으로 정렬
  return conversations.sort(
    (a, b) =>
      (b.lastMessage?.createdAt.getTime() || 0) -
      (a.lastMessage?.createdAt.getTime() || 0)
  );
}

// * 메시지를 읽음 처리하는 함수
export async function markMessagesAsRead(userId: number, otherUserId: number) {
  const db = await getDb();
  if (!db) return;
  await db
    .update(messages)
    .set({ isRead: 1 })
    .where(
      and(
        eq(messages.senderId, otherUserId),
        eq(messages.receiverId, userId),
        eq(messages.isRead, 0)
      )
    );
}

// * 메시지를 삭제하는 함수
export async function deleteMessage(id: number, userId: number) {
  const db = await getDb();
  if (!db) throw new Error("DB 사용 불가능");
  await db.delete(messages).where(and(eq(messages.id, id), eq(messages.senderId, userId)));
}

// * 메시지를 수정하는 함수
export async function updateMessage(id: number, userId: number, content: string) {
  const db = await getDb();
  if (!db) throw new Error("DB 사용 불가능");
  await db
    .update(messages)
    .set({ content })
    .where(and(eq(messages.id, id), eq(messages.senderId, userId)));
}

// * 총 읽지 않은 메시지 수를 조회하는 함수
export async function getTotalUnreadCount(userId: number) {
  const db = await getDb();
  if (!db) return 0;
  const result = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(messages)
    .where(and(eq(messages.receiverId, userId), eq(messages.isRead, 0)));
  return Number(result[0]?.count || 0);
}

