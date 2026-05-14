import { useState, useEffect, useRef } from "react";
import { useParams, useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import Layout from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/_core/hooks/useAuth";
import { getLoginUrl } from "@/const";
import { toast } from "sonner";
import { ArrowLeft, Plus, X, Image as ImageIcon, Loader2 } from "lucide-react";
import { Link } from "wouter";

// 타입 정의
type Category = "동아리" | "학회" | "스터디";
type MeetingType = "온라인" | "오프라인" | "온오프라인" | "미정";

// 옵션 목록
const CATEGORY_OPTIONS: Category[] = ["동아리", "학회", "스터디"];
const MEETING_OPTIONS: MeetingType[] = ["온라인", "오프라인", "온오프라인", "미정"];

const SUGGESTED_KEYWORDS = [
  "프로그래밍", "AI", "데이터분석", "디자인", "영어", "일본어", "중국어",
  "취업", "스타트업", "봉사", "음악", "스포츠", "독서", "토론", "연구",
  "마케팅", "경제", "법학", "의학", "공학",
];

export default function PostForm() {
  const { id } = useParams<{ id: string }>();
  const isEdit = !!id;
  const postId = id ? parseInt(id) : undefined;
  const [, navigate] = useLocation();
  const { isAuthenticated } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);

  // --- 폼 상태 관리 ---
  const [category, setCategory] = useState<Category>("동아리");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [capacity, setCapacity] = useState<number | string>(10);
  const [deadline, setDeadline] = useState("");
  const [meetingType, setMeetingType] = useState<MeetingType>("미정");
  const [keywords, setKeywords] = useState<string[]>([]);
  const [keywordInput, setKeywordInput] = useState("");
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  // [수정 모드] 데이터 조회
  const { data: existingPost } = trpc.post.get.useQuery(
    { id: postId! },
    { enabled: isEdit && !!postId }
  );

  const isInitialized = useRef(false);

  useEffect(() => {
    if (existingPost && !isInitialized.current) {
      const { post } = existingPost;
      setCategory(post.category);
      setTitle(post.title);
      setContent(post.content);
      setCapacity(post.capacity);
      setMeetingType((post as any).meetingType ?? "미정");
      setImageUrl(post.imageUrl);
      if (post.deadline) {
        const d = new Date(post.deadline);
        // datetime-local format: YYYY-MM-DDTHH:mm
        const year = d.getFullYear();
        const month = (d.getMonth() + 1).toString().padStart(2, '0');
        const day = d.getDate().toString().padStart(2, '0');
        const hours = d.getHours().toString().padStart(2, '0');
        const minutes = d.getMinutes().toString().padStart(2, '0');
        setDeadline(`${year}-${month}-${day}T${hours}:${minutes}`);
      }
      try { setKeywords(JSON.parse(post.keywords ?? "[]")); } catch { /* ignore */ }
      isInitialized.current = true;
    }
  }, [existingPost]);

  // --- 이미지 업로드 ---
  const uploadMutation = trpc.upload.image.useMutation();

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      toast.error("이미지 크기는 5MB 이하여야 합니다.");
      return;
    }

    const reader = new FileReader();
    reader.onloadend = async () => {
      setIsUploading(true);
      try {
        const base64 = reader.result as string;
        const res = await uploadMutation.mutateAsync({
          data: base64,
          name: file.name,
          type: file.type,
        });
        
        if (res?.url) {
          setImageUrl(res.url);
          toast.success("이미지가 업로드되었습니다.");
        } else {
          throw new Error("서버로부터 이미지 URL을 받지 못했습니다.");
        }
      } catch (err: any) {
        console.error("이미지 업로드 에러:", err);
        toast.error(err.message || "이미지 업로드에 실패했습니다.");
      } finally {
        setIsUploading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  // --- 뮤테이션 ---
  const createMutation = trpc.post.create.useMutation({
    onSuccess: (data) => {
      toast.success("모집 글이 등록되었습니다!");
      navigate(`/post/${data?.post.id}`);
    },
    onError: (err) => toast.error(err.message),
  });

  const updateMutation = trpc.post.update.useMutation({
    onSuccess: (data) => {
      toast.success("수정되었습니다!");
      navigate(`/post/${data?.post.id}`);
    },
    onError: (err) => toast.error(err.message),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) {
      toast.error("제목과 내용을 입력해주세요.");
      return;
    }
    
    const payload = {
      category,
      title: title.trim(),
      content: content.trim(),
      capacity: typeof capacity === "string" ? parseInt(capacity) || 1 : capacity,
      deadline: deadline ? new Date(deadline).toISOString() : undefined,
      meetingType,
      keywords,
      imageUrl: imageUrl || undefined,
    };

    if (isEdit && postId) {
      updateMutation.mutate({ id: postId, data: payload });
    } else {
      createMutation.mutate(payload);
    }
  };

  const addKeyword = (kw: string) => {
    const trimmed = kw.trim();
    if (!trimmed || keywords.includes(trimmed) || keywords.length >= 10) return;
    setKeywords([...keywords, trimmed]);
    setKeywordInput("");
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

  const isPending = createMutation.isPending || updateMutation.isPending;

  return (
    <Layout>
      <div className="container py-8">
        <div className="max-w-2xl mx-auto">
          <Link href="/board">
            <Button variant="ghost" size="sm" className="gap-1.5 mb-6 text-muted-foreground">
              <ArrowLeft className="w-4 h-4" /> 게시판으로
            </Button>
          </Link>

          <h1 className="text-3xl font-black mb-2">{isEdit ? "모집 글 수정" : "모집 글 작성"}</h1>
          <p className="text-muted-foreground font-light mb-8">대표 이미지를 설정하고 자세한 모집 정보를 입력하세요</p>

          <form onSubmit={handleSubmit} className="space-y-8">
            {/* 대표 이미지 섹션 */}
            <div className="space-y-3">
              <Label className="font-bold text-base">대표 이미지</Label>
              <div className="flex flex-col gap-4">
                {imageUrl ? (
                  <div className="relative group rounded-3xl overflow-hidden border border-border bg-muted/20">
                    <img src={imageUrl} alt="미리보기" className="w-full h-auto max-h-[400px] object-contain mx-auto" />
                    <button 
                      type="button" 
                      onClick={() => setImageUrl(null)}
                      className="absolute top-4 right-4 bg-white/90 p-2 rounded-full shadow-lg text-destructive hover:scale-110 transition-all opacity-0 group-hover:opacity-100"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploading}
                    className="w-full h-48 border-2 border-dashed border-border rounded-3xl flex flex-col items-center justify-center gap-3 hover:border-primary/50 hover:bg-primary/[0.02] transition-all disabled:opacity-50"
                  >
                    {isUploading ? (
                      <Loader2 className="w-10 h-10 text-primary animate-spin" />
                    ) : (
                      <>
                        <div className="w-12 h-12 bg-primary/5 rounded-2xl flex items-center justify-center">
                          <ImageIcon className="w-6 h-6 text-primary" />
                        </div>
                        <p className="text-sm font-bold text-muted-foreground">이미지 업로드 (선택)</p>
                      </>
                    )}
                  </button>
                )}
                <input type="file" ref={fileInputRef} onChange={handleImageChange} accept="image/*" className="hidden" />
              </div>
            </div>

            <div className="space-y-2">
              <Label className="font-bold">카테고리 *</Label>
              <div className="flex gap-2">
                {CATEGORY_OPTIONS.map((cat) => (
                  <button key={cat} type="button" onClick={() => setCategory(cat)}
                    className={`px-6 py-2.5 rounded-2xl text-sm font-bold border transition-all ${
                      category === cat ? "bg-primary text-primary-foreground border-primary shadow-lg shadow-primary/20" : "bg-card text-muted-foreground border-border hover:bg-muted"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <Label className="font-bold">진행 방식 *</Label>
              <div className="flex gap-2 flex-wrap">
                {MEETING_OPTIONS.map((opt) => (
                  <button key={opt} type="button" onClick={() => setMeetingType(opt)}
                    className={`px-5 py-2.5 rounded-2xl text-sm font-bold border transition-all ${
                      meetingType === opt ? "bg-primary/10 text-primary border-primary/30" : "bg-card text-muted-foreground border-border hover:bg-muted"
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="title" className="font-bold text-base">제목 *</Label>
              <Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="모집 글 제목을 입력하세요" maxLength={200} className="h-12 rounded-xl" required />
            </div>

            <div className="space-y-2">
              <Label htmlFor="content" className="font-bold text-base">내용 *</Label>
              <Textarea id="content" value={content} onChange={(e) => setContent(e.target.value)} placeholder="모집 내용, 활동 소개, 지원 방법 등을 자세히 작성해주세요" rows={12} className="resize-none rounded-2xl p-4" required />
            </div>

            <div className="grid grid-cols-2 gap-6">
              <div className="space-y-2">
                <Label htmlFor="capacity" className="font-bold">모집 인원 *</Label>
                <Input id="capacity" type="number" value={capacity} onChange={(e) => setCapacity(e.target.value)} min={1} max={999} className="h-12 rounded-xl" required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="deadline" className="font-bold">마감 일시 (선택)</Label>
                <Input 
                  id="deadline" 
                  type="datetime-local" 
                  value={deadline} 
                  onChange={(e) => setDeadline(e.target.value)} 
                  min={new Date().toISOString().slice(0, 16)} 
                  className="h-12 rounded-xl" 
                />
              </div>
            </div>

            <div className="space-y-3">
              <Label className="font-bold">키워드 태그 (최대 10개)</Label>
              <div className="flex flex-wrap gap-2 mb-3">
                {keywords.map((kw) => (
                  <span key={kw} className="flex items-center gap-1.5 bg-primary/10 text-primary text-xs px-3 py-1.5 rounded-xl font-bold border border-primary/10">
                    {kw} <button type="button" onClick={() => setKeywords(keywords.filter(k => k !== kw))} className="hover:text-destructive"><X className="w-3.5 h-3.5" /></button>
                  </span>
                ))}
              </div>
              <div className="flex gap-2">
                <Input value={keywordInput} onChange={(e) => setKeywordInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addKeyword(keywordInput); }}} placeholder="키워드 입력" maxLength={30} className="h-12 rounded-xl" />
                <Button type="button" onClick={() => addKeyword(keywordInput)} disabled={keywords.length >= 10} className="h-12 w-12 rounded-xl"><Plus className="w-5 h-5" /></Button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {SUGGESTED_KEYWORDS.filter(kw => !keywords.includes(kw)).slice(0, 10).map(kw => (
                  <button key={kw} type="button" onClick={() => addKeyword(kw)} className="text-[11px] font-bold bg-muted text-muted-foreground px-3 py-1.5 rounded-lg hover:bg-primary/5 hover:text-primary transition-colors">+{kw}</button>
                ))}
              </div>
            </div>

            <div className="flex gap-4 pt-6 border-t border-border/50">
              <Button type="button" variant="ghost" onClick={() => history.back()} className="flex-1 h-14 rounded-2xl font-bold">취소</Button>
              <Button type="submit" disabled={isPending || isUploading} className="flex-[2] h-14 rounded-2xl font-black text-lg shadow-xl shadow-primary/20">
                {isPending ? "처리 중..." : isEdit ? "수정 완료" : "모집 글 등록"}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </Layout>
  );
}
