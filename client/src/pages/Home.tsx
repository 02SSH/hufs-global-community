import { useAuth } from "@/_core/hooks/useAuth";
import { getLoginUrl } from "@/const";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import Layout from "@/components/Layout";
import PostCard from "@/components/PostCard";
import { Link } from "wouter";
import { ArrowRight, Users, GraduationCap, BookOpen, Sparkles } from "lucide-react";

const POPULAR_KEYWORDS = [
  "프론트엔드", "백엔드", "모바일", "기획/디자인", "알고리즘", "어학", "취업/면접", "기타"
];

export default function Home() {
  const { user, isAuthenticated } = useAuth();

  const { data: latestPosts } = trpc.post.list.useQuery({
    status: "모집중",
    limit: 6,
    sort: "latest",
  });

  const { data: recommendedPosts } = trpc.post.recommended.useQuery(
    { limit: 6 },
    { enabled: isAuthenticated }
  );

  const { data: profile } = trpc.profile.get.useQuery(undefined, {
    enabled: isAuthenticated,
  });

  let displayKeywords = POPULAR_KEYWORDS;
  if (isAuthenticated && profile?.keywords) {
    try {
      const parsed = JSON.parse(profile.keywords);
      if (Array.isArray(parsed) && parsed.length > 0) {
        displayKeywords = parsed;
      }
    } catch { /* ignore */ }
  }

  return (
    <Layout>
      {/* Hero Banner Section */}
      <section className="container pt-6 pb-10">
        <div className="bg-slate-900 rounded-3xl p-10 md:p-14 relative overflow-hidden flex flex-col md:flex-row items-center justify-between shadow-lg">
          {/* Decorative gradients */}
          <div className="absolute top-0 right-0 w-64 h-64 bg-primary/20 rounded-full blur-3xl -mr-10 -mt-10 pointer-events-none" />
          <div className="absolute bottom-0 left-0 w-48 h-48 bg-secondary/20 rounded-full blur-3xl -ml-10 -mb-10 pointer-events-none" />
          
          <div className="relative z-10 max-w-xl">
            <h1 className="text-3xl md:text-5xl font-black text-white leading-tight mb-4">
              외대생을 위한<br />
              <span className="text-primary">스터디·프로젝트</span> 매칭
            </h1>
            <p className="text-slate-300 text-lg mb-8 font-medium">
              나와 목표가 같은 팀원들을 HUFSquare에서 빠르게 찾아보세요.
            </p>
            <div className="flex gap-3">
              {isAuthenticated ? (
                <Link href="/post/new">
                  <Button size="lg" className="font-bold rounded-full px-8 bg-primary text-primary-foreground hover:bg-primary/90">
                    모집 글 작성하기
                  </Button>
                </Link>
              ) : (
                <Button
                  size="lg"
                  className="font-bold rounded-full px-8 bg-primary text-primary-foreground hover:bg-primary/90"
                  onClick={() => (window.location.href = getLoginUrl())}
                >
                  3초만에 로그인하고 시작하기
                </Button>
              )}
            </div>
          </div>
          
          <div className="hidden md:flex relative z-10 w-48 h-48 items-center justify-center">
            <Sparkles className="w-32 h-32 text-primary-foreground opacity-80" />
          </div>
        </div>
      </section>

      {/* Filter / Keywords Section */}
      <section className="container pb-10">
        <div className="flex items-center justify-between mb-6">
          <div className="flex gap-4 overflow-x-auto pb-2 scrollbar-hide">
            <Link href="/board">
              <button className="whitespace-nowrap px-4 py-2 rounded-full text-sm font-bold bg-primary text-primary-foreground">
                전체
              </button>
            </Link>
            <Link href="/board?category=동아리">
              <button className="whitespace-nowrap px-4 py-2 rounded-full text-sm font-bold bg-muted text-muted-foreground hover:bg-secondary hover:text-secondary-foreground transition-colors">
                동아리
              </button>
            </Link>
            <Link href="/board?category=학회">
              <button className="whitespace-nowrap px-4 py-2 rounded-full text-sm font-bold bg-muted text-muted-foreground hover:bg-secondary hover:text-secondary-foreground transition-colors">
                학회
              </button>
            </Link>
            <Link href="/board?category=스터디">
              <button className="whitespace-nowrap px-4 py-2 rounded-full text-sm font-bold bg-muted text-muted-foreground hover:bg-secondary hover:text-secondary-foreground transition-colors">
                스터디
              </button>
            </Link>
          </div>
        </div>
        
        {/* Popular/Interested Keywords Chips */}
        <div className="flex flex-wrap gap-2">
          {displayKeywords.map((kw) => (
            <Link key={kw} href={`/board?keyword=${kw}`}>
              <button className="px-3 py-1.5 rounded-xl border border-border bg-card text-xs font-semibold text-muted-foreground hover:border-primary/50 hover:text-primary transition-colors">
                # {kw}
              </button>
            </Link>
          ))}
        </div>
      </section>

      {/* Recommended Posts (로그인 시) */}
      {isAuthenticated && recommendedPosts && recommendedPosts.length > 0 && (
        <section className="container pb-12">
          <div className="flex items-end justify-between mb-6">
            <div>
              <h2 className="text-2xl font-black text-foreground flex items-center gap-2">
                <Sparkles className="w-6 h-6 text-primary" />
                추천 스터디 및 프로젝트
              </h2>
            </div>
            <Link href="/board">
              <Button variant="link" size="sm" className="text-muted-foreground font-bold">
                전체 보기
              </Button>
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {recommendedPosts.map((item) => (
              <PostCard
                key={item.post.id}
                id={item.post.id}
                category={item.post.category}
                title={item.post.title}
                authorName={item.authorName}
                capacity={item.post.capacity}
                deadline={item.post.deadline}
                keywords={item.post.keywords}
                status={item.post.status}
                createdAt={item.post.createdAt}
                score={"score" in item ? (item as { score: number }).score : undefined}
              />
            ))}
          </div>
        </section>
      )}

      {/* Latest Posts */}
      <section className="container pb-16">
        <div className="flex items-end justify-between mb-6">
          <div>
            <h2 className="text-2xl font-black text-foreground">
              신규 등록된 모집글
            </h2>
          </div>
          <div className="flex items-center gap-4">
            <Link href="/board">
              <Button variant="link" size="sm" className="text-muted-foreground font-bold p-0">
                전체 보기
              </Button>
            </Link>
          </div>
        </div>
        {latestPosts && latestPosts.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {latestPosts.map((item) => (
              <PostCard
                key={item.post.id}
                id={item.post.id}
                category={item.post.category}
                title={item.post.title}
                authorName={item.authorName}
                capacity={item.post.capacity}
                deadline={item.post.deadline}
                keywords={item.post.keywords}
                status={item.post.status}
                createdAt={item.post.createdAt}
              />
            ))}
          </div>
        ) : (
          <div className="text-center py-16 text-muted-foreground">
            <BookOpen className="w-12 h-12 mx-auto mb-3 opacity-30" />
            <p className="font-medium">아직 모집 글이 없습니다</p>
            <p className="text-sm mt-1">첫 번째 모집 글을 작성해보세요!</p>
            {isAuthenticated && (
              <Link href="/post/new">
                <Button className="mt-4" size="sm">
                  모집 글 작성하기
                </Button>
              </Link>
            )}
          </div>
        )}
      </section>
    </Layout>
  );
}
