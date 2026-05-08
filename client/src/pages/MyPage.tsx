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
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { SchoolVerificationModal } from "@/components/SchoolVerificationModal";

// ? ì²­ ?íƒœ???°ë¥¸ ?”ì???¤ì • (?„ì´ì½? ?‰ìƒ ??
const STATUS_CONFIG = {
  ?€ê¸°ì¤‘: { label: "?€ê¸°ì¤‘", icon: Clock, color: "text-amber-600 bg-amber-50 border-amber-200" },
  ?˜ë½: { label: "?˜ë½??, icon: CheckCircle, color: "text-green-600 bg-green-50 border-green-200" },
  ê±°ì ˆ: { label: "ê±°ì ˆ??, icon: XCircle, color: "text-red-500 bg-red-50 border-red-200" },
};

// ê²Œì‹œê¸€ ì¹´í…Œê³ ë¦¬???°ë¥¸ ?‰ìƒ ?¤ì •
const CATEGORY_STYLES: Record<string, string> = {
  ?™ì•„ë¦? "bg-blue-100 text-blue-700",
  ?™íšŒ: "bg-teal-100 text-teal-700",
  ?¤í„°?? "bg-pink-100 text-pink-700",
};

type Tab = "posts" | "applications"; // ??ë©”ë‰´ ?€??(??ëª¨ì§‘ ê¸€ / ? ì²­ ?„í™©)

// * [ë§ˆì´?˜ì´ì§€ ì»´í¬?ŒíŠ¸]
// * ?¬ìš©?ê? ?‘ì„±??ëª¨ì§‘ ê¸€ê³?? ì²­???´ì—­??ê´€ë¦¬í•˜ê³? ?™êµ ?¸ì¦??ì§„í–‰?????ˆëŠ” ?€?œë³´?œì…?ˆë‹¤.
export default function MyPage() {
  const { user, isAuthenticated } = useAuth(); // ?¬ìš©???¸ì¦ ?•ë³´ ê°€?¸ì˜¤ê¸?  const [activeTab, setActiveTab] = useState<Tab>("posts"); // ?„ì¬ ?œì„±?”ëœ ???íƒœ
  const [isModalOpen, setIsModalOpen] = useState(false); // ?™êµ ?¸ì¦ ëª¨ë‹¬ ?´ë¦¼ ?íƒœ

  // --- ?°ì´??ì¡°íšŒ (TRPC Query) ---

  // ?´ê? ?‘ì„±??ëª¨ì§‘ ê¸€ ëª©ë¡ ì¡°íšŒ
  const { data: myPosts, isLoading: postsLoading } = trpc.post.myPosts.useQuery(undefined, {
    enabled: isAuthenticated,
  });

  // ?´ê? ? ì²­??ëª¨ì§‘ ?´ì—­ ì¡°íšŒ
  const { data: myApplications, isLoading: appsLoading } = trpc.application.listByUser.useQuery(
    undefined,
    { enabled: isAuthenticated, refetchInterval: 30000 } // 30ì´ˆë§ˆ???ë™ ê°±ì‹ 
  );

  const { data: smtpStatus } = trpc.auth.getSmtpStatus.useQuery();

  // ë¡œê·¸?¸í•˜ì§€ ?Šì? ê²½ìš° ì²˜ë¦¬
  if (!isAuthenticated) {
    return (
      <Layout>
        <div className="container py-16 text-center">
          <p className="text-muted-foreground mb-4">ë¡œê·¸?¸ì´ ?„ìš”?©ë‹ˆ??</p>
          <Button onClick={() => (window.location.href = getLoginUrl())}>ë¡œê·¸?¸í•˜ê¸?/Button>
        </div>
      </Layout>
    );
  }

  // ? íš¨??? ì²­ ?´ì—­ ?„í„°ë§?ë°??€ê¸?ì¤‘ì¸ ? ì²­ ê°œìˆ˜ ê³„ì‚°
  const validApplications = myApplications?.filter((a) => a.post) ?? [];
  const pendingCount = validApplications.filter((a) => a.application.status === "?€ê¸°ì¤‘").length;

  return (
    <Layout>
      <div className="container py-8">
        {/* ?ë‹¨ ?¤ë” ?¹ì…˜: ?œëª© ë°?ì£¼ìš” ë²„íŠ¼ */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center">
              <LayoutDashboard className="w-6 h-6 text-primary" />
            </div>
            <div>
              <h1 className="text-3xl font-black text-foreground">ë§ˆì´?˜ì´ì§€</h1>
              <p className="text-muted-foreground font-light text-sm">{user?.name}?˜ì˜ ?œë™ ?„í™©</p>
            </div>
          </div>
          <div className="flex gap-2">
            <Link href="/profile">
              <Button variant="outline" size="sm" className="font-semibold">
                ?„ë¡œ???¤ì •
              </Button>
            </Link>
            <Link href="/post/new">
              <Button size="sm" className="gap-1.5 font-semibold">
                <PenSquare className="w-4 h-4" />
                ëª¨ì§‘ ê¸€ ?‘ì„±
              </Button>
            </Link>
          </div>
        </div>

        {/* ?µê³„ ?¹ì…˜: ?”ì•½ ?•ë³´ ?œì‹œ */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mb-8">
          <div className="bg-card rounded-2xl border border-border p-5">
            <p className="text-sm text-muted-foreground font-light mb-1">?‘ì„±??ëª¨ì§‘ ê¸€</p>
            <p className="text-3xl font-black text-foreground">{myPosts?.length ?? 0}</p>
          </div>
          <div className="bg-card rounded-2xl border border-border p-5">
            <p className="text-sm text-muted-foreground font-light mb-1">? ì²­??ëª¨ì§‘</p>
            <p className="text-3xl font-black text-foreground">{validApplications.length}</p>
          </div>
          <div className="bg-card rounded-2xl border border-border p-5 col-span-2 sm:col-span-1">
            <p className="text-sm text-muted-foreground font-light mb-1">?€ê¸?ì¤‘ì¸ ? ì²­</p>
            <p className="text-3xl font-black text-primary">{pendingCount}</p>
          </div>
        </div>

        {/* ?™êµ ?´ë©”???¸ì¦ ?¹ì…˜ */}
        <div className="mb-8">
          <div className="bg-gradient-to-br from-primary/5 to-primary/10 rounded-3xl border border-primary/20 p-6 sm:p-8">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-2xl bg-white shadow-sm flex items-center justify-center flex-shrink-0">
                  <ShieldCheck className={`w-6 h-6 ${user?.isVerified ? "text-green-500" : "text-primary"}`} />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-foreground flex items-center gap-2">
                    ?™êµ ?´ë©”???¸ì¦
                    {user?.isVerified === 1 && (
                      <span className="text-xs bg-green-500 text-white px-2 py-0.5 rounded-full">?¸ì¦ ?„ë£Œ</span>
                    )}
                  </h2>
                  <p className="text-sm text-muted-foreground mt-1">
                    {user?.isVerified === 1 
                      ? `${user.verifiedEmail} ê³„ì •?¼ë¡œ ?¸ì¦?˜ì—ˆ?µë‹ˆ??`
                      : "HUFS ?´ë©”?¼ë¡œ ?¸ì¦?˜ê³  ì»¤ë??ˆí‹° ? ë¢°?„ë? ?’ì—¬ë³´ì„¸??"}
                  </p>
                </div>
              </div>

              {/* ?¸ì¦?˜ì? ?Šì? ? ì??ê²Œë§?ë²„íŠ¼ ?œì‹œ */}
              {user?.isVerified !== 1 && (
                <Button 
                  onClick={() => setIsModalOpen(true)}
                  className="w-full md:w-auto h-12 px-8 rounded-2xl font-black shadow-xl shadow-primary/20 transition-all hover:scale-105 active:scale-95"
                >
                  ?™êµ ?¸ì¦?˜ê¸°
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* ë§ì»¤ë¦¬ì–´ ?¤í????™êµ ?¸ì¦ ëª¨ë‹¬ */}
        <SchoolVerificationModal 
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          onSuccess={() => window.location.reload()} // ?¸ì¦ ?±ê³µ ???˜ì´ì§€ ?ˆë¡œê³ ì¹¨
        />

        {/* ??ë©”ë‰´: ??ëª¨ì§‘ ê¸€ / ? ì²­ ?„í™© ?„í™˜ */}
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
            ??ëª¨ì§‘ ê¸€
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
            ? ì²­ ?„í™©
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
                  const displayStatus = isExpired ? "ë§ˆê°" : post.status;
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
                              <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${displayStatus === "ëª¨ì§‘ì¤? ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"}`}>
                                {displayStatus}
                              </span>
                            </div>
                            <h3 className="font-bold text-foreground group-hover:text-primary transition-colors line-clamp-1">
                              {post.title}
                            </h3>
                            <div className="flex items-center gap-3 mt-2 text-xs text-muted-foreground">
                              <span className="flex items-center gap-1">
                                <Users className="w-3 h-3" />
                                {post.capacity}ëª?                              </span>
                              {deadlineDate && (
                                <span className="flex items-center gap-1">
                                  <Calendar className="w-3 h-3" />
                                  {deadlineDate.toLocaleDateString("ko-KR")} ë§ˆê°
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
                <p className="font-semibold">?„ì§ ?‘ì„±??ëª¨ì§‘ ê¸€???†ìŠµ?ˆë‹¤</p>
                <p className="text-sm mt-1">ì²?ë²ˆì§¸ ëª¨ì§‘ ê¸€???‘ì„±?´ë³´?¸ìš”!</p>
                <Link href="/post/new">
                  <Button className="mt-4" size="sm">ëª¨ì§‘ ê¸€ ?‘ì„±?˜ê¸°</Button>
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
                                ???Œê°œ: {application.introduction}
                              </p>
                            )}
                            <p className="text-xs text-muted-foreground mt-1">
                              {new Date(application.createdAt).toLocaleDateString("ko-KR")} ? ì²­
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
                <p className="font-semibold">?„ì§ ? ì²­??ëª¨ì§‘???†ìŠµ?ˆë‹¤</p>
                <p className="text-sm mt-1">ê´€???ˆëŠ” ?™ì•„ë¦? ?™íšŒ, ?¤í„°?”ì— ? ì²­?´ë³´?¸ìš”!</p>
                <Link href="/board">
                  <Button className="mt-4" size="sm">ê²Œì‹œ??ë³´ëŸ¬ê°€ê¸?/Button>
                </Link>
              </div>
            )}
          </div>
        )}
      </div>
    </Layout>
  );
}

