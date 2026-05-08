import { useState } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { getLoginUrl } from "@/const";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import Layout from "@/components/Layout";
import PostCard from "@/components/PostCard";
import { Link } from "wouter";
import { ArrowRight, Users, GraduationCap, BookOpen, Sparkles } from "lucide-react";

// * 기본?�으�?보여�??�기 ?�워??목록
const POPULAR_KEYWORDS = [
  "?�론?�엔??, "백엔??, "모바??, "기획/?�자??, "?�고리즘", "?�학", "취업/면접", "기�?"
];

// * [???�이지 컴포?�트]
// * ?�비?�의 메인 ?�면?�로, 최신 모집 글�?개인?�된 추천 모집 글??보여줍니??
export default function Home() {
  // ?�증 ?�보 가?�오�?  const { user, isAuthenticated } = useAuth();

  // --- ?�태 관�?---
  const [selectedCategory, setSelectedCategory] = useState<"?�체" | "?�아�? | "?�회" | "?�터??>("?�체");
  const [selectedKeyword, setSelectedKeyword] = useState<string | undefined>(undefined);

  // --- ?�이??조회 (tRPC) ---

  // 1. 최신 모집 글 조회 (카테고리 ?�터 ?�용)
  const { data: latestPosts } = trpc.post.list.useQuery({
    category: selectedCategory === "?�체" ? undefined : selectedCategory,
    status: "모집�?,
    limit: 12,
    sort: "latest",
  });

  // 2. ?�워???�릭 ???�당 ?�워??관??글 조회
  const { data: keywordPosts } = trpc.post.list.useQuery({
    keyword: selectedKeyword,
    status: "모집�?,
    limit: 6,
    sort: "latest",
  }, {
    enabled: !!selectedKeyword, // ?�워?��? ?�택?�었???�만 ?�행
  });

  // 3. 개인??추천 글 조회 (?�워??미선???�에�??�시)
  const { data: recommendedPosts } = trpc.post.recommended.useQuery({ limit: 6 }, {
    enabled: isAuthenticated && !selectedKeyword,
  });

  // 4. ???�로???�보 조회 (??관???�워???�시??
  const { data: profile } = trpc.profile.get.useQuery(undefined, {
    enabled: isAuthenticated,
  });

  // ?�면???�시???�워??결정 (로그???�태�????�워?? ?�니�?기본 ?�워??
  let displayKeywords = POPULAR_KEYWORDS;
  if (isAuthenticated && profile?.keywords) {
    try {
      const parsed = JSON.parse(profile.keywords);
      if (Array.isArray(parsed) && parsed.length > 0) {
        displayKeywords = parsed;
      }
    } catch { /* ignore */ }
  }

  // ?�단 ?�션??보여�??�이??결정 (?�워??검??결과 ?�는 추천 글)
  const keywordSectionPosts = selectedKeyword ? keywordPosts : recommendedPosts;

  return (
    <Layout>
      {/* ?�어�?배너 ?�션 (?�비???�개 �??�비???�작 버튼) */}
      <section className="container pt-6 pb-10">
        <div className="bg-slate-900 rounded-3xl p-10 md:p-14 relative overflow-hidden flex flex-col md:flex-row items-center justify-between shadow-lg">
          {/* 배경 ?�식??그라?�이???�과 */}
          <div className="absolute top-0 right-0 w-64 h-64 bg-primary/20 rounded-full blur-3xl -mr-10 -mt-10 pointer-events-none" />
          <div className="absolute bottom-0 left-0 w-48 h-48 bg-secondary/20 rounded-full blur-3xl -ml-10 -mb-10 pointer-events-none" />
          
          <div className="relative z-10 max-w-xl">
            <h1 className="text-3xl md:text-5xl font-black text-white leading-tight mb-4">
              ?��??�을 ?�한<br />
              <span className="text-primary">?�터?�·프로젝??/span> 매칭
            </h1>
            <p className="text-slate-300 text-lg mb-8 font-medium">
              ?��? 목표가 같�? ?�?�들??HUFSquare?�서 빠르�?찾아보세??
            </p>
            <div className="flex gap-3">
              {isAuthenticated ? (
                <Link href="/post/new">
                  <Button size="lg" className="font-bold rounded-full px-8 bg-primary text-primary-foreground hover:bg-primary/90">
                    모집 글 ?�성?�기
                  </Button>
                </Link>
              ) : (
                <Button
                  size="lg"
                  className="font-bold rounded-full px-8 bg-primary text-primary-foreground hover:bg-primary/90"
                  onClick={() => (window.location.href = getLoginUrl())}
                >
                  3초만??로그?�하�??�작?�기
                </Button>
              )}
            </div>
          </div>
          
          <div className="hidden md:flex relative z-10 w-48 h-48 items-center justify-center">
            <Sparkles className="w-32 h-32 text-primary opacity-80" />
          </div>
        </div>
      </section>

      {/* 카테고리 ?�터 ?�션 */}
      <section className="container pb-6">
        <div className="flex items-center justify-between">
          <div className="flex gap-4 overflow-x-auto pb-2 scrollbar-hide">
            {(["?�체", "?�아�?, "?�회", "?�터??] as const).map((cat) => (
              <button
                key={cat}
                onClick={() => {
                  setSelectedCategory(cat);
                  setSelectedKeyword(undefined); // 카테고리 변�????�택???�워??초기??                }}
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
        </div>
      </section>

      {/* 최신 모집 글 목록 그리??*/}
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
            <p className="font-medium">?�당 카테고리??모집 글???�습?�다</p>
            {isAuthenticated && (
              <Link href="/post/new">
                <Button className="mt-4" size="sm">
                  모집 글 ?�성?�기
                </Button>
              </Link>
            )}
          </div>
        )}
      </section>

      {/* ?�워???�터 �?추천 ?�션 */}
      <section className="container pb-16">
        <h3 className="text-sm font-bold text-muted-foreground mb-4">관???�워??/h3>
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

        {/* ?�워??검??결과 ?�는 추천 모집 글 ?�시 */}
        {keywordSectionPosts && keywordSectionPosts.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {keywordSectionPosts.map((item) => (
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
          selectedKeyword && (
            <div className="text-center py-10 text-muted-foreground border border-dashed rounded-2xl">
              <p className="text-sm">'{selectedKeyword}' ?�워?�에 ?�당?�는 모집 글???�습?�다</p>
            </div>
          )
        )}
      </section>
    </Layout>
  );
}

