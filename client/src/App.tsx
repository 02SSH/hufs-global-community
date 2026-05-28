import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { useEffect } from "react";
import { Route, Switch, useLocation } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import { useAuth } from "./_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { Loader2 } from "lucide-react";
import Home from "./pages/Home";
import Board from "./pages/Board";
import PostDetail from "./pages/PostDetail";
import PostForm from "./pages/PostForm";
import PostManage from "./pages/PostManage";
import Profile from "./pages/Profile";
import UserProfile from "./pages/UserProfile";
import MyPage from "./pages/MyPage";
import CalendarPage from "./pages/CalendarPage";
import Admin from "./pages/Admin";
import Messages from "./pages/Messages";
import BlockManage from "./pages/BlockManage";
import GroupHub from "./pages/GroupHub";
import OnboardingEmail from "./pages/onboarding/Email";
import OnboardingVerify from "./pages/onboarding/Verify";
import OnboardingProfile from "./pages/onboarding/Profile";

/**
 * PENDING 사용자는 /onboarding/* 외 라우트로 진입 시 강제 리다이렉트.
 * VERIFIED 사용자가 /onboarding/* 에 들어오면 메인으로 보냄.
 * 비로그인 사용자는 그대로 허용 (각 페이지가 자체 로그인 가드를 가짐).
 */
function OnboardingGuard({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const [location, setLocation] = useLocation();

  const logoutMutation = trpc.auth.logout.useMutation({
    onSuccess: () => {
      window.location.href = "/";
    },
  });

  useEffect(() => {
    if (loading || !user) return;
    if (user.status === "disabled") return; // 정지된 사용자는 라우팅에서 제외

    const onOnboarding = location.startsWith("/onboarding");
    if (user.status === "pending" && !onOnboarding) {
      setLocation("/onboarding/email");
    } else if (user.status === "verified" && onOnboarding) {
      setLocation("/");
    }
  }, [user, loading, location, setLocation]);

  if (user && user.status === "disabled") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <div className="max-w-md w-full bg-card rounded-3xl border border-border p-8 text-center shadow-lg">
          <div className="w-16 h-16 bg-destructive/10 text-destructive rounded-2xl flex items-center justify-center mx-auto mb-6">
            <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/></svg>
          </div>
          <h1 className="text-2xl font-black text-foreground mb-4">해당 계정은 정지되었습니다</h1>
          <p className="text-muted-foreground font-medium mb-8">
            커뮤니티 운영 원칙 위반 등의 사유로 계정 이용이 제한되었습니다. 자세한 사항은 관리자에게 문의해주세요.
          </p>
          <button 
            className="w-full bg-primary text-primary-foreground font-bold py-3 px-4 rounded-xl shadow-md hover:bg-primary/90 transition-all flex items-center justify-center"
            onClick={() => logoutMutation.mutate()}
            disabled={logoutMutation.isPending}
          >
            {logoutMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
            로그아웃 후 돌아가기
          </button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

function Router() {
  return (
    <Switch>
      {/* 온보딩 (PENDING 사용자가 가입을 완료하는 3단계 마법사) */}
      <Route path="/onboarding/email" component={OnboardingEmail} />
      <Route path="/onboarding/verify" component={OnboardingVerify} />
      <Route path="/onboarding/profile" component={OnboardingProfile} />

      {/* 일반 페이지 */}
      <Route path="/" component={Home} />
      <Route path="/board" component={Board} />
      <Route path="/post/new" component={PostForm} />
      <Route path="/post/:id/edit" component={PostForm} />
      <Route path="/post/:id/manage" component={PostManage} />
      <Route path="/post/:id" component={PostDetail} />
      <Route path="/profile" component={Profile} />
      <Route path="/user/:id" component={UserProfile} />
      <Route path="/mypage" component={MyPage} />
      <Route path="/calendar" component={CalendarPage} />
      <Route path="/groups" component={GroupHub} />
      <Route path="/admin" component={Admin} />
      <Route path="/messages" component={Messages} />
      <Route path="/blocks" component={BlockManage} />
      <Route path="/404" component={NotFound} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light">
        <TooltipProvider>
          <Toaster position="top-right" richColors />
          <OnboardingGuard>
            <Router />
          </OnboardingGuard>
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
