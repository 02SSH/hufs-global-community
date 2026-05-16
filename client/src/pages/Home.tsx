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
  const [kwQuery, setKwQuery] = useState("");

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

  const { data: recommendedPosts } = trpc.post.recommended.useQuery({ limit: 12 }, {
    enabled: isAuthenticated && !selectedKeyword,
  });

  const { data: profile } = trpc.profile.get.useQuery(undefined, {
    enabled: isAuthenticated,
  });

  const { data: suggestions } = trpc.post.getAllKeywords.useQuery(
    { query: kwQuery },
    { enabled: kwQuery.length > 0 }
  );

  let displayKeywords = isAuthenticated ? [] : POPULAR_KEYWORDS;
  if (isAuthenticated && profile?.profile?.keywords) {
    try {
      const parsed = JSON.parse(profile.profile.keywords);
      if (Array.isArray(parsed)) {
        displayKeywords = parsed;
      }
    } catch { /* ignore */ }
  }

  const keywordSectionPosts = selectedKeyword ? keywordPosts : recommendedPosts;

  return (
    <Layout>
      {/* 프로필 설정 유도 배너 */}
      {isAuthenticated && profile && (!profile.profile?.grade || !profile.profile?.keywords) && (
        <section className="container pt-6">
          <div className="bg-gradient-to-r from-primary/20 to-secondary/10 border border-primary/20 rounded-2xl p-4 md:p-6 flex flex-col md:flex-row items-center justify-between gap-4 shadow-sm animate-in fade-in slide-in-from-top-4 duration-500">
            <div className="flex items-center gap-4 text-center md:text-left">
              <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center shrink-0">
                <Sparkles className="w-5 h-5 text-primary" />
              </div>
              <div>
                <p className="font-bold text-foreground">
                  반가워요, {user?.name}님! 👋
                </p>
                <p className="text-sm text-muted-foreground mt-0.5">
                  프로필을 1분 만에 완성하고 나에게 꼭 맞는 활동 추천을 받아보세요.
                </p>
              </div>
            </div>
            <Link href="/profile?setup=true">
              <Button size="lg" className="font-bold rounded-xl px-6 h-11 bg-primary hover:shadow-md transition-all">
                프로필 완성하기
              </Button>
            </Link>
          </div>
        </section>
      )}

      {/* Hero Banner Section */}
      <section className="container pt-6 pb-10">
        <div className="bg-slate-900 rounded-3xl p-10 md:p-14 relative overflow-hidden flex flex-col md:flex-row items-center justify-between shadow-lg">
          {/* Decorative gradients */}
          <div className="absolute top-0 right-0 w-64 h-64 bg-primary/20 rounded-full blur-3xl -mr-10 -mt-10 pointer-events-none" />
          <div className="absolute bottom-0 left-0 w-48 h-48 bg-secondary/20 rounded-full blur-3xl -ml-10 -mb-10 pointer-events-none" />
          
          <div className="relative z-10 max-w-xl">
            <h1 className="text-3xl md:text-5xl font-black text-white leading-tight mb-4">
              외대생을 위한<br />
              <span className="text-primary">동아리·학회·프로젝트</span> 매칭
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
                    지금 바로 시작하기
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

      {/* Keywords Section */}
      <section className="container pb-16">
        <div className="flex flex-col md:flex-row md:items-center justify-start gap-6 mb-6">
          <h3 className="text-sm font-bold text-muted-foreground flex items-center gap-2 flex-shrink-0">
            <Sparkles className="w-4 h-4 text-primary" />
            관심 키워드
          </h3>
          
          {/* Keyword Search & Autocomplete */}
          <div className="relative w-full md:w-64 flex items-center gap-2">
            <div className="relative flex-1">
              <input
                type="text"
                placeholder="키워드 검색..."
                value={kwQuery}
                onChange={(e) => setKwQuery(e.target.value)}
                className="w-full h-9 px-3 rounded-xl border border-border bg-card text-xs font-semibold focus:outline-none focus:border-primary/50 transition-all"
              />
              {suggestions && suggestions.length > 0 && (
                <div className="absolute z-50 top-10 left-0 w-full bg-card border border-border rounded-xl shadow-xl overflow-hidden animate-in fade-in zoom-in duration-200">
                  {suggestions.map((suggestion) => (
                    <button
                      key={suggestion}
                      onClick={() => {
                        setSelectedKeyword(suggestion);
                        setKwQuery("");
                      }}
                      className="w-full px-4 py-2 text-left text-xs font-bold hover:bg-muted transition-colors border-b border-border/50 last:border-0"
                    >
                      # {suggestion}
                    </button>
                  ))}
                </div>
              )}
            </div>
            {selectedKeyword && (
              <Button 
                variant="ghost" 
                size="sm" 
                className="h-9 px-3 rounded-xl text-[10px] font-black bg-primary/5 text-primary hover:bg-primary/10"
                onClick={() => setSelectedKeyword(undefined)}
              >
                필터 해제
              </Button>
            )}
          </div>
        </div>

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
          {isAuthenticated && displayKeywords.length === 0 && !selectedKeyword && (
            <p className="text-xs text-muted-foreground font-medium italic">
              설정된 관심 키워드가 없습니다. 프로필에서 키워드를 설정해보세요!
            </p>
          )}
        </div>

        {/* Keyword Filtered / Recommended Posts Grid */}
        {keywordSectionPosts && keywordSectionPosts.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {/* keywordPosts(post.list)와 recommendedPosts(post.recommended)의 union 타입 추론이
                실패해 any 로 떨어지는 영역 — 명시적 캐스팅으로 우회. PostCard 가 안전한 옵셔널 접근 사용 */}
            {keywordSectionPosts.map((item: typeof keywordSectionPosts[number]) => (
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
