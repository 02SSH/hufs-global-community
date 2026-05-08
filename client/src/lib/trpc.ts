import { createTRPCReact } from "@trpc/react-query";
import type { AppRouter } from "../../../server/routers";

// [tRPC 클라이언트 생성] React Query와 연동된 tRPC 인스턴스를 생성합니다.
export const trpc = createTRPCReact<AppRouter>();
