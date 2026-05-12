import { useAuth } from "@/_core/hooks/useAuth";
import { getLoginUrl } from "@/const";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Link, useLocation } from "wouter";
import { BookOpen, Users, GraduationCap, PenSquare, LogOut, User, LayoutDashboard, ShieldAlert, MessageSquare, Search} from "lucide-react";
import { trpc } from "@/lib/trpc";

// * [네비게이션 바 컴포넌트]
// * 화면 상단에 항상 고정되어 서비스 로고, 새 글 쓰기, 사용자 메뉴 등을 제공합니다.
export default function Navbar() {
  // 인증 정보 및 로그아웃 함수 가져오기
  const { user, isAuthenticated, logout } = useAuth();
  const [location] = useLocation();

  const { data: unreadCount } = trpc.message.totalUnreadCount.useQuery(undefined, {
    enabled: isAuthenticated,
    refetchInterval: 15000,
  });

  return (
    <header className="sticky top-0 z-50 bg-card/90 backdrop-blur-md">
      <div className="container">
        <div className="flex items-center justify-between h-16">
          
          {/* 1. 서비스 로고 섹션 */}
          <Link href="/" className="flex items-center gap-2 no-underline">
            <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
              <span className="text-white font-black text-sm">H</span>
            </div>
            <span className="hidden sm:block font-black text-foreground text-sm">HUFSquare</span>
          </Link>

          <nav className="hidden md:flex items-center gap-1"></nav>

          {/* 2. 우측 액션 섹션 (로그인 여부에 따라 다르게 표시) */}
          <div className="flex items-center gap-2">
            {/* Search Button - 메인 페이지 돋보기 버튼 */}
            <Link href="/board">
              <Button size="icon" variant="ghost" className="rounded-full">
                <Search className="w-5 h-5" />
              </Button>
            </Link>
            {isAuthenticated ? (
              <>
                {/* [글 쓰기 버튼] */}
                <Link href="/post/new">
                  <Button size="sm" className="hidden sm:flex gap-1.5 font-bold rounded-full px-4">
                    <PenSquare className="w-4 h-4" />
                    새 글 쓰기
                  </Button>
                </Link>

                {/* [메시지 버튼] */}
                <Link href="/messages">
                  <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-primary relative">
                    <MessageSquare className="w-5 h-5" />
                    {unreadCount && unreadCount > 0 ? (
                      <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] bg-primary text-white text-[10px] font-bold rounded-full flex items-center justify-center border-2 border-card px-1">
                        {unreadCount > 99 ? "99+" : unreadCount}
                      </span>
                    ) : null}
                  </Button>
                </Link>

                {/* [사용자 프로필 드롭다운 메뉴] */}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button className="flex items-center gap-2 rounded-full hover:bg-accent transition-colors p-1 pr-2">
                      <Avatar className="w-8 h-8">
                        <AvatarFallback className="bg-primary text-primary-foreground text-xs font-bold">
                          {user?.name?.charAt(0) ?? "U"}
                        </AvatarFallback>
                      </Avatar>
                      <span className="hidden sm:block text-sm font-medium text-foreground max-w-[80px] truncate">
                        {user?.name ?? "사용자"}
                      </span>
                    </button>
                  </DropdownMenuTrigger>
                  
                  <DropdownMenuContent align="end" className="w-48">
                    {/* 마이페이지 링크 */}
                    <DropdownMenuItem asChild>
                      <Link href="/mypage" className="flex items-center gap-2 cursor-pointer">
                        <LayoutDashboard className="w-4 h-4" />
                        마이페이지
                      </Link>
                    </DropdownMenuItem>

                    {/* 메시지 링크 */}
                    <DropdownMenuItem asChild>
                      <Link href="/messages" className="flex items-center gap-2 cursor-pointer">
                        <MessageSquare className="w-4 h-4" />
                        메시지함
                      </Link>
                    </DropdownMenuItem>
                    
                    {/* 프로필 설정 링크 */}
                    <DropdownMenuItem asChild>
                      <Link href="/profile" className="flex items-center gap-2 cursor-pointer">
                        <User className="w-4 h-4" />
                        프로필 설정
                      </Link>
                    </DropdownMenuItem>
                    
                    <DropdownMenuSeparator />
                    
                    {/* 관리자 대시보드 (관리자 계정만 표시) */}
                    {user?.role === "admin" && (
                      <DropdownMenuItem asChild>
                        <Link href="/admin" className="flex items-center gap-2 cursor-pointer text-primary">
                          <ShieldAlert className="w-4 h-4" />
                          관리자 대시보드
                        </Link>
                      </DropdownMenuItem>
                    )}
                    
                    {/* 로그아웃 버튼 */}
                    <DropdownMenuItem
                      onClick={() => logout()}
                      className="text-destructive focus:text-destructive flex items-center gap-2"
                    >
                      <LogOut className="w-4 h-4" />
                      로그아웃
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </>
            ) : (
              // [로그인 버튼] 로그인되지 않은 경우 표시
              <Button
                size="sm"
                onClick={() => (window.location.href = getLoginUrl())}
                className="font-semibold"
              >
                로그인
              </Button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
