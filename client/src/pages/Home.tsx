import { useState, useEffect } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { getLoginUrl } from "@/const";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import Layout from "@/components/Layout";
import PostCard from "@/components/PostCard";
import { Link } from "wouter";
import { 
  ArrowRight, 
  Users, 
  GraduationCap, 
  BookOpen, 
  Sparkles, 
  ChevronLeft, 
  ChevronRight, 
  Eye, 
  Heart, 
  MessageSquare, 
  Clock, 
  Megaphone 
} from "lucide-react";

const POPULAR_KEYWORDS = [
  "프론트엔드", "백엔드", "모바일", "기획/디자인", "알고리즘", "어학", "취업/면접", "기타"
];

const getDDay = (deadline: string | null | Date) => {
  if (!deadline) return "상시 모집";
  const target = new Date(deadline);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  target.setHours(0, 0, 0, 0);
  const diffTime = target.getTime() - today.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  if (diffDays === 0) return "D-Day";
  if (diffDays > 0) return `D-${diffDays}`;
  return "모집 종료";
};

export default function Home() {
  const { user, isAuthenticated } = useAuth();

  const [selectedCategory, setSelectedCategory] = useState<"전체" | "동아리" | "학회" | "스터디">("전체");
  const [selectedKeyword, setSelectedKeyword] = useState<string | undefined>(undefined);
  const [kwQuery, setKwQuery] = useState("");

  // 실시간 조회수 기준 인기 모집글 3개 가져오기
  const { data: popularPostsData } = trpc.post.list.useQuery({
    sortBy: "views",
    limit: 3,
    status: "모집중",
  });
  
  const popularPosts = popularPostsData || [];

  // 캐러셀 상태 및 타이머 설정
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const totalSlides = 1 + popularPosts.length;

  useEffect(() => {
    if (isHovered) return;
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % totalSlides);
    }, 5000);
    return () => clearInterval(timer);
  }, [totalSlides, isHovered]);

  const handlePrev = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    setCurrentSlide((prev) => (prev - 1 + totalSlides) % totalSlides);
  };

  const handleNext = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    setCurrentSlide((prev) => (prev + 1) % totalSlides);
  };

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
      {/* Hero Banner Carousel Section */}
      <section className="container pt-6 pb-10">
        <div 
          className="relative rounded-3xl w-full overflow-hidden shadow-lg h-[460px] md:h-[350px] group/carousel select-none bg-slate-900"
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
        >
          {/* Slider Container */}
          <div 
            className="flex h-full w-full transition-transform duration-700 ease-in-out"
            style={{ transform: `translateX(-${currentSlide * 100}%)`, width: `${totalSlides * 100}%` }}
          >
            {/* Slide 1: Custom Notice Banner (3번 사진 스타일) */}
            <div 
              style={{ width: `${100 / totalSlides}%` }}
              className="h-full flex-shrink-0 bg-[#FEDF6F] relative p-8 md:p-14 flex flex-col md:flex-row items-center justify-between overflow-hidden"
            >
              {/* Decorative backgrounds */}
              <div className="absolute top-[-50px] right-[-50px] w-64 h-64 bg-amber-400/20 rounded-full blur-3xl pointer-events-none" />
              <div className="absolute bottom-[-50px] left-[-50px] w-48 h-48 bg-amber-300/30 rounded-full blur-3xl pointer-events-none" />

              <div className="relative z-10 max-w-xl text-left">
                <div className="mb-4">
                  <span className="bg-[#F35F64] text-white text-[10px] font-black px-2.5 py-0.5 rounded-full uppercase tracking-wider select-none shadow-xs">
                    NOTICE
                  </span>
                </div>
                <h1 className="text-2xl md:text-4xl font-black text-slate-900 leading-tight mb-4 break-keep">
                  HUFSquare 오픈채팅방 OPEN 💭
                </h1>
                <p className="text-slate-800 text-xs md:text-base mb-8 font-bold leading-normal break-keep">
                  모집 정보를 가장 빠르게 받아볼 얼리어답터를 구해요! 
                  <br />
                  외대 학우들과 소통하고 실시간 모집 알림을 편리하게 받아보세요.
                </p>
                <div className="flex flex-wrap gap-3">
                  <a href="https://open.kakao.com" target="_blank" rel="noopener noreferrer">
                    <Button size="lg" className="font-bold rounded-full px-6 bg-slate-900 text-white hover:bg-slate-800 shadow-md flex items-center gap-1.5 cursor-pointer">
                      오픈채팅 참여하기
                      <ArrowRight className="w-4 h-4" />
                    </Button>
                  </a>
                  <Link href="/board">
                    <Button size="lg" variant="outline" className="font-bold rounded-full px-6 bg-white/40 text-slate-900 border-slate-400 hover:bg-white/60 transition-all cursor-pointer">
                      모집 게시판 이동
                    </Button>
                  </Link>
                </div>
              </div>

              {/* Right Side: Chat Application CSS Mockup */}
              <div className="hidden md:flex relative z-10 items-end justify-center h-full w-[280px] pb-4">
                <div className="absolute top-[15%] left-[10%] animate-bounce duration-1000 z-20">
                  <div className="bg-amber-400 text-amber-950 p-2.5 rounded-full shadow-lg border border-amber-300">
                    <Megaphone className="w-6 h-6 animate-pulse" />
                  </div>
                </div>
                {/* Smartphone window */}
                <div className="bg-slate-50/90 dark:bg-slate-900/90 rounded-t-3xl border-t-[8px] border-x-[8px] border-slate-300 dark:border-slate-850 w-[240px] h-[190px] p-3 flex flex-col justify-end gap-2 shadow-2xl relative overflow-hidden">
                  <div className="text-[9px] text-muted-foreground font-black text-center mb-1 border-b border-border/20 pb-1">
                    HUFSquare 공식 오픈채팅
                  </div>
                  {/* Chat bubble 1 */}
                  <div className="bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-[10px] font-bold text-slate-800 dark:text-slate-250 p-2 py-1.5 rounded-2xl rounded-tl-none max-w-[85%] shadow-xs leading-normal self-start text-left">
                    HUFSquare 오픈채팅에 오신 것을 환영합니다 👋
                  </div>
                  {/* Chat bubble 2 */}
                  <div className="bg-[#22C55E] text-white text-[10px] font-bold p-2 py-1.5 rounded-2xl rounded-tr-none max-w-[85%] shadow-xs leading-normal self-end text-left">
                    하루 세 번, 새로 등록된 인기 모집글 소식을 보내드려요! 💌
                  </div>
                </div>
              </div>
            </div>

            {/* Dynamic Slides: Popular Posts */}
            {popularPosts.map((postItem) => {
              const { post, authorName, authorAvatarUrl, likeCount, commentCount } = postItem;
              
              // Parse keywords
              let keywordsArray: string[] = [];
              if (post.keywords) {
                try {
                  const parsed = JSON.parse(post.keywords);
                  if (Array.isArray(parsed)) keywordsArray = parsed;
                } catch {
                  keywordsArray = post.keywords.split(",").map(k => k.trim()).filter(Boolean);
                }
              }

              const dDayStr = getDDay(post.deadline);

              return (
                <div 
                  key={post.id}
                  style={{ width: `${100 / totalSlides}%` }}
                  className="h-full flex-shrink-0 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 relative p-8 md:p-14 flex flex-col md:flex-row items-center justify-between overflow-hidden"
                >
                  {/* Decorative glowing gradient blur */}
                  <div className="absolute top-[-40px] right-[-40px] w-72 h-72 bg-indigo-500/20 rounded-full blur-3xl pointer-events-none" />
                  <div className="absolute bottom-[-40px] left-[-40px] w-56 h-56 bg-rose-500/10 rounded-full blur-3xl pointer-events-none" />

                  <div className="relative z-10 max-w-xl text-left">
                    <div className="mb-4 flex items-center gap-2">
                      <span className="bg-gradient-to-r from-amber-500 to-rose-500 text-white text-[10px] font-black px-2.5 py-0.5 rounded-md uppercase tracking-wider select-none flex items-center gap-1 shadow-sm">
                        <Sparkles className="w-3 h-3 text-amber-200 animate-pulse animate-duration-1000" />
                        POPULAR
                      </span>
                      <span className="bg-white/10 text-white text-[10px] font-bold px-2 py-0.5 rounded-md">
                        {post.category}
                      </span>
                      <span className="bg-indigo-500/30 text-indigo-300 text-[10px] font-bold px-2 py-0.5 rounded-md">
                        {dDayStr}
                      </span>
                    </div>

                    <h1 className="text-2xl md:text-3xl font-black text-white leading-snug mb-4 break-keep line-clamp-2">
                      {post.title}
                    </h1>

                    <p className="text-slate-300 text-xs md:text-sm mb-6 font-medium leading-relaxed break-keep line-clamp-2">
                      🔥 지금 외대 학우들이 가장 뜨겁게 열람 중인 화제의 인기글입니다.
                      <br />
                      정원: {post.capacity}명 | 키워드: {keywordsArray.map(k => `#${k}`).join(" ")}
                    </p>

                    <div className="flex flex-wrap gap-3">
                      <Link href={`/post/${post.id}`}>
                        <Button size="lg" className="font-bold rounded-full px-6 bg-primary text-primary-foreground hover:bg-primary/90 shadow-lg flex items-center gap-1.5 cursor-pointer">
                          모집글 보러가기
                          <ArrowRight className="w-4 h-4" />
                        </Button>
                      </Link>
                      <Link href="/board">
                        <Button size="lg" variant="outline" className="font-bold rounded-full px-6 bg-white/10 text-white border-white/20 hover:bg-white/20 transition-all cursor-pointer">
                          모집 게시판 이동
                        </Button>
                      </Link>
                    </div>
                  </div>

                  {/* Right Side: Popular Post Glassmorphic Card Mockup */}
                  <div className="hidden md:flex relative z-10 items-center justify-center w-[280px]">
                    <div className="bg-white/10 dark:bg-slate-900/40 backdrop-blur-xl border border-white/20 rounded-3xl p-5 w-full shadow-2xl transition-all duration-300 hover:scale-[1.03] hover:border-white/30 flex flex-col gap-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-full bg-slate-800 border border-white/10 overflow-hidden flex items-center justify-center font-bold text-xs text-white">
                          {authorAvatarUrl ? (
                            <img src={authorAvatarUrl} alt={authorName || ""} className="w-full h-full object-cover" />
                          ) : (
                            authorName?.substring(0, 1) || "U"
                          )}
                        </div>
                        <div className="text-left">
                          <div className="text-xs font-black text-white">{authorName || "익명 학우"}</div>
                          <div className="text-[9px] text-slate-400 font-semibold flex items-center gap-1">
                            <Clock className="w-2.5 h-2.5" /> 방금 전
                          </div>
                        </div>
                      </div>

                      <div className="text-left border-y border-white/5 py-2">
                        <div className="text-[10px] text-indigo-400 font-black mb-1">{post.category}</div>
                        <div className="text-xs font-black text-white line-clamp-2 leading-snug">{post.title}</div>
                      </div>

                      {/* Keywords list */}
                      <div className="flex flex-wrap gap-1">
                        {keywordsArray.slice(0, 3).map((kw, i) => (
                          <span key={i} className="text-[9px] font-bold bg-white/5 text-slate-300 px-2 py-0.5 rounded-md">
                            #{kw}
                          </span>
                        ))}
                      </div>

                      {/* Stats */}
                      <div className="flex items-center gap-4 text-slate-450 text-[10px] pt-1 font-bold">
                        <span className="flex items-center gap-1">
                          <Eye className="w-3.5 h-3.5 text-indigo-400" />
                          {post.viewCount || 0}
                        </span>
                        <span className="flex items-center gap-1">
                          <Heart className="w-3.5 h-3.5 text-rose-500 fill-rose-500" />
                          {likeCount || 0}
                        </span>
                        <span className="flex items-center gap-1">
                          <MessageSquare className="w-3.5 h-3.5 text-sky-400" />
                          {commentCount || 0}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Navigation Control Pill (3번 사진 스타일) */}
          <div className="bg-white text-slate-900 border border-slate-200/80 px-4 py-1.5 rounded-full flex items-center gap-3 font-bold text-xs select-none shadow-md z-20 absolute bottom-4 right-4 md:bottom-6 md:right-6">
            <button 
              onClick={handlePrev}
              className="hover:text-primary transition-colors cursor-pointer p-0.5 flex items-center justify-center active:scale-90"
              title="이전 슬라이드"
            >
              <ChevronLeft className="w-4 h-4 text-slate-800 font-black" />
            </button>
            <div className="flex items-center gap-1 select-none font-black text-slate-800">
              <span>{currentSlide + 1}</span>
              <span className="opacity-30">|</span>
              <span>{totalSlides}</span>
            </div>
            <button 
              onClick={handleNext}
              className="hover:text-primary transition-colors cursor-pointer p-0.5 flex items-center justify-center active:scale-90"
              title="다음 슬라이드"
            >
              <ChevronRight className="w-4 h-4 text-slate-800 font-black" />
            </button>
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
                className={`whitespace-nowrap px-3.5 py-1.5 rounded-full text-sm font-bold transition-colors ${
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
