-- ============================================================================
-- 0005_auth_redesign.sql (Idempotent Version)
-- ============================================================================

-- 1) departments
CREATE TABLE IF NOT EXISTS "departments" (
  "id"        serial PRIMARY KEY NOT NULL,
  "name"      varchar(100) NOT NULL,
  "college"   varchar(100),
  "campus"    varchar(20) DEFAULT '글로벌' NOT NULL,
  "createdAt" timestamp DEFAULT now() NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS "departments_name_unique" ON "departments" ("name");

INSERT INTO "departments" ("name", "college") VALUES
  ('철학과',                              '인문대학'),
  ('사학과',                              '인문대학'),
  ('언어인지과학과',                      '인문대학'),
  ('폴란드학과',                          '국제지역대학'),
  ('루마니아학과',                        '국제지역대학'),
  ('체코·슬로바키아학과',                 '국제지역대학'),
  ('헝가리학과',                          '국제지역대학'),
  ('세르비아·크로아티아학과',             '국제지역대학'),
  ('그리스·불가리아학과',                 '국제지역대학'),
  ('중앙아시아학과',                      '국제지역대학'),
  ('아프리카학부',                        '국제지역대학'),
  ('우크라이나학과',                      '국제지역대학'),
  ('한국학과',                            '국제지역대학'),
  ('Global Business & Technology학부',    '국제금융대학'),
  ('국제금융학과',                        '국제금융대학'),
  ('수학과',                              '자연과학대학'),
  ('통계학과',                            '자연과학대학'),
  ('전자물리학과',                        '자연과학대학'),
  ('환경학과',                            '자연과학대학'),
  ('생명공학과',                          '자연과학대학'),
  ('화학과',                              '자연과학대학'),
  ('컴퓨터공학부',                        '공과대학'),
  ('정보통신공학과',                      '공과대학'),
  ('반도체전자공학부',                    '공과대학'),
  ('산업경영공학과',                      '공과대학'),
  ('바이오메디컬공학부',                  '공과대학'),
  ('융합인재학부',                        '융합인재대학'),
  ('디지털콘텐츠학부',                    '바이오메디컬공학·디지털콘텐츠대학'),
  ('투어리즘 & 웰니스학부',               '글로벌스포츠·문화산업대학'),
  ('글로벌스포츠산업학부',                '글로벌스포츠·문화산업대학'),
  ('AI데이터융합학부',                    'AI융합대학'),
  ('Finance & AI융합학부',                'AI융합대학'),
  ('기후변화융합학부',                    '기후변화융합대학'),
  ('자유전공학부(글로벌)',                '자유전공학부')
ON CONFLICT ("name") DO NOTHING;

-- 2) users 보강 (Safe Alter)
DO $$ BEGIN
  ALTER TABLE "users" ADD COLUMN "status" varchar(20) DEFAULT 'pending' NOT NULL;
EXCEPTION WHEN duplicate_column THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "users" ADD COLUMN "realName" varchar(50);
EXCEPTION WHEN duplicate_column THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "users" ADD COLUMN "studentId" varchar(10);
EXCEPTION WHEN duplicate_column THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "users" ADD COLUMN "admissionYear" smallint;
EXCEPTION WHEN duplicate_column THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "users" ADD COLUMN "departmentId" integer;
EXCEPTION WHEN duplicate_column THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "users" ADD COLUMN "verifiedEmail" varchar(320);
EXCEPTION WHEN duplicate_column THEN NULL; END $$;

UPDATE "users" SET "status" = 'verified' WHERE "createdAt" < now() AND "status" = 'pending';

CREATE UNIQUE INDEX IF NOT EXISTS "users_studentId_unique" ON "users" ("studentId") WHERE "studentId" IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS "users_verifiedEmail_unique" ON "users" ("verifiedEmail") WHERE "verifiedEmail" IS NOT NULL;
CREATE INDEX IF NOT EXISTS "users_status_idx" ON "users" ("status");

DO $$ BEGIN
  ALTER TABLE "users" ADD CONSTRAINT "users_departmentId_fk" FOREIGN KEY ("departmentId") REFERENCES "departments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 3) emailVerifications
CREATE TABLE IF NOT EXISTS "emailVerifications" (
  "id"          serial PRIMARY KEY NOT NULL,
  "userId"      integer NOT NULL,
  "email"       varchar(320) NOT NULL,
  "codeHash"    varchar(128) NOT NULL,
  "attempts"    smallint DEFAULT 0 NOT NULL,
  "expiresAt"   timestamp NOT NULL,
  "verifiedAt"  timestamp,
  "consumedAt"  timestamp,
  "ipAddress"   varchar(45),
  "userAgent"   text,
  "createdAt"   timestamp DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "emailVerifications_email_createdAt_idx" ON "emailVerifications" ("email", "createdAt" DESC);
CREATE INDEX IF NOT EXISTS "emailVerifications_userId_idx" ON "emailVerifications" ("userId");

DO $$ BEGIN
  ALTER TABLE "emailVerifications" ADD CONSTRAINT "emailVerifications_userId_fk" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 4) verificationTokens
CREATE TABLE IF NOT EXISTS "verificationTokens" (
  "jti"             varchar(64)  PRIMARY KEY NOT NULL,
  "userId"          integer NOT NULL,
  "purpose"         varchar(40) NOT NULL,
  "verificationId"  integer NOT NULL,
  "expiresAt"       timestamp NOT NULL,
  "consumedAt"      timestamp,
  "createdAt"       timestamp DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "verificationTokens_userId_idx" ON "verificationTokens" ("userId");

DO $$ BEGIN
  ALTER TABLE "verificationTokens" ADD CONSTRAINT "verificationTokens_userId_fk" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 5) refreshTokens
CREATE TABLE IF NOT EXISTS "refreshTokens" (
  "id"          serial PRIMARY KEY NOT NULL,
  "userId"      integer NOT NULL,
  "tokenHash"   varchar(128) NOT NULL,
  "expiresAt"   timestamp NOT NULL,
  "revokedAt"   timestamp,
  "revokedReason" varchar(40),
  "replacedBy"  integer,
  "ipAddress"   varchar(45),
  "userAgent"   text,
  "createdAt"   timestamp DEFAULT now() NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS "refreshTokens_tokenHash_unique" ON "refreshTokens" ("tokenHash");
CREATE INDEX IF NOT EXISTS "refreshTokens_userId_idx" ON "refreshTokens" ("userId");

DO $$ BEGIN
  ALTER TABLE "refreshTokens" ADD CONSTRAINT "refreshTokens_userId_fk" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 6) auditLog
CREATE TABLE IF NOT EXISTS "auditLog" (
  "id"          serial PRIMARY KEY NOT NULL,
  "userId"      integer,
  "action"      varchar(60) NOT NULL,
  "ipAddress"   varchar(45),
  "userAgent"   text,
  "metadata"    text,
  "createdAt"   timestamp DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "auditLog_userId_createdAt_idx" ON "auditLog" ("userId", "createdAt" DESC);
CREATE INDEX IF NOT EXISTS "auditLog_action_createdAt_idx" ON "auditLog" ("action", "createdAt" DESC);

DO $$ BEGIN
  ALTER TABLE "auditLog" ADD CONSTRAINT "auditLog_userId_fk" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
