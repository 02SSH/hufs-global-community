# 🌍 HUFSquare — 한국외대 글로벌 커뮤니티

> **한국외국어대학교(HUFS) 재학생을 위한 실명 기반 프로젝트 · 스터디 모집 플랫폼**  
> 학교 이메일 인증을 통한 신뢰 기반의 네트워킹 공간을 제공합니다.

---

## 📌 목차
- [기술 스택](#-기술-스택)
- [주요 기능](#-주요-기능)
- [프로젝트 구조](#-프로젝트-구조)
- [개발 가이드 (팀원 필독)](#-개발-가이드-팀원-필독)
- [데이터베이스 스키마](#-데이터베이스-스키마)
- [백엔드 API](#-백엔드-api)
- [시작하기](#-시작하기)
- [배포 및 체크리스트](#-배포-및-체크리스트)

---

## 🛠 기술 스택

| 영역 | 기술 |
|---|---|
| **Frontend** | React 19.2, Vite 7, wouter, Tailwind CSS 4 + shadcn/ui, Framer Motion |
| **State/API** | **tRPC 11** + React Query (End-to-End Type-safety) |
| **Backend** | Express 4, Node.js |
| **Database** | **PostgreSQL** + **Drizzle ORM** |
| **Auth** | Kakao OAuth 2.0 + HttpOnly Cookie + JWT |
| **DevOps** | Render.com, pnpm 10.4 |

---

## ✨ 주요 기능

1. **🔐 재학생 인증**: `hufs.ac.kr` 이메일 OTP 인증 시스템 (Nodemailer 활용)
2. **📝 모집 시스템**: 동아리·학회·스터디 모집글 CRUD 및 상태 관리 (모집중/마감)
3. **🤝 신청 프로세스**: 한 줄 소개 기반 신청 및 작성자의 수락/거절 시스템
4. **💬 1:1 쪽지**: 게시글 연동 실시간 메시지 송수신 및 읽음 처리
5. **🔍 맞춤 추천**: 프로필 키워드와 게시글 키워드 교집합 기반의 개인화 추천 알고리즘
6. **🌓 UI/UX**: shadcn/ui 기반의 모던한 디자인 및 완벽한 다크모드 지원

---

## 📂 프로젝트 구조

```text
hufs-global-community/
├── client/          # React 프론트엔드 (Vite)
│   ├── src/
│   │   ├── _core/   # tRPC 클라이언트 및 핵심 Hooks
│   │   ├── pages/   # 주요 서비스 페이지 (Home, Board, Profile 등)
│   │   ├── components/ # 공용 및 UI 컴포넌트 (shadcn/ui 40+)
│   │   └── lib/     # 유틸리티 함수
├── server/          # Express + tRPC 백엔드
│   ├── _core/       # 서버 설정 및 미들웨어 (Auth, Context)
│   ├── routers/     # tRPC 라우터 정의 (비즈니스 로직)
│   └── db.ts        # 데이터베이스 접근 추상화
├── shared/          # 프론트/백엔드 공용 타입 및 상수
├── drizzle/         # DB 스키마 및 마이그레이션 관리
└── render.yaml      # 인프라 설정 (Render.com)
```

---

## 👨‍💻 개발 가이드 (팀원 필독)

팀원들이 새로운 기능을 추가할 때 따라야 할 기본적인 워크플로우입니다.

### 1️⃣ 데이터베이스 수정 (Schema First)
새로운 데이터가 필요할 경우:
1. `drizzle/schema.ts`에서 테이블 또는 컬럼을 수정합니다.
2. 터미널에서 `pnpm run db:push`를 실행하여 실제 DB에 반영합니다.

### 2️⃣ 백엔드 API 개발 (tRPC Router)
프론트엔드에서 사용할 기능을 만들 경우:
1. `server/routers/` 폴더 내에 적절한 라우터 파일을 수정하거나 생성합니다.
2. `server/_core/routers.ts`의 `appRouter`에 해당 라우터를 등록합니다.
3. **Zod**를 사용하여 입력값 검증 스키마를 반드시 정의합니다.

### 3️⃣ 프론트엔드 구현 및 연결
1. `client/src/pages/`에 페이지를 구성합니다.
2. tRPC 훅을 사용하여 데이터를 호출합니다:
   ```typescript
   // 조회 예시
   const { data } = trpc.post.list.useQuery({ category: '동아리' });
   // 조작 예시
   const mutation = trpc.post.create.useMutation();
   ```

### 4️⃣ 코드 스타일 유지
1. 작업 완료 후 `pnpm run format`을 실행하여 코드를 정리합니다.
2. `git add .` -> `git commit -m "feat: [기능명] 구현"` -> `git push` 순으로 진행합니다.

---

## 🗄 데이터베이스 스키마

`drizzle/schema.ts`에 정의된 7개 주요 테이블 핵심 관계:

- **users**: 사용자 기본 정보 및 인증 상태 (0: 미인증, 1: 인증)
- **profiles**: 학과, 학년, 자기소개, 관심 키워드 (1:1 관계)
- **posts**: 카테고리, 제목, 내용, 모집 정원, 마감일, 미팅 방식
- **applications**: 게시글 신청 내역 및 상태 (대기중/수락/거절)
- **messages**: 사용자 간 1:1 쪽지 내역

---

## 🚀 시작하기

### 환경 변수 설정
`.env.example`을 복사하여 `.env`를 생성합니다.
```bash
cp .env.example .env
```

### 설치 및 실행
```bash
pnpm install          # 의존성 설치
pnpm run db:push      # DB 동기화
pnpm run dev          # 개발 서버(프론트+백) 실행
```

---

## 📋 프로덕션 배포 전 체크리스트

현재 구현된 기능 외에 실제 배포 시 반드시 확인해야 할 사항입니다:

- [ ] **학교 메일 검증 활성화**: `server/routers/auth.ts` 내 도메인 체크 로직 활성화
- [ ] **보안 설정**: `JWT_SECRET` 환경변수를 안전한 값으로 변경
- [ ] **CORS 설정**: 프로덕션 도메인에 맞게 화이트리스트 수정
- [ ] **SMTP 설정**: 실서비스용 이메일 발송 계정 연결

---

## 📄 라이선스

이 프로젝트는 **MIT License**를 따릅니다.

---
**HUFSquare** - *Connect, Build, and Grow Together at HUFS*
