# HUFSquare — 한국외대 글로벌 커뮤니티

한국외국어대학교 재학생을 대상으로 하는 **실명 기반 모집 커뮤니티** 웹 서비스입니다.
동아리 · 학회 · 스터디 모집글을 올리고, 관심 키워드 기반으로 추천받고, 신청 · 쪽지를 통해 연결될 수 있습니다.

---

## 목차

- [기술 스택](#기술-스택)
- [프로젝트 구조](#프로젝트-구조)
- [데이터베이스 스키마](#데이터베이스-스키마)
- [백엔드 API](#백엔드-api)
- [프론트엔드 페이지](#프론트엔드-페이지)
- [주요 기능](#주요-기능)
- [시작하기](#시작하기)
- [👨‍💻 팀원 개발 가이드](#-팀원-개발-가이드-quick-start)
- [환경 변수](#환경-변수)
- [테스트](#테스트)
- [배포](#배포)
- [프로덕션 배포 전 체크리스트](#프로덕션-배포-전-체크리스트)

---

## 기술 스택

| 영역 | 기술 |
|---|---|
| **프론트엔드** | React 19.2, Vite 7, wouter (라우팅), Tailwind CSS 4 + shadcn/ui (40+ Radix 컴포넌트), Framer Motion, React Hook Form + Zod, Recharts (지원자 통계), @dnd-kit/core (조직도 빌더 드래그) |
| **상태 관리** | tRPC + React Query (서버 상태), React Context (테마) |
| **백엔드** | Express 4, tRPC 11, Drizzle ORM, **Resend API (우선) + Nodemailer (SMTP 폴백)**, jose (JWT) |
| **인증** | Kakao OAuth 2.0 + HttpOnly 쿠키 + JWT (1년 단일; Access/Refresh 분리 예정) + 학교 이메일 인증 (6자리 코드, SHA-256 해시) |
| **데이터베이스** | PostgreSQL (21개 테이블) |
| **이미지 저장소** | Cloudinary |
| **테스트** | Vitest (50 케이스 — 권한 회귀·검증 토큰·rate limit·조직도 privacy 게이팅 등) |
| **패키지 매니저** | pnpm 10.4.1 |
| **빌드 도구** | esbuild (서버), Vite (클라이언트), cross-env (Windows 호환) |
| **배포** | Render.com |

---

## 프로젝트 구조

```
hufs-global-community/
├── client/                  # React 프론트엔드
│   ├── src/
│   │   ├── App.tsx              # 라우터 정의 + OnboardingGuard + Disabled 차단
│   │   ├── pages/               # 14개 페이지 (아래 "프론트엔드 페이지" 표 참조)
│   │   ├── pages/onboarding/    # Email / Verify / Profile (3단계 가입)
│   │   ├── components/          # Logo, Navbar, PostCard, MessageModal, ReportDialog, orgchart/ (조직도 빌더·트리·다이어그램·캔버스) 등
│   │   ├── components/ui/       # shadcn/ui 컴포넌트 (40+)
│   │   ├── lib/                 # tRPC 클라이언트, 유틸
│   │   ├── contexts/            # ThemeContext (다크모드)
│   │   ├── _core/hooks/useAuth.ts
│   │   └── const.ts             # 카카오 로그인 URL 동적 생성
│   └── public/logo.svg          # HUFSquare 부엉이 로고
│
├── server/                  # Express + tRPC 백엔드
│   ├── _core/
│   │   ├── index.ts                # 서버 진입점 + 부트업 검증 (JWT/SMTP/CORS)
│   │   ├── trpc.ts                 # 4단계 미들웨어 (public / protected / protectedVerified / admin)
│   │   ├── context.ts              # JWT 검증 + 사용자 조회
│   │   ├── oauth.ts                # Kakao OAuth 콜백 + 가입 상태 기반 리다이렉트
│   │   ├── cookies.ts              # 쿠키 설정
│   │   ├── env.ts                  # 환경변수 게이트웨이 + JWT/SMTP/CORS 헬퍼
│   │   ├── audit.ts                # AuditLog 헬퍼 (logAuditFromCtx / logAuditFromReq)
│   │   ├── rateLimit.ts            # 메모리 기반 sliding window
│   │   └── verificationToken.ts    # 검증 토큰 JWT 발급/검증
│   ├── routers.ts           # tRPC 13개 라우터 모듈
│   ├── db.ts                # DB 접근 함수
│   ├── email.ts             # Resend (우선) + Nodemailer SMTP (폴백) + 도메인 검증·해시
│   ├── storage.ts           # Cloudinary 이미지 업로드
│   ├── community.test.ts    # 통합 테스트 (16 케이스)
│   ├── email.test.ts        # 도메인·해시 검증 (9)
│   ├── rateLimit.test.ts    # sliding window (5)
│   ├── verificationToken.test.ts   # JWT 발급/위조 거부 (6)
│   └── auth.logout.test.ts  # 로그아웃 (1)
│
├── shared/                  # 프론트/백엔드 공용 (COOKIE_NAME 등)
│
├── drizzle/                 # ORM 스키마 & 마이그레이션
│   ├── schema.ts            # 21개 테이블 정의 (인증·콘텐츠·상호작용·그룹 시스템)
│   ├── 0000_*.sql ~ 0004_*.sql
│   ├── seeds/               # 데이터 시드 (학과 마스터 등) — pnpm db:seed
│   ├── _archive/            # drizzle-kit 흐름에서 제외된 참고용 SQL
│   └── meta/
├── scripts/applySeeds.ts    # pnpm db:seed 진입점
│
├── patches/                 # wouter@3.7.1 패치
├── package.json             # dev:server 는 cross-env 로 Windows 호환
├── drizzle.config.ts
├── vite.config.ts
├── vitest.config.ts
└── render.yaml              # Render 배포 설정
```

---

## 데이터베이스 스키마

`drizzle/schema.ts`에 정의:

### users — 정체성 + 가입 상태 머신
| 컬럼 | 타입 | 설명 |
|---|---|---|
| id | serial PK | |
| openId | varchar UNIQUE | Kakao OAuth ID |
| name, email, loginMethod | varchar | Kakao 닉네임·이메일 (참고용) |
| role | enum | `user` \| `admin` |
| **status** | enum | `pending` \| `verified` \| `disabled` — 권한 미들웨어가 분기 |
| **realName** | varchar(50) | 실명 (가입 단계 입력) |
| **studentId** | varchar(10) UNIQUE† | 학번 |
| **admissionYear** | smallint | 입학년도 |
| **departmentId** | int FK → departments | 학과 (정식 소유자) |
| **verifiedEmail** | varchar(320) UNIQUE† | 인증 통과한 `@hufs.ac.kr` 이메일 |
| avatarUrl | text | 프로필 이미지 |
| createdAt, updatedAt, lastSignedIn | timestamp | |

† partial unique — NULL 은 충돌 무관, 채워지면 1인 1계정 보장

### departments — 학과 마스터 (시드)
- 한국외대 글로벌캠 학과 34개 (`pnpm db:seed` 로 적용)

### profiles (users 1:1) — 자유 변경 영역
- bio (200자), grade, keywords (JSON 배열, 최대 10개)
- `department` 자유문자열 컬럼은 deprecated — `users.departmentId` 사용

### emailVerifications — 학교 이메일 인증 코드
- userId, email, codeHash (SHA-256), attempts ≤ 5, expiresAt (+5분), verifiedAt, consumedAt, ipAddress

### verificationTokens — 검증 토큰 1회용 보장
- jti PK (JWT 의 jti), userId, purpose, verificationId, expiresAt, consumedAt

### refreshTokens — Access/Refresh 회전·블랙리스트 (Step 6-b 에서 사용)
- tokenHash UNIQUE, revokedAt, revokedReason, replacedBy

### auditLog — 감사 로그
- userId, action, ipAddress, userAgent, metadata

### posts / comments / likes / bookmarks
- 게시글·댓글·반응 테이블
- `posts` 신규 컬럼: `formSchema` (JSONB, 커스텀 폼), `hasInterview` (면접 단계), `groupId` (그룹 연동), **`orgChart` (JSONB, 모집 직책 조직도), `orgChartSettings` (JSONB, 조직도 레이아웃·간격)**

### applications — 모집 신청
- `(postId, applicantId)` UNIQUE 로 중복 신청 차단
- status: `대기중` / `1차합격` / `수락` / `거절` (4단계)
- `answers` (JSONB, 폼 응답), `rejectReason` (text, 거절 사유)
- **조직도 컬럼**: `hopedPositionId`/`assignedPositionId` (지원자 희망 직책 / 작성자 확정 배치), `publicContactConsent`/`publicContact` (공개 조직도 연락처 공개 동의 + 내용)

### messages — 1:1 쪽지
- senderId, receiverId, postId(optional), content, isRead

### reports — 신고 (post / user / comment / message 4종)
- reporterId, targetType, targetId, reason, status (`pending`/`resolved`/`dismissed`)

### blocks — 사용자 차단
- `(blockerId, blockedId)` UNIQUE — 양방향 메시지·추천 알고리즘에서 차단 관계 반영

### calendarEvents — 마이 캘린더 일정
- `userId NULL = 공개 학사일정/공휴일, 값 있으면 개인 일정`
- category: `academic` / `personal` / `holiday`

### groups · groupRoles · groupMembers · groupAnnouncements · groupChatMessages
- **그룹 시스템** (동아리·스터디·프로젝트 그룹 단위 운영)
- `groups`: 고유 키(XXXX-XXXX-XXXX 형식), 카테고리, 설명
- `groupRoles`: 커스텀 지위/권한 (관리자가 정의)
- `groupMembers`: 가입자·역할
- `groupAnnouncements`: 그룹 공지
- `groupChatMessages`: 그룹 채팅 (소통 허브)

### 관계도

```
departments ─ 1:N → users (departmentId)
users ─┬─ 1:1 → profiles
       ├─ 1:N → posts, comments, likes, bookmarks, applications, messages
       ├─ 1:N → emailVerifications, verificationTokens, refreshTokens, auditLog
       ├─ 1:N → reports (reporterId), blocks (blockerId / blockedId)
       ├─ 1:N → calendarEvents
       └─ N:M → groups (via groupMembers + groupRoles)

posts ─┬─ 1:N → comments, likes, bookmarks, applications, messages
       └─ N:1 → groups (groupId, 모집 완료 시 자동 연동)

groups ─┬─ 1:N → groupRoles, groupMembers, groupAnnouncements, groupChatMessages
        └─ 1:N → calendarEvents (그룹 일정)
```

---

## 백엔드 API

`server/routers.ts`에 정의된 tRPC 라우터 — **13개 모듈**:

### `auth`
- `me` — 현재 로그인 사용자 조회
- `logout` — 쿠키 삭제
- `withdraw` — 회원 탈퇴 (본인 계정 삭제 + 쿠키 정리)
- `requestEmailVerification` — 학교 이메일 인증 코드 발송 (도메인 강제, Rate limit, 5분 유효)
- `verifyEmailCode` — 코드 검증 + 검증 토큰(JWT 30분) 발급
- `completeRegistration` — 검증 토큰 + 실명·학번·학과·입학년도 → `status='verified'` 전환 (트랜잭션)
- `getSmtpStatus` — SMTP 설정 상태

### `department`
- `list` — 학과 마스터 (publicProcedure, 회원가입·프로필 폼용)

### `profile`
- `get` / `getByUserId` / `upsert`

### `post`
- `list` / `get` (조회수 자동 증가) / `incrementView`
- `create` / `update` / `delete` — 작성자 또는 관리자만 (**조직도 `orgChart`·`orgChartSettings` 포함**)
- `myPosts` / `myBookmarks` / `getByAuthorId` (특정 사용자 글)
- `getAllKeywords` — 키워드 자동완성용
- `recommended` — **프로필 키워드 ↔ 게시글 키워드 교집합 기반 추천 (차단 사용자 제외)**
- `toggleLike` / `toggleBookmark`

### `comment`
- `list` / `create` / `delete`

### `application`
- `submit` — 중복·본인 글 차단, 커스텀 폼 응답(`answers`), **희망 직책·연락처 공개 동의 수집**
- `checkMyApplication` / `listByPost` / `listByUser`
- `updateStatus` — `1차합격` / `수락` / `거절` + `rejectReason`
- **`assignPosition`** — 지원자를 조직도 직책에 배치 (정원 검증·거절자 차단·동시배치 advisory lock)
- **`orgChartMembers`** *(public)* — 공개 조직도용 직책별 수락 멤버 (동의자만 연락처, 서버 게이팅)
- **`setPublicConsent`** — 본인 연락처 공개 동의 설정/철회

### `calendar` *(신규)*
- `list` — 학사일정 + 공휴일 + 개인 일정 + 북마크/신청 글 마감일 통합
- `create` / `update` / `delete` — 개인 일정 CRUD

### `block` *(신규)*
- `list` / `block` / `unblock` / `check` — 사용자 차단·해제

### `report` *(신규)*
- `create` — post / user / comment / message 4종 신고

### `group` *(신규 — 그룹 시스템)*
- 그룹 생성·가입(고유 키)·일정·공지·채팅 등 통합 운영
- `listEvents` 는 PostDetail에서 연동 그룹 일정 조회

### `admin`
- `listUsers` / `deleteUser`
- `listReports` / `updateReportStatus` — 신고 처리
- `updateUserStatus` — 계정 정지(`disabled`)·복구

### `message`
- `send` / `list` / `listConversations` / `markAsRead` / `delete` / `update` / `totalUnreadCount`
- **차단 관계 시 양방향 차단** (`getBlockRelationUserIds` 활용)

### `upload`
- `image` — Cloudinary 업로드

### 인증 흐름 (가입 상태 머신)

```
   카카오 로그인
        ↓
   /api/oauth/callback   ─ upsertUser (신규: status='pending')
                          ─ JWT 발급 → HttpOnly 쿠키
                          ─ 분기 리다이렉트
                             ├─ pending  → /onboarding/email
                             ├─ verified → /
                             └─ disabled → 쿠키 삭제 + /?error=account_disabled

   /onboarding/email     → auth.requestEmailVerification
   /onboarding/verify    → auth.verifyEmailCode → 검증 토큰(JWT 30분) 발급
   /onboarding/profile   → auth.completeRegistration → status='verified' 전환
        ↓
   정회원 (모든 콘텐츠 액션 가능)
```

### 권한 미들웨어 (4단계)
- `publicProcedure` — 누구나 (게시글 조회 등)
- `protectedProcedure` — 로그인 필수 (status 무관) — PENDING 사용자의 가입 흐름·본인 정보 조회
- `protectedVerifiedProcedure` — status='verified' 필수 — 글쓰기, 신청, 쪽지 등 콘텐츠 액션
- `adminProcedure` — role='admin'

모든 보호 미들웨어는 `status='disabled'` 사용자를 일괄 거부.

### 보안 정책 요약
- `@hufs.ac.kr` 도메인 강제 검증
- 6자리 코드 SHA-256 해시 저장 + attempts ≤ 5 + 5분 만료
- 이메일/IP 기반 Rate limit (메모리 sliding window)
- 검증 토큰 1회용 (JWT exp + DB consumedAt + payload userId 일치 검증)
- 학번/학교 이메일 partial UNIQUE — 1인 1계정 보장
- 트랜잭션으로 모든 mutation 묶기 + race condition 처리
- Timing-safe 코드 비교 (`crypto.timingSafeEqual`)
- 운영에서 `JWT_SECRET` 미설정 시 부트업 throw
- CORS 화이트리스트 (`CORS_ALLOWED_ORIGINS` 환경변수)

---

## 프론트엔드 페이지

`client/src/App.tsx`에 정의:

| 경로 | 페이지 | 핵심 기능 |
|---|---|---|
| `/` | Home | 4슬라이드 자동 캐러셀 배너(외대 정보 중심) + 카테고리별 최신글 + 개인화 추천 |
| `/board` | Board | 24개/페이지, 카테고리 · 검색 · 정렬 · 상태 필터 |
| `/post/new` | PostForm | 게시글 작성 — 커스텀 폼 빌더 + **조직도 빌더**(색·간격·드래그·자유배치), verified 필요 |
| `/post/:id` | PostDetail | 신청, 댓글, 쪽지, 차단·신고, 연동 그룹 일정, **공개 조직도 다이어그램** |
| `/post/:id/edit` | PostForm | 게시글 수정 |
| `/post/:id/manage` | **PostManage** *(신규)* | 지원자 통계(Recharts) + 1차합격·수락·거절 + **조직도 배치 보드** |
| `/profile` | Profile | 학과 · 학년 · 소개 · 키워드, 가입 정보 읽기 전용 카드 |
| `/user/:id` | **UserProfile** *(신규)* | 타 사용자 프로필 + 메시지 보내기 |
| `/mypage` | MyPage | 내 글 / 신청 / 북마크 탭, 학교 인증 배지, 학과·학번 표시 |
| `/calendar` | **CalendarPage** *(신규)* | 마이 캘린더 — 학사일정 + 공휴일 + 개인일정 + 모집 마감 통합 시각화 |
| `/groups` | **GroupHub** *(신규)* | 그룹 운영 허브 — 일정·공지·채팅·고유 키 관리 |
| `/messages` | Messages | 대화 목록 + 1:1 스레드 (차단 양방향 검증) |
| `/blocks` | **BlockManage** *(신규)* | 차단 사용자 목록·해제 |
| `/admin` | Admin | 관리자 — 사용자·신고 처리·계정 정지 |
| `/onboarding/email` | OnboardingEmail | 카카오 가입 직후 — 학교 이메일 입력 |
| `/onboarding/verify` | OnboardingVerify | 6자리 OTP 입력 (input-otp) |
| `/onboarding/profile` | OnboardingProfile | 실명·학번·학과·입학년도 → 가입 완료 |

- 전역 `<OnboardingGuard>` 가 PENDING 사용자를 onboarding 외 경로 진입 시 강제 리다이렉트
- `status='disabled'` 사용자는 안내 화면 표시 + 로그아웃 버튼만 노출

---

## 주요 기능

1. **Kakao OAuth 로그인** — JWT + HttpOnly 쿠키, 1년 유지
2. **학교 이메일 인증** — 6자리 코드 5분 유효, Resend API (우선) + Nodemailer SMTP (폴백)
3. **회원 탈퇴** — 본인 계정 삭제 + 쿠키 정리
4. **프로필 관리** — 34개 학과 / 5개 학년 / 한줄 소개 / 관심 키워드 최대 10개
5. **모집글 CRUD + 커스텀 폼 빌더** — 동아리·학회·스터디, 마감일·인원·미팅 형식, **모집글마다 커스텀 지원 폼 정의 가능**
6. **신청 시스템 (면접 단계 포함)**
   - DB UNIQUE 제약 + 서버 검증으로 중복 신청 차단
   - 본인 글 신청 차단
   - 4단계 상태: `대기중` → `1차합격` → `수락` → `거절` (거절 사유 입력)
   - 최종 합격 시 자동 그룹 가입
7. **그룹 시스템 (소통 허브)** — 동아리·스터디·프로젝트 그룹 운영
   - 고유 키(XXXX-XXXX-XXXX 형식)로 가입
   - 커스텀 지위/권한 설정
   - 그룹 일정 캘린더 (마이 캘린더 자동 연동)
   - 그룹 공지·채팅
8. **마이 캘린더** — 학사일정 + 공휴일 + 개인일정 + 북마크/신청 모집글 마감일 통합 시각화 (다일정 바 형태 + 주단위 겹침 방지)
9. **개인화 추천** — 프로필 키워드와 게시글 키워드의 교집합 수 기반 정렬 (차단 사용자 글 자동 제외)
10. **쪽지(1:1 메시지)** — 게시글 연결 가능, 자동 읽음 처리, **양방향 차단 적용**
11. **신고·차단·관리자 처리** — post / user / comment / message 4종 신고, 관리자가 신고 처리 + 계정 정지(`disabled`)
12. **지원자 통계 대시보드** — 모집글 작성자가 Recharts 기반 BarChart·PieChart 로 지원 현황 확인
13. **관리자 기능** — 사용자 목록·삭제, 계정 정지·복구, 신고 처리, SMTP/Resend 상태 확인
14. **검증 (3중 방어)** — 클라이언트(React Hook Form + Zod) / 서버(tRPC input + Zod) / DB(constraints)
15. **모집 조직도 (org-chart)** — 모집 직책을 계층 조직도로 구성하고 지원자를 직책에 배치해 한눈에 관리
    - 작성자 빌더: 직책 **색상 · 박스 간격 · 드래그 재배치(@dnd-kit) · 자동/자유 배치**(좌표 캔버스 + SVG 점선 연결, fit-to-width)
    - 공개 글에 조직도 다이어그램 표시 (직책 클릭 → 배치된 멤버)
    - 연락처 공개는 **본인 동의 시에만** (privacy-by-default, 서버 게이팅) — 지원 시 수집 + 내 신청 내역에서 철회
    - 합격(수락) 멤버 자동 배치 + 직책별 정원/충원 현황, 정원 초과·거절자 배치 방지

---

## 시작하기

### 사전 요구사항
- Node.js 20+
- pnpm 10.4.1+
- PostgreSQL 데이터베이스

### 설치 및 실행
```bash
pnpm install          # 의존성 설치
pnpm run db:push      # DB 동기화
pnpm run dev          # 개발 서버(프론트+백) 실행
```

---

## 👨‍💻 팀원 개발 가이드 (Quick Start)

팀원들이 기능을 추가할 때 참고할 기본적인 흐름입니다.

### 1. 데이터베이스 스키마 수정
1. `drizzle/schema.ts`에서 테이블 또는 필드를 수정합니다.
2. 터미널에서 `pnpm run db:push`를 실행하여 실제 DB에 반영합니다.

### 2. 백엔드 API (tRPC) 추가
1. `server/routers/` 내의 파일에서 로직을 작성합니다.
2. `server/_core/routers.ts`에 해당 라우터를 등록합니다.

### 3. 프론트엔드 연결
1. `client/src/pages/`에 새로운 페이지를 만들거나 기존 페이지를 수정합니다.
2. tRPC 클라이언트를 사용하여 데이터를 호출합니다:
   ```typescript
   const { data } = trpc.post.get.useQuery({ id: 1 });
   ```

---

## 환경 변수

| 변수 | 필수 시점 | 설명 |
|---|---|---|
| `DATABASE_URL` | 항상 | PostgreSQL 연결 문자열 |
| `JWT_SECRET` | **운영 필수** | JWT 서명 비밀키. 미설정 시 운영 부트업 단계에서 서버 종료. 권장: `openssl rand -base64 48` |
| `VITE_KAKAO_CLIENT_ID` | 항상 | Kakao Developers REST API 키 |
| `RESEND_API_KEY` / `RESEND_FROM` | **운영 권장** | Resend 이메일 발송 (SMTP 차단 회피). 설정 시 SMTP 보다 우선 사용 |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` / `SMTP_FROM` / `SMTP_SECURE` | **운영 필수** | 학교 이메일 인증 코드 발송 (Resend 폴백). 미설정 시 콘솔 출력으로 폴백 |
| `CORS_ALLOWED_ORIGINS` | 외부 도메인 호출 시 | 쉼표 구분. 비어 있으면 same-origin 만 허용 |
| `VITE_CLOUDINARY_CLOUD_NAME` / `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET` | 이미지 업로드 사용 시 | Cloudinary 자격증명 |
| `OWNER_OPEN_ID` | 선택 | 이 카카오 openId 사용자는 자동 admin 권한 부여 |

자세한 예시는 [.env.example](.env.example) 참조.

---

## 데이터베이스 마이그레이션 / 시드 적용

### 마이그레이션 (DDL)
`drizzle/schema.ts` 변경분으로 SQL 자동 생성 + 적용:

```bash
pnpm run db:push       # = drizzle-kit generate && drizzle-kit migrate
```

> 수동 SQL 참고: 마이그레이션은 **0004 에서 동결**되어 있어, 이후 스키마 변경은 `_archive/*_REFERENCE.sql` 로 수동 적용합니다 (drizzle-kit generate 사용 시 메타 불일치로 깨짐). 인증 재설계 시안 [`0005_auth_redesign_REFERENCE.sql`](drizzle/_archive/0005_auth_redesign_REFERENCE.sql), **조직도 컬럼 [`0006_org_chart_columns_REFERENCE.sql`](drizzle/_archive/0006_org_chart_columns_REFERENCE.sql)** 참조.

### 시드 (데이터)
학과 마스터 같은 정적 데이터 적용:

```bash
pnpm run db:seed       # drizzle/seeds/*.sql 을 알파벳 순서로 적용 (idempotent)
```

---

## 테스트

```bash
pnpm run test       # Vitest 기반 통합 테스트 실행
```

---

## 배포

- **Render.com**을 통해 자동 배포됩니다.
- 상세 설정은 `render.yaml` 파일을 참조하세요.

---

## 프로덕션 배포 전 체크리스트

### 환경변수 (P0 — 누락 시 부트업 실패 또는 기능 마비)
- [ ] `DATABASE_URL` — PostgreSQL 연결
- [ ] `JWT_SECRET` — 운영 미설정 시 서버 부트업이 throw. `openssl rand -base64 48` 권장
- [ ] `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` / `SMTP_FROM` — 인증 코드 실제 발송
- [ ] `CORS_ALLOWED_ORIGINS` — 외부 도메인에서 호출하는 경우. same-origin 배포면 생략 가능

### 데이터베이스
- [ ] `pnpm run db:push` 실행 — `drizzle/schema.ts` 기반 DDL 동기화 (Step 1 의 인증 시스템 재설계 반영)
- [ ] `pnpm run db:seed` 실행 — 학과 마스터 시드 (회원가입 시 학과 선택에 필수)

### 코드 상태 (완료)
- [x] `@hufs.ac.kr` 이메일 도메인 강제 검증
- [x] 6자리 코드 SHA-256 해시 저장 + attempts ≤ 10 (현재 정책)
- [x] Rate limit — 이메일/IP 윈도우
- [x] 검증 토큰 1회용 (JWT 30분 + DB consumedAt + userId 일치 검증)
- [x] 가입 상태 머신 (`pending → verified → disabled`) + 권한 미들웨어 4단계
- [x] OAuth 콜백 → onboarding 자동 리다이렉트 + DISABLED 차단 UI
- [x] CORS 화이트리스트 빌더 + 부트업 검증 로그
- [x] AuditLog 적재 (LOGIN / EMAIL_VERIFY / REGISTER / ADMIN_DELETE 등)
- [x] `admin.*` 라우터 `adminProcedure` 로 일관화
- [x] Resend API 통합 — SMTP 차단 환경 회피
- [x] 그룹 시스템 (소통 허브 · 일정 연동 · 고유 키)
- [x] 신고·차단·관리자 처리 흐름
- [x] 회원 탈퇴

### 후속 권장 (P1)
- [ ] **Access(30분) / Refresh(14일) 토큰 분리 + 회전** — 현재 단일 1년 JWT (refreshTokens 테이블 존재, 미사용)
- [ ] **MAX_ATTEMPTS 정책 재검토** — 5 → 10 으로 완화된 상태 (UX vs 보안 trade-off)
- [ ] **운영 환경 환경변수 점검** — JWT_SECRET / SMTP / Resend / CORS / DB
- [ ] **카카오 collaborator·콜백 도메인** — 운영 도메인 등록 확인
- [ ] AuditLog 조회 UI — 데이터는 쌓이지만 관리자 페이지에 미표시


