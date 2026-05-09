import {
  integer,
  pgTable,
  text,
  timestamp,
  varchar,
  serial,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: varchar("role", { length: 20 }).$type<"user" | "admin">().default("user").notNull(),
  isVerified: integer("isVerified").$type<0 | 1>().default(0).notNull(), // 0: false, 1: true
  verifiedEmail: text("verifiedEmail"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().$onUpdateFn(() => new Date()).notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

// 이메일 인증 테이블
export const emailVerifications = pgTable("email_verifications", {
  id: serial("id").primaryKey(),
  userId: integer("userId").notNull(),
  email: text("email").notNull(),
  code: varchar("code", { length: 6 }).notNull(),
  expiresAt: timestamp("expiresAt").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type EmailVerification = typeof emailVerifications.$inferSelect;
export type InsertEmailVerification = typeof emailVerifications.$inferInsert;

// 사용자 프로필 테이블
export const profiles = pgTable("profiles", {
  id: serial("id").primaryKey(),
  userId: integer("userId").notNull().unique(),
  department: varchar("department", { length: 100 }),
  grade: varchar("grade", { length: 20 }).$type<"1" | "2" | "3" | "4" | "대학원">(),
  bio: text("bio"),
  keywords: text("keywords"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().$onUpdateFn(() => new Date()).notNull(),
});

export type Profile = typeof profiles.$inferSelect;
export type InsertProfile = typeof profiles.$inferInsert;

// 모집 게시글 테이블
export const posts = pgTable("posts", {
  id: serial("id").primaryKey(),
  authorId: integer("authorId").notNull(),
  category: varchar("category", { length: 50 }).$type<"동아리" | "학회" | "스터디">().notNull(),
  title: varchar("title", { length: 200 }).notNull(),
  content: text("content").notNull(),
  capacity: integer("capacity").notNull().default(10),
  deadline: timestamp("deadline"),
  keywords: text("keywords"),
  meetingType: varchar("meetingType", { length: 50 }).$type<"온라인" | "오프라인" | "온오프라인" | "미정">().default("미정").notNull(),
  status: varchar("status", { length: 20 }).$type<"모집중" | "마감">().default("모집중").notNull(),
  viewCount: integer("viewCount").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().$onUpdateFn(() => new Date()).notNull(),
});

export type Post = typeof posts.$inferSelect;
export type InsertPost = typeof posts.$inferInsert;

// 신청 테이블
export const applications = pgTable(
  "applications",
  {
    id: serial("id").primaryKey(),
    postId: integer("postId").notNull(),
    applicantId: integer("applicantId").notNull(),
    introduction: text("introduction"), // 한 줄 소개
    status: varchar("status", { length: 20 }).$type<"대기중" | "수락" | "거절">().default("대기중").notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().$onUpdateFn(() => new Date()).notNull(),
  },
  (table) => [
    uniqueIndex("unique_application").on(table.postId, table.applicantId),
  ]
);

export type Application = typeof applications.$inferSelect;
export type InsertApplication = typeof applications.$inferInsert;

// 메시지(쪽지) 테이블
export const messages = pgTable("messages", {
  id: serial("id").primaryKey(),
  senderId: integer("senderId").notNull(),
  receiverId: integer("receiverId").notNull(),
  postId: integer("postId"), // 어떤 모집글 관련 메시지인지 (옵션)
  content: text("content").notNull(),
  isRead: integer("isRead").$type<0 | 1>().default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Message = typeof messages.$inferSelect;
export type InsertMessage = typeof messages.$inferInsert;
