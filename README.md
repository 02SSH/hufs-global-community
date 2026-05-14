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
| **프론트엔드** | React 19.2, Vite 7, wouter (라우팅), Tailwind CSS 4 + shadcn/ui (40+ Radix 컴포넌트), Framer Motion, React Hook Form + Zod |
| **상태 관리** | tRPC + React Query (서버 상태), React Context (테마) |
| **백엔드** | Express 4, tRPC 11, Drizzle ORM, Nodemailer (SMTP), jose (JWT) |
| **인증** | Kakao OAuth 2.0 + HttpOnly 쿠키 + JWT (현재 1년 단일; Access/Refresh 분리 예정) + 학교 이메일 인증 (6자리 코드, SHA-256 해시) |
| **데이터베이스** | PostgreSQL |
| **테스트** | Vitest |
| **패키지 매니저** | pnpm 10.4.1 |
| **배포** | Render.com |

---

## 프로젝트 구조

```
hufs-global-community/
├── client/                  # React 프론트엔드
│   ├── src/
│   │   ├── App.tsx          # 라우터 정의
│   │   ├── pages/           # Home, Board, PostDetail, PostForm, Profile, MyPage, Messages, Admin
│   │   ├── components/      # Navbar, PostCard, MessageModal, SchoolVerificationModal 등
│   │   ├── components/ui/   # shadcn/ui 컴포넌트 (40+)
│   │   ├── lib/             # tRPC 클라이언트, 유틸
│   │   ├── contexts/        # ThemeContext (다크모드)
│   │   └── const.ts         # 카카오 로그인 URL 동적 생성
│   └── _core/hooks/useAuth.ts
│
├── server/                  # Express + tRPC 백엔드
│   ├── _core/
│   │   ├── index.ts            # 서버 진입점 + 부트업 검증 / CORS 빌더
│   │   ├── trpc.ts             # 4단계 미들웨어 (public / protected / protectedVerified / admin)
│   │   ├── context.ts          # JWT 검증 + 사용자 조회
│   │   ├── oauth.ts            # Kakao OAuth 콜백 + 가입 상태 기반 리다이렉트
│   │   ├── cookies.ts          # 쿠키 설정
│   │   ├── env.ts              # 환경변수 게이트웨이 + JWT/SMTP/CORS 헬퍼
│   │   ├── rateLimit.ts        # 메모리 기반 sliding window
│   │   └── verificationToken.ts # 검증 토큰 JWT 발급/검증
│   ├── routers.ts           # tRPC 라우터 통합 (auth / department / profile / post / comment / application / message / admin / upload)
│   ├── db.ts                # DB 접근 함수
│   ├── email.ts             # SMTP transporter + 도메인 검증 + 코드 생성·해시·발송
│   ├── storage.ts           # 이미지 업로드
│   ├── community.test.ts    # 통합 테스트
│   └── auth.logout.test.ts  # 로그아웃 테스트
│
├── shared/                  # 프론트/백엔드 공용
│   ├── const.ts             # COOKIE_NAME, ONE_YEAR_MS 등
│   └── types.ts
│
├── drizzle/                 # ORM 스키마 & 마이그레이션
│   ├── schema.ts            # 11개 테이블 정의 (users, profiles, posts, comments, likes, bookmarks,
│   │                        #  applications, messages, departments, emailVerifications,
│   │                        #  verificationTokens, refreshTokens, auditLog)
│   ├── 0000_*.sql ~ 0004_*.sql
│   ├── seeds/               # 데이터 시드 (학과 마스터 등) — pnpm db:seed
│   ├── _archive/            # drizzle-kit 흐름에서 제외된 참고용 SQL
│   └── meta/
├── scripts/                 # 운영 유틸 스크립트
│   └── applySeeds.ts
│
├── patches/                 # wouter@3.7.1 패치
├── client copy/             # 이전 버전 아카이브 (빌드 대상 아님, 정리 필요)
├── package.json
├── drizzle.config.ts
├── vite.config.ts
├── vitest.config.ts
├── render.yaml              # Render 배포 설정
└── todo.md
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

### posts / comments / likes / bookmarks / applications / messages
- 기존 콘텐츠/상호작용 테이블 (변경 없음)
- `applications`: `(postId, applicantId)` UNIQUE 로 중복 신청 차단

### 관계도

```
departments ─ 1:N → users (departmentId)
users ─┬─ 1:1 → profiles
       ├─ 1:N → posts (authorId)
       ├─ 1:N → comments (authorId)
       ├─ 1:N → likes, bookmarks
       ├─ 1:N → applications (applicantId)
       ├─ 1:N → emailVerifications
       ├─ 1:N → verificationTokens
       ├─ 1:N → refreshTokens
       ├─ 1:N → auditLog
       └─ 1:N → messages (sender/receiver)

posts ─┬─ 1:N → comments, likes, bookmarks, applications
       └─ 1:N → messages (postId)
```

---

## 백엔드 API

`server/routers.ts`에 정의된 tRPC 라우터 — 6개 모듈:

### `auth`
- `me` — 현재 로그인 사용자 조회
- `logout` — 쿠키 삭제
- `requestEmailVerification` — 학교 이메일 인증 코드 발송 (도메인 강제, Rate limit, 5분 유효)
- `verifyEmailCode` — 코드 검증 + 검증 토큰(JWT 30분) 발급
- `completeRegistration` — 검증 토큰 + 실명·학번·학과·입학년도 → `status='verified'` 전환 (트랜잭션)
- `getSmtpStatus` — SMTP 설정 상태

### `department`
- `list` — 학과 마스터 (publicProcedure, 회원가입·프로필 폼용)

### `profile`
- `get` / `getByUserId` / `upsert`

### `post`
- `list` — 카테고리 · 키워드 · 검색 · 상태 · 정렬 필터링
- `get` — 단건 조회 (조회수 자동 증가)
- `create` / `update` / `delete` — 작성자 또는 관리자만
- `myPosts` — 내 게시글
- `recommended` — **프로필 키워드 ↔ 게시글 키워드 교집합 기반 추천**

### `application`
- `submit` — 중복 신청 차단, 본인 글 신청 차단
- `checkMyApplication` — 내 신청 여부 확인
- `listByPost` — 작성자 전용 신청자 목록
- `listByUser` — 내 신청 내역
- `updateStatus` — 수락/거절

### `admin`
- `listUsers` / `deleteUser`

### `message`
- `send` / `list` / `listConversations` / `markAsRead`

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
| `/` | Home | 히어로 배너 + 카테고리별 최신글 + 개인화 추천 |
| `/board` | Board | 24개/페이지, 카테고리 · 검색 · 정렬 · 상태 필터 |
| `/post/new` | PostForm | 게시글 작성 (verified 필요) |
| `/post/:id` | PostDetail | 신청, 신청자 목록 모달 (작성자), 쪽지 |
| `/post/:id/edit` | PostForm | 게시글 수정 |
| `/profile` | Profile | 학과(`department.list`) · 학년 · 소개 · 키워드, 가입 정보 읽기 전용 카드 |
| `/mypage` | MyPage | 내 글 / 신청 / 북마크 탭, 학교 인증 배지 |
| `/messages` | Messages | 대화 목록 + 1:1 스레드 (자동 읽음 처리) |
| `/admin` | Admin | 관리자 전용 사용자 관리 |
| `/onboarding/email` | OnboardingEmail | 카카오 가입 직후 — 학교 이메일 입력 |
| `/onboarding/verify` | OnboardingVerify | 6자리 OTP 입력 (input-otp) |
| `/onboarding/profile` | OnboardingProfile | 실명·학번·학과·입학년도 → 가입 완료 |

전역 `<OnboardingGuard>` 가 PENDING 사용자를 onboarding 외 경로 진입 시 강제 리다이렉트.

---

## 주요 기능

1. **Kakao OAuth 로그인** — JWT + HttpOnly 쿠키, 1년 유지
2. **학교 이메일 인증** — 6자리 코드 5분 유효, Nodemailer로 발송
3. **프로필 관리** — 17개 학과 / 5개 학년 / 한줄 소개 / 관심 키워드 최대 10개
4. **모집글 CRUD** — 동아리·학회·스터디, 마감일·인원·미팅 형식
5. **신청 시스템**
   - DB UNIQUE 제약 + 서버 검증으로 중복 신청 차단
   - 본인 글 신청 차단
   - 작성자가 수락/거절 → 신청자에게 즉시 반영
6. **개인화 추천** — 프로필 키워드와 게시글 키워드의 교집합 수 기반 정렬
7. **쪽지(1:1 메시지)** — 게시글 연결 가능, 자동 읽음 처리
8. **관리자 기능** — 사용자 목록 / 삭제, SMTP 상태 확인
9. **검증 (3중 방어)** — 클라이언트(React Hook Form + Zod) / 서버(tRPC input + Zod) / DB(constraints)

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
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` / `SMTP_FROM` / `SMTP_SECURE` | **운영 필수** | 학교 이메일 인증 코드 발송. 미설정 시 콘솔 출력으로 폴백되어 사용자에게 도달 안 함 |
| `CORS_ALLOWED_ORIGINS` | 외부 도메인 호출 시 | 쉼표 구분. 비어 있으면 same-origin 만 허용 |
| `CLOUDINARY_*` | 이미지 업로드 사용 시 | Cloudinary 자격증명 |
| `OWNER_OPEN_ID` | 선택 | 이 카카오 openId 사용자는 자동 admin 권한 부여 |

자세한 예시는 [.env.example](.env.example) 참조.

---

## 데이터베이스 마이그레이션 / 시드 적용

### 마이그레이션 (DDL)
`drizzle/schema.ts` 변경분으로 SQL 자동 생성 + 적용:

```bash
pnpm run db:push       # = drizzle-kit generate && drizzle-kit migrate
```

> 수동 SQL 참고: 인증 시스템 재설계의 첫 시안은 [`drizzle/_archive/0005_auth_redesign_REFERENCE.sql`](drizzle/_archive/0005_auth_redesign_REFERENCE.sql) 에 보존되어 있습니다. drizzle-kit 흐름과 분리되어 직접 실행되지 않습니다.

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

### 코드 상태
- [x] `@hufs.ac.kr` 이메일 도메인 강제 검증 (Step 3 완료)
- [x] 6자리 코드 SHA-256 해시 저장 + attempts ≤ 5 (Step 3 완료)
- [x] Rate limit — 이메일/IP 다중 윈도우 (Step 3 완료)
- [x] 검증 토큰 1회용 (JWT 30분 + DB consumedAt) (Step 4-a 완료)
- [x] 가입 상태 머신 (`pending → verified`) + 권한 미들웨어 4단계 (Step 2 완료)
- [x] OAuth 콜백 → onboarding 자동 리다이렉트 (Step 5-a 완료)
- [x] CORS 화이트리스트 빌더 + 부트업 검증 로그 (Step A 완료)

### 후속 권장 (P1)
- [ ] AuditLog 적재 — 테이블은 생성됨, INSERT 코드 미구현
- [ ] Access(30분) / Refresh(14일) 토큰 분리 + 회전 — 현재 단일 1년 JWT
- [ ] `admin.*` 라우터를 `adminProcedure` 로 일관화
- [ ] 통합 테스트 갱신 — 새 가입 흐름 시나리오 반영
- [ ] **client copy/ 폴더 삭제 및 정리**


