import { useState } from "react";
import { trpc } from "@/lib/trpc";
import Layout from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/_core/hooks/useAuth";
import { getLoginUrl } from "@/const";
import { Link } from "wouter";
import {
  LayoutDashboard,
  PenSquare,
  ClipboardList,
  ArrowRight,
  Calendar,
  Users,
  CheckCircle,
  XCircle,
  Clock,
  Tag,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import { toast } from "sonner";

const STATUS_CONFIG = {
  대기중: { label: "대기중", icon: Clock, color: "text-amber-600 bg-amber-50 border-amber-200" },
  수락: { label: "수락됨", icon: CheckCircle, color: "text-green-600 bg-green-50 border-green-200" },
  거절: { label: "거절됨", icon: XCircle, color: "text-red-500 bg-red-50 border-red-200" },
};

const CATEGORY_STYLES: Record<string, string> = {
  동아리: "bg-blue-100 text-blue-700",
  학회: "bg-teal-100 text-teal-700",
  스터디: "bg-pink-100 text-pink-700",
};

type Tab = "posts" | "applications";

export default function MyPage() {
  const { user, isAuthenticated } = useAuth();
  const [activeTab, setActiveTab] = useState<Tab>("posts");

  const { data: myPosts, isLoading: postsLoading } = trpc.post.myPosts.useQuery(undefined, {
    enabled: isAuthenticated,
  });

  const { data: myApplications, isLoading: appsLoading } = trpc.application.listByUser.useQuery(
    undefined,
    { enabled: isAuthenticated, refetchInterval: 30000 }
  );

  const { data: smtpStatus } = trpc.auth.getSmtpStatus.useQuery();

  const [verifyStep, setVerifyStep] = useState<"input" | "code">("input");
  const [emailPrefix, setEmailPrefix] = useState("");
  const [otpCode, setOtpCode] = useState("");

  const requestMutation = trpc.auth.requestEmailVerification.useMutation({
    onSuccess: () => {
      setVerifyStep("code");
      toast.success("인증 번호가 발송되었습니다. 이메일을 확인해 주세요.");
    },
    onError: (err) => toast.error(err.message),
  });

  const verifyMutation = trpc.auth.verifyEmailCode.useMutation({
    onSuccess: () => {
      toast.success("학교 인증이 완료되었습니다!");
      window.location.reload(); // 유저 상태 갱신을 위해 새로고침
    },
    onError: (err) => toast.error(err.message),
  });

  const handleRequest = () => {
    if (!emailPrefix.includes("@")) return toast.error("올바른 이메일 형식을 입력해 주세요.");
    requestMutation.mutate({ email: emailPrefix });
  };

  const handleVerify = () => {
    if (otpCode.length !== 6) return toast.error("6자리 인증 번호를 입력해 주세요.");
    verifyMutation.mutate({ code: otpCode });
  };

  if (!isAuthenticated) {
    return (
      <Layout>
        <div className="container py-16 text-center">
          <p className="text-muted-foreground mb-4">로그인이 필요합니다.</p>
          <Button onClick={() => (window.location.href = getLoginUrl())}>로그인하기</Button>
        </div>
      </Layout>
    );
  }

  const validApplications = myApplications?.filter((a) => a.post) ?? [];
  const pendingCount = validApplications.filter((a) => a.application.status === "대기중").length;

  return (
    <Layout>
      <div className="container py-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center">
              <LayoutDashboard className="w-6 h-6 text-primary" />
            </div>
            <div>
              <h1 className="text-3xl font-black text-foreground">마이페이지</h1>
              <p className="text-muted-foreground font-light text-sm">{user?.name}님의 활동 현황</p>
            </div>
          </div>
          <div className="flex gap-2">
            <Link href="/profile">
              <Button variant="outline" size="sm" className="font-semibold">
                프로필 설정
              </Button>
            </Link>
            <Link href="/post/new">
              <Button size="sm" className="gap-1.5 font-semibold">
                <PenSquare className="w-4 h-4" />
                모집 글 작성
              </Button>
            </Link>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mb-8">
          <div className="bg-card rounded-2xl border border-border p-5">
            <p className="text-sm text-muted-foreground font-light mb-1">작성한 모집 글</p>
            <p className="text-3xl font-black text-foreground">{myPosts?.length ?? 0}</p>
          </div>
          <div className="bg-card rounded-2xl border border-border p-5">
            <p className="text-sm text-muted-foreground font-light mb-1">신청한 모집</p>
            <p className="text-3xl font-black text-foreground">{validApplications.length}</p>
          </div>
          <div className="bg-card rounded-2xl border border-border p-5 col-span-2 sm:col-span-1">
            <p className="text-sm text-muted-foreground font-light mb-1">대기 중인 신청</p>
            <p className="text-3xl font-black text-primary">{pendingCount}</p>
          </div>
        </div>

        {/* School Verification Section */}
        <div className="mb-8">
          <div className="bg-gradient-to-br from-primary/5 to-primary/10 rounded-3xl border border-primary/20 p-6 sm:p-8">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-2xl bg-white shadow-sm flex items-center justify-center flex-shrink-0">
                  <ShieldCheck className={`w-6 h-6 ${user?.isVerified ? "text-green-500" : "text-primary"}`} />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-foreground flex items-center gap-2">
                    학교 이메일 인증
                    {user?.isVerified === 1 && (
                      <span className="text-xs bg-green-500 text-white px-2 py-0.5 rounded-full">인증 완료</span>
                    )}
                  </h2>
                  <p className="text-sm text-muted-foreground mt-1">
                    {user?.isVerified === 1 
                      ? `${user.verifiedEmail} 계정으로 인증되었습니다.`
                      : "HUFS 이메일로 인증하고 커뮤니티 신뢰도를 높여보세요."}
                  </p>
                  {smtpStatus ? (
                    <div className="mt-2 p-2 bg-black/5 rounded text-[10px] font-mono text-muted-foreground break-all">
                      Debug: {smtpStatus.host}:{smtpStatus.port} ({smtpStatus.maskedUser}) | 
                      User: {smtpStatus.userPresent ? "OK" : "MISSING"} | 
                      Pass: {smtpStatus.passPresent ? "OK" : "MISSING"}
                    </div>
                  ) : (
                    <div className="mt-2 text-[10px] text-muted-foreground">서버 설정 확인 중...</div>
                  )}
                </div>
              </div>

              {user?.isVerified !== 1 && (
                <div className="flex flex-col sm:flex-row items-center gap-3 w-full md:w-auto">
                  {verifyStep === "input" ? (
                    <>
                      <div className="flex items-center w-full sm:w-80">
                        <Input
                          placeholder="인증받을 이메일 주소 (예: user@gmail.com)"
                          value={emailPrefix}
                          onChange={(e) => setEmailPrefix(e.target.value)}
                          className="rounded-md h-11"
                        />
                      </div>
                      <Button 
                        onClick={handleRequest} 
                        disabled={requestMutation.isPending}
                        className="w-full sm:w-32 h-11 font-bold shadow-sm"
                      >
                        {requestMutation.isPending ? "발송 중..." : "인증 메일 발송"}
                      </Button>
                    </>
                  ) : (
                    <div className="flex flex-col sm:flex-row items-center gap-4 w-full">
                      <InputOTP maxLength={6} value={otpCode} onChange={setOtpCode}>
                        <InputOTPGroup>
                          <InputOTPSlot index={0} />
                          <InputOTPSlot index={1} />
                          <InputOTPSlot index={2} />
                          <InputOTPSlot index={3} />
                          <InputOTPSlot index={4} />
                          <InputOTPSlot index={5} />
                        </InputOTPGroup>
                      </InputOTP>
                      <div className="flex gap-2 w-full sm:w-auto">
                        <Button 
                          onClick={handleVerify} 
                          disabled={verifyMutation.isPending}
                          className="flex-1 sm:flex-none font-bold"
                        >
                          {verifyMutation.isPending ? "확인 중..." : "인증하기"}
                        </Button>
                        <Button 
                          variant="ghost" 
                          onClick={() => setVerifyStep("input")}
                          className="text-muted-foreground"
                        >
                          취소
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 bg-muted rounded-xl p-1 mb-6 w-fit">
          <button
            onClick={() => setActiveTab("posts")}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
              activeTab === "posts"
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <PenSquare className="w-4 h-4" />
            내 모집 글
            {myPosts && myPosts.length > 0 && (
              <span className="bg-primary/10 text-primary text-xs px-1.5 py-0.5 rounded-full">
                {myPosts.length}
              </span>
            )}
          </button>
          <button
            onClick={() => setActiveTab("applications")}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
              activeTab === "applications"
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <ClipboardList className="w-4 h-4" />
            신청 현황
            {pendingCount > 0 && (
              <span className="bg-primary text-primary-foreground text-xs px-1.5 py-0.5 rounded-full">
                {pendingCount}
              </span>
            )}
          </button>
        </div>

        {/* Tab Content */}
        {activeTab === "posts" ? (
          <div>
            {postsLoading ? (
              <div className="space-y-3">
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="h-24 bg-muted rounded-2xl animate-pulse" />
                ))}
              </div>
            ) : myPosts && myPosts.length > 0 ? (
              <div className="space-y-3">
                {myPosts.map((post) => {
                  const deadlineDate = post.deadline ? new Date(post.deadline) : null;
                  const isExpired = deadlineDate ? deadlineDate < new Date() : false;
                  const displayStatus = isExpired ? "마감" : post.status;
                  let parsedKeywords: string[] = [];
                  try { parsedKeywords = JSON.parse(post.keywords ?? "[]"); } catch { /* ignore */ }

                  return (
                    <Link key={post.id} href={`/post/${post.id}`} className="block no-underline group">
                      <div className="bg-card rounded-2xl border border-border p-5 hover:shadow-md hover:border-primary/30 transition-all">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-2">
                              <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${CATEGORY_STYLES[post.category]}`}>
                                {post.category}
                              </span>
                              <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${displayStatus === "모집중" ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"}`}>
                                {displayStatus}
                              </span>
                            </div>
                            <h3 className="font-bold text-foreground group-hover:text-primary transition-colors line-clamp-1">
                              {post.title}
                            </h3>
                            <div className="flex items-center gap-3 mt-2 text-xs text-muted-foreground">
                              <span className="flex items-center gap-1">
                                <Users className="w-3 h-3" />
                                {post.capacity}명
                              </span>
                              {deadlineDate && (
                                <span className="flex items-center gap-1">
                                  <Calendar className="w-3 h-3" />
                                  {deadlineDate.toLocaleDateString("ko-KR")} 마감
                                </span>
                              )}
                              {parsedKeywords.length > 0 && (
                                <span className="flex items-center gap-1">
                                  <Tag className="w-3 h-3" />
                                  {parsedKeywords.slice(0, 2).join(", ")}
                                </span>
                              )}
                            </div>
                          </div>
                          <ArrowRight className="w-4 h-4 text-muted-foreground flex-shrink-0 group-hover:text-primary transition-colors mt-1" />
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-16 text-muted-foreground">
                <PenSquare className="w-12 h-12 mx-auto mb-3 opacity-30" />
                <p className="font-semibold">아직 작성한 모집 글이 없습니다</p>
                <p className="text-sm mt-1">첫 번째 모집 글을 작성해보세요!</p>
                <Link href="/post/new">
                  <Button className="mt-4" size="sm">모집 글 작성하기</Button>
                </Link>
              </div>
            )}
          </div>
        ) : (
          <div>
            {appsLoading ? (
              <div className="space-y-3">
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="h-24 bg-muted rounded-2xl animate-pulse" />
                ))}
              </div>
            ) : validApplications.length > 0 ? (
              <div className="space-y-3">
                {validApplications.map(({ application, post }) => {
                  if (!post) return null;
                  const statusConfig = STATUS_CONFIG[application.status];
                  const StatusIcon = statusConfig.icon;

                  return (
                    <Link key={application.id} href={`/post/${post.id}`} className="block no-underline group">
                      <div className="bg-card rounded-2xl border border-border p-5 hover:shadow-md hover:border-primary/30 transition-all">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-2">
                              <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${CATEGORY_STYLES[post.category]}`}>
                                {post.category}
                              </span>
                              <span className={`flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full border ${statusConfig.color}`}>
                                <StatusIcon className="w-3 h-3" />
                                {statusConfig.label}
                              </span>
                            </div>
                            <h3 className="font-bold text-foreground group-hover:text-primary transition-colors line-clamp-1">
                              {post.title}
                            </h3>
                            {application.introduction && (
                              <p className="text-xs text-muted-foreground mt-1 line-clamp-1">
                                내 소개: {application.introduction}
                              </p>
                            )}
                            <p className="text-xs text-muted-foreground mt-1">
                              {new Date(application.createdAt).toLocaleDateString("ko-KR")} 신청
                            </p>
                          </div>
                          <ArrowRight className="w-4 h-4 text-muted-foreground flex-shrink-0 group-hover:text-primary transition-colors mt-1" />
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-16 text-muted-foreground">
                <ClipboardList className="w-12 h-12 mx-auto mb-3 opacity-30" />
                <p className="font-semibold">아직 신청한 모집이 없습니다</p>
                <p className="text-sm mt-1">관심 있는 동아리, 학회, 스터디에 신청해보세요!</p>
                <Link href="/board">
                  <Button className="mt-4" size="sm">게시판 보러가기</Button>
                </Link>
              </div>
            )}
          </div>
        )}
      </div>
    </Layout>
  );
}
