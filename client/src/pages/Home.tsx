import { useState } from "react";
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

  const [selectedCategory, setSelectedCategory] = useState<"전체" | "동아리" | "학회" | "스터디">("전체");
  const [selectedKeyword, setSelectedKeyword] = useState<string | undefined>(undefined);

  const { data: latestPosts } = trpc.post.list.useQuery({
    category: selectedCategory === "전체" ? undefined : selectedCategory,
    status: "모집중",
    limit: 12,
    sort: "latest",
  });

  const { data: keywordPosts } = trpc.post.list.useQuery({
    keyword: selectedKeyword,
    status: "모집중",
    limit: 6,
    sort: "latest",
  }, {
    enabled: !!selectedKeyword,
  });

  const { data: recommendedPosts } = trpc.post.recommended.useQuery({ limit: 6 }, {
    enabled: isAuthenticated && !selectedKeyword,
  });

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

  const keywordSectionPosts = selectedKeyword ? keywordPosts : recommendedPosts;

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
            <div className="flex flex-wrap gap-3">
              {isAuthenticated ? (
                <>
                  <Link href="/post/new">
                    <Button size="lg" className="font-bold rounded-full px-8 bg-primary text-primary-foreground hover:bg-primary/90">
                      모집 글 작성하기
                    </Button>
                  </Link>
                  <Link href="/board">
                    <Button size="lg" variant="outline" className="font-bold rounded-full px-8 bg-white/10 text-white border-white/20 hover:bg-white/20 transition-all">
                      모집 게시판 이동
                    </Button>
                  </Link>
                </>
              ) : (
                <>
                  <Button
                    size="lg"
                    className="font-bold rounded-full px-8 bg-primary text-primary-foreground hover:bg-primary/90"
                    onClick={() => (window.location.href = getLoginUrl())}
                  >
                    3초만에 로그인하고 시작하기
                  </Button>
                  <Link href="/board">
                    <Button size="lg" variant="outline" className="font-bold rounded-full px-8 bg-white/10 text-white border-white/20 hover:bg-white/20 transition-all">
                      모집 게시판 이동
                    </Button>
                  </Link>
                </>
              )}
            </div>
          </div>
          
          <div className="hidden md:flex relative z-10 w-48 h-48 items-center justify-center">
            <Sparkles className="w-32 h-32 text-primary opacity-80" />
          </div>
        </div>
      </section>

      {/* Category Section */}
      <section className="container pb-6">
        <div className="flex items-center justify-between gap-4">
          <div className="flex gap-4 overflow-x-auto pb-2 scrollbar-hide flex-1">
            {(["전체", "동아리", "학회", "스터디"] as const).map((cat) => (
              <button
                key={cat}
                onClick={() => {
                  setSelectedCategory(cat);
                  setSelectedKeyword(undefined); // Reset keyword when changing category
                }}
                className={`whitespace-nowrap px-4 py-2 rounded-full text-sm font-bold transition-colors ${
                  selectedCategory === cat
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "bg-muted text-muted-foreground hover:bg-secondary hover:text-secondary-foreground"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
          <Link href="/board">
            <Button variant="ghost" size="sm" className="hidden sm:flex gap-1.5 font-bold text-muted-foreground hover:text-primary transition-all">
              모집게시판 전체보기 <ArrowRight className="w-4 h-4" />
            </Button>
          </Link>
        </div>
      </section>

      {/* Unified Posts Grid */}
      <section className="container pb-10">
        {latestPosts && latestPosts.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {latestPosts.map((item) => (
              <PostCard
                key={item.post.id}
                id={item.post.id}
                category={item.post.category}
                title={item.post.title}
                authorName={item.authorName}
                authorAvatarUrl={item.authorAvatarUrl}
                capacity={item.post.capacity}
                deadline={item.post.deadline}
                keywords={item.post.keywords}
                status={item.post.status}
                likeCount={(item as any).likeCount}
                commentCount={(item as any).commentCount}
                viewCount={item.post.viewCount}
                imageUrl={item.post.imageUrl}
              />
            ))}
          </div>
        ) : (
          <div className="text-center py-16 text-muted-foreground">
            <BookOpen className="w-12 h-12 mx-auto mb-3 opacity-30" />
            <p className="font-medium">해당 카테고리에 모집 글이 없습니다</p>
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

      {/* Keywords Section (Now below posts) */}
      <section className="container pb-16">
        <h3 className="text-sm font-bold text-muted-foreground mb-4">관심 키워드</h3>
        <div className="flex flex-wrap gap-2 mb-8">
          {displayKeywords.map((kw) => (
            <button
              key={kw}
              onClick={() => setSelectedKeyword(selectedKeyword === kw ? undefined : kw)}
              className={`px-3 py-1.5 rounded-xl border transition-all text-xs font-semibold ${
                selectedKeyword === kw
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border bg-card text-muted-foreground hover:border-primary/50 hover:text-primary"
              }`}
            >
              # {kw}
            </button>
          ))}
        </div>

        {/* Keyword Filtered / Recommended Posts Grid */}
        {keywordSectionPosts && keywordSectionPosts.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {keywordSectionPosts.map((item) => (
              <PostCard
                key={item.post.id}
                id={item.post.id}
                category={item.post.category}
                title={item.post.title}
                authorName={item.authorName}
                authorAvatarUrl={item.authorAvatarUrl}
                capacity={item.post.capacity}
                deadline={item.post.deadline}
                keywords={item.post.keywords}
                status={item.post.status}
                likeCount={(item as any).likeCount}
                commentCount={(item as any).commentCount}
                viewCount={item.post.viewCount}
                imageUrl={item.post.imageUrl}
              />
            ))}
          </div>
        ) : (
          selectedKeyword && (
            <div className="text-center py-10 text-muted-foreground border border-dashed rounded-2xl">
              <p className="text-sm">'{selectedKeyword}' 키워드에 해당하는 모집 글이 없습니다</p>
            </div>
          )
        )}
      </section>
    </Layout>
  );
}
