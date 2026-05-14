import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { useEffect } from "react";
import { Route, Switch, useLocation } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import { useAuth } from "./_core/hooks/useAuth";
import Home from "./pages/Home";
import Board from "./pages/Board";
import PostDetail from "./pages/PostDetail";
import PostForm from "./pages/PostForm";
import Profile from "./pages/Profile";
import UserProfile from "./pages/UserProfile";
import MyPage from "./pages/MyPage";
import Admin from "./pages/Admin";
import Messages from "./pages/Messages";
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

  useEffect(() => {
    if (loading || !user) return;
    const onOnboarding = location.startsWith("/onboarding");
    if (user.status === "pending" && !onOnboarding) {
      setLocation("/onboarding/email");
    } else if (user.status === "verified" && onOnboarding) {
      setLocation("/");
    }
  }, [user, loading, location, setLocation]);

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
      <Route path="/post/:id" component={PostDetail} />
      <Route path="/profile" component={Profile} />
      <Route path="/user/:id" component={UserProfile} />
      <Route path="/mypage" component={MyPage} />
      <Route path="/admin" component={Admin} />
      <Route path="/messages" component={Messages} />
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
