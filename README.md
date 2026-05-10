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
| **인증** | Kakao OAuth 2.0 + HttpOnly 쿠키 + JWT (1년 유효) |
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
│   │   ├── index.ts         # 서버 진입점
│   │   ├── trpc.ts          # 미들웨어 (publicProcedure / protectedProcedure / adminProcedure)
│   │   ├── context.ts       # JWT 검증 + 사용자 조회
│   │   ├── oauth.ts         # Kakao OAuth 콜백
│   │   ├── cookies.ts       # 쿠키 설정
│   │   └── env.ts           # 환경변수 파싱
│   ├── routers.ts           # tRPC 라우터 통합
│   ├── db.ts                # DB 접근 함수 (~1600 LOC)
│   ├── email.ts             # SMTP 인증 코드 발송
│   ├── community.test.ts    # 통합 테스트
│   └── auth.logout.test.ts  # 로그아웃 테스트
│
├── shared/                  # 프론트/백엔드 공용
│   ├── const.ts             # COOKIE_NAME, ONE_YEAR_MS 등
│   └── types.ts
│
├── drizzle/                 # ORM 스키마 & 마이그레이션
│   ├── schema.ts            # 7개 테이블 정의
│   ├── 0000_*.sql ~ 0003_*.sql
│   └── meta/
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

`drizzle/schema.ts`에 정의된 7개 주요 테이블:

### users
| 컬럼 | 타입 | 설명 |
|---|---|---|
| id | serial PK | |
| openId | varchar UNIQUE | Kakao OAuth ID |
| name, email, loginMethod | varchar | |
| role | enum | `user` \| `admin` |
| isVerified | 0/1 | 학교 이메일 검증 여부 |
| verifiedEmail | text | 인증된 이메일 |
| createdAt, updatedAt, lastSignedIn | timestamp | |

### profiles (users 1:1)
- userId UNIQUE FK
- department: 17개 학과 중 선택
- grade: `1` ~ `4` 또는 `대학원`
- bio: 500자 이내
- keywords: JSON 배열 (최대 10개)

### posts
- authorId FK
- category: `동아리` \| `학회` \| `스터디`
- title (200자), content
- capacity (1~999), deadline
- keywords (JSON 배열)
- meetingType: `온라인` \| `오프라인` \| `온오프라인` \| `미정`
- status: `모집중` \| `마감`
- viewCount

### applications (중복 신청 방지)
- postId + applicantId **UNIQUE 제약**
- introduction: 한 줄 소개
- status: `대기중` \| `수락` \| `거절`

### emailVerifications
- 6자리 코드, 5분 유효

### messages
- senderId, receiverId, postId(optional)
- isRead 플래그

### 관계도

```
users ─┬─ 1:1 → profiles
       ├─ 1:N → posts (authorId)
       ├─ 1:N → applications (applicantId)
       ├─ 1:N → emailVerifications
       └─ 1:N → messages (sender/receiver)

posts ─┬─ 1:N → applications (postId)
       └─ 1:N → messages (postId)
```

---

## 백엔드 API

`server/routers.ts`에 정의된 tRPC 라우터 — 6개 모듈:

### `auth`
- `me` — 현재 로그인 사용자 조회
- `logout` — 쿠키 삭제
- `requestEmailVerification` — 인증 코드 발송 (5분 유효)
- `verifyEmailCode` — 코드 검증
- `getSmtpStatus` — SMTP 설정 상태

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

### 인증 흐름

1. Kakao OAuth → `server/_core/oauth.ts`에서 토큰 교환
2. 사용자 정보 조회 후 DB upsert
3. JWT 발급 (`jose`, 1년 유효)
4. HttpOnly 쿠키에 저장
5. 이후 요청은 `server/_core/context.ts`에서 쿠키 → JWT 검증 → `ctx.user` 주입
6. `server/_core/trpc.ts`의 미들웨어 3종으로 권한 분리:
   - `publicProcedure` (인증 불필요)
   - `protectedProcedure` (로그인 필수)
   - `adminProcedure` (관리자 전용)

---

## 프론트엔드 페이지

`client/src/App.tsx`에 정의된 9개 라우트:

| 경로 | 페이지 | 핵심 기능 |
|---|---|---|
| `/` | Home | 히어로 배너 + 카테고리별 최신글 + 개인화 추천 |
| `/board` | Board | 24개/페이지, 카테고리 · 검색 · 정렬 · 상태 필터 |
| `/post/new` | PostForm | 게시글 작성 (Zod 검증) |
| `/post/:id` | PostDetail | 신청, 신청자 목록 모달 (작성자), 쪽지 |
| `/post/:id/edit` | PostForm | 게시글 수정 |
| `/profile` | Profile | 학과·학년·소개·키워드(태그 자동완성) |
| `/mypage` | MyPage | 내 글 / 신청 내역 탭, 학교 인증 배지 |
| `/messages` | Messages | 대화 목록 + 1:1 스레드 (자동 읽음 처리) |
| `/admin` | Admin | 관리자 전용 사용자 관리 |

### 디자인 시스템

- **shadcn/ui (New York 스타일)** — 40+ Radix UI 기반 컴포넌트
- **Tailwind CSS 4** — CSS Variables 기반 컬러 시스템 (Neutral 팔레트)
- **Framer Motion** — 페이지 전환 애니메이션
- **다크모드** — `ThemeContext`로 토글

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
- Kakao Developers 앱 (REST API 키)
- SMTP 서버 (Gmail 또는 커스텀)

### 설치

```bash
pnpm install
```

### 환경 변수 설정

`.env.example`을 복사해 `.env` 파일을 만들고 값을 채웁니다:

```bash
cp .env.example .env
```

### 데이터베이스 마이그레이션

```bash
pnpm run db:push
```

### 개발 서버 실행

```bash
# 서버 + 클라이언트 동시 실행
pnpm run dev

# 서버만 (localhost:3000)
pnpm run dev:server

# 클라이언트만 (localhost:5173)
pnpm run dev:client
```

### 프로덕션 빌드 & 실행

```bash
pnpm run build
pnpm run start
```

### 기타 명령

```bash
pnpm run check      # TypeScript 타입 체크
pnpm run format     # Prettier 포매팅
pnpm run test       # Vitest 실행
```

---

## 환경 변수

| 변수 | 설명 |
|---|---|
| `DATABASE_URL` | PostgreSQL 연결 문자열 |
| `JWT_SECRET` | JWT 서명 비밀키 (**프로덕션에서 반드시 변경**) |
| `KAKAO_CLIENT_ID` | Kakao Developers REST API 키 |
| `KAKAO_CLIENT_SECRET` | Kakao Developers 시크릿 |
| `VITE_KAKAO_CLIENT_ID` | 프론트엔드용 Kakao 클라이언트 ID |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` | 이메일 발송 SMTP 설정 |
| `SMTP_FROM` | 발신자 주소 |

---

## 테스트

Vitest 기반 단위/통합 테스트:

```bash
pnpm run test
```

- `server/community.test.ts` — 게시글, 프로필, 신청 흐름
- `server/auth.logout.test.ts` — 로그아웃 흐름

---

## 배포

`render.yaml`을 통해 Render.com에 자동 배포됩니다:

- PostgreSQL 무료 tier 자동 프로비저닝
- 빌드 명령: `pnpm run build` (DB 마이그레이션 → Vite 빌드 → esbuild 번들링)
- 실행 명령: `pnpm run start`
- 환경 변수는 Render 대시보드에서 설정

---

## 프로덕션 배포 전 체크리스트

현재 코드베이스는 기능 구현이 거의 완료되어 있으나, 프로덕션에 배포하기 전에 **반드시** 다음을 확인해야 합니다:

- [ ] **`@hufs.ac.kr` 이메일 도메인 강제 검증 활성화** — 현재 도메인 체크 코드가 주석 처리되어 있어, 누구나 가입 가능한 상태. 실명·재학생 기반 서비스라는 본질을 위해 활성화 필수
- [ ] **CORS 화이트리스트 설정** — 개발 모드에서 `origin: true` (모든 출처 허용)
- [ ] **`JWT_SECRET` 환경변수 강제** — 폴백값(`dev_secret_key_change_me_in_prod`) 제거
- [ ] **SMTP 자격증명 설정** — 미설정 시 이메일 인증 불가
- [ ] **`client copy/` 폴더 삭제** — 이전 버전 아카이브, 리포지토리 정리
- [ ] (선택) `getApplicationsByPost`의 N+1 쿼리 최적화
- [ ] (선택) Rate limit / 감사 로그 추가
- [ ] (선택) 이미지 업로드 기능 (프로필/게시글)
- [ ] (선택) 푸시 알림 (신청 승인 · 쪽지 수신)

---

## 라이선스

(추후 추가 논의필요)
