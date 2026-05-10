# 🌍 HUFS Global Community

> **한국외국어대학교(HUFS) 학생들을 위한 전용 커뮤니티 및 프로젝트/스터디 모집 플랫폼**  
> 학교 이메일 인증을 통한 신뢰 기반의 네트워킹 공간을 제공합니다.

---

## 🚀 개요

HUFS Global Community는 외대생들이 동아리, 학회, 스터디 등 다양한 활동을 더 쉽고 안전하게 찾고 모집할 수 있도록 돕는 플랫폼입니다. 단순한 게시판을 넘어, 인증된 사용자 간의 소통과 매칭을 지원합니다.

## ✨ 주요 기능

- 🔐 **학교 인증 시스템**: `hufs.ac.kr` 이메일을 통한 OTP 인증으로 실제 재학생만 활동 가능
- 📝 **모집 게시판**: 동아리, 학회, 스터디 카테고리별 모집 공고 작성 및 관리
- 🤝 **신청 및 매칭**: 한 줄 소개와 함께 참여 신청, 모집자의 수락/거절 프로세스
- 💬 **실시간 쪽지**: 모집글과 연동된 실시간 메시지 송수신으로 원활한 소통
- 🛠 **관리자 대시보드**: 사용자 및 콘텐츠 관리를 위한 어드민 페이지
- 🌗 **다크 모드 지원**: 사용자 편의를 위한 반응형 다크/라이트 모드 테마

## 🛠 기술 스택

### Frontend
- **Framework**: [React 19](https://react.dev/)
- **Build Tool**: [Vite](https://vitejs.dev/)
- **State Management**: [TanStack Query v5](https://tanstack.com/query/latest)
- **Styling**: [Tailwind CSS v4](https://tailwindcss.com/), [Framer Motion](https://www.framer.com/motion/)
- **UI Components**: Radix UI (Lucide Icons)
- **Routing**: [Wouter](https://github.com/molefrog/wouter)

### Backend
- **Runtime**: [Node.js](https://nodejs.org/) (Express)
- **API Strategy**: [tRPC](https://trpc.io/) (End-to-end Type-safety)
- **Database**: [PostgreSQL](https://www.postgresql.org/)
- **ORM**: [Drizzle ORM](https://orm.drizzle.team/)
- **Authentication**: JWT (Jose), Kakao OAuth

### Infrastructure & DevOps
- **Deployment**: [Render](https://render.com/)
- **Package Manager**: [pnpm](https://pnpm.io/)
- **CI/CD**: Render Auto-deployment with `render.yaml`

## 📂 프로젝트 구조

```text
hufs-global-community/
├── client/          # Vite + React 프론트엔드
│   ├── src/
│   │   ├── _core/   # 핵심 훅 및 API 클라이언트 (tRPC)
│   │   ├── components/ # 공통 UI 컴포넌트
│   │   └── pages/      # 서비스 페이지 (Board, Messages, Admin 등)
├── server/          # Express + tRPC 백엔드
│   ├── _core/       # 서버 진입점 및 설정
│   └── routers/     # tRPC 라우터 정의 (비즈니스 로직)
├── shared/          # 프론트-백 공용 타입 및 스키마
├── drizzle/         # DB 스키마 및 마이그레이션 파일
└── package.json     # 프로젝트 의존성 및 스크립트
```

## ⚙️ 시작하기 (Local Development)

### 1. 환경 변수 설정
`.env.example` 파일을 복사하여 `.env` 파일을 생성하고 필요한 값을 입력합니다.
```bash
cp .env.example .env
```

### 2. 의존성 설치
```bash
pnpm install
```

### 3. 데이터베이스 설정 (Drizzle)
```bash
pnpm run db:push
```

### 4. 개발 서버 실행
```bash
pnpm run dev
```
- 프론트엔드: `http://localhost:5173`
- 백엔드: `http://localhost:5000` (기본 설정 시)

## 👨‍💻 팀원 개발 가이드 (Quick Start)

팀원들이 새로운 기능을 추가할 때 따라야 할 기본적인 흐름입니다.

### 1. 데이터베이스 스키마 수정
새로운 테이블이 필요하거나 기존 필드를 수정해야 할 경우:
1. `drizzle/schema.ts` 파일을 열어 스키마를 수정합니다.
2. 터미널에서 `pnpm run db:push`를 실행하여 실제 DB에 반영합니다.

### 2. 백엔드 API (tRPC) 생성
프론트엔드에서 사용할 함수를 만들 경우:
1. `server/routers/` 폴더 내의 적절한 파일(예: `post.ts`, `user.ts`)을 수정하거나 새로 만듭니다.
2. `server/_core/routers.ts`의 `appRouter`에 새로운 라우터를 등록합니다.
3. 비즈니스 로직(DB 쿼리 등)을 작성합니다.

### 3. 프론트엔드 페이지 및 API 연결
새로운 화면을 만들고 데이터를 가져올 경우:
1. `client/src/pages/`에 새로운 `.tsx` 파일을 생성합니다.
2. `client/src/main.tsx` 또는 라우팅 설정 파일에서 경로를 추가합니다.
3. API 호출은 다음과 같이 사용합니다:
   ```typescript
   // 데이터 조회 예시
   const { data, isLoading } = trpc.post.getById.useQuery({ id: 1 });
   
   // 데이터 수정 예시
   const mutation = trpc.post.create.useMutation();
   mutation.mutate({ title: '제목', content: '내용' });
   ```

### 4. 코드 스타일 및 제출
1. 작업 완료 후 `pnpm run format`을 실행하여 코드 스타일을 정리합니다.
2. `git add .`, `git commit -m "feat: [기능이름] 구현"`, `git push` 순서로 진행합니다.

---

## 📄 라이선스

이 프로젝트는 MIT 라이선스를 따릅니다.
