import { useState } from "react";
import { useParams, useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import Layout from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import MessageModal from "@/components/MessageModal";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useAuth } from "@/_core/hooks/useAuth";
import { getLoginUrl } from "@/const";
import { toast } from "sonner";
import {
  Calendar,
  Users,
  Tag,
  Eye,
  ArrowLeft,
  Pencil,
  Trash2,
  CheckCircle,
  ClipboardList,
  MessageSquare,
} from "lucide-react";
import { Link } from "wouter";

// * 카테고리별 배지 스타일 정의
const CATEGORY_STYLES: Record<string, string> = {
  동아리: "bg-blue-100 text-blue-700 border-blue-200",
  학회: "bg-teal-100 text-teal-700 border-teal-200",
  스터디: "bg-pink-100 text-pink-700 border-pink-200",
};

// * [게시글 상세 페이지 컴포넌트]
// * 특정 모집 글의 상세 내용을 보여주고, 신청/수정/삭제 기능을 제공합니다.
export default function PostDetail() {
  const { id } = useParams<{ id: string }>(); // URL 파라미터에서 게시글 ID 추출
  const postId = parseInt(id ?? "0");
  const [, navigate] = useLocation();
  const { user, isAuthenticated } = useAuth();
  const utils = trpc.useUtils();

  // --- 상태 관리 ---
  const [applyDialogOpen, setApplyDialogOpen] = useState(false); // 신청 모달 열림 여부
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false); // 삭제 확인 모달 열림 여부
  const [introduction, setIntroduction] = useState(""); // 신청 시 한 줄 소개 내용
  const [messageModalOpen, setMessageModalOpen] = useState(false); // 메시지 모달 열림 여부
  const [selectedReceiver, setSelectedReceiver] = useState<{ id: number; name: string } | null>(null); // 현재 메시지 수신자 정보

  // --- 데이터 조회 (tRPC) ---

  // 1. 게시글 상세 정보 조회
  const { data, isLoading, error } = trpc.post.get.useQuery({ id: postId }, { enabled: !!postId });
  
  // 2. 나의 신청 내역 확인 (이미 신청했는지 확인용)
  const { data: myApplication } = trpc.application.checkMyApplication.useQuery(
    { postId },
    { enabled: isAuthenticated && !!postId, refetchInterval: 30000 }
  );

  // 3. 신청자 목록 조회 (작성자 또는 관리자만 가능)
  const { data: applicationList } = trpc.application.listByPost.useQuery(
    { postId },
    { enabled: isAuthenticated && (data?.post.authorId === user?.id || user?.role === "admin") }
  );

  // --- 뮤테이션 (데이터 변경) ---

  // 1. 모집 신청 제출
  const applyMutation = trpc.application.submit.useMutation({
    onSuccess: () => {
      toast.success("신청이 완료되었습니다!");
      setApplyDialogOpen(false);
      setIntroduction("");
      utils.application.checkMyApplication.invalidate({ postId }); // 신청 정보 갱신
    },
    onError: (err) => {
      if (err.data?.code === "CONFLICT") {
        toast.error("이미 신청한 모집 글입니다.");
      } else {
        toast.error(err.message || "신청에 실패했습니다.");
      }
      setApplyDialogOpen(false);
    },
  });

  // 2. 게시글 삭제
  const deleteMutation = trpc.post.delete.useMutation({
    onSuccess: () => {
      toast.success("게시글이 삭제되었습니다.");
      navigate("/board");
    },
    onError: () => toast.error("삭제에 실패했습니다."),
  });

  // 3. 신청 상태 변경 (수락/거절)
  const updateStatusMutation = trpc.application.updateStatus.useMutation({
    onSuccess: (updated) => {
      toast.success(`신청을 ${updated?.status}했습니다.`);
      utils.application.listByPost.invalidate({ postId }); // 목록 갱신
    },
    onError: () => toast.error("처리에 실패했습니다."),
  });

  // 로딩 상태 처리
  if (isLoading) {
    return (
      <Layout>
        <div className="container py-12">
          <div className="max-w-3xl mx-auto space-y-4 animate-pulse">
            <div className="h-8 bg-muted rounded w-1/4" />
            <div className="h-10 bg-muted rounded w-3/4" />
            <div className="h-48 bg-muted rounded" />
          </div>
        </div>
      </Layout>
    );
  }

  // 에러 또는 데이터 없음 처리
  if (error || !data) {
    return (
      <Layout>
        <div className="container py-12 text-center">
          <p className="text-muted-foreground">게시글을 찾을 수 없습니다.</p>
          <Link href="/board">
            <Button className="mt-4">게시판으로 돌아가기</Button>
          </Link>
        </div>
      </Layout>
    );
  }

  const { post, authorName, authorKeywords } = data;
  const isAuthor = user?.id === post.authorId;
  const isAdmin = user?.role === "admin";
  const canManage = isAuthor || isAdmin; // 수정/삭제 권한 확인
  const deadlineDate = post.deadline ? new Date(post.deadline) : null;
  const isExpired = deadlineDate ? deadlineDate < new Date() : false;
  const displayStatus = isExpired ? "마감" : post.status;

  // 키워드 데이터 파싱 (JSON 문자열 -> 배열)
  let parsedKeywords: string[] = [];
  try { parsedKeywords = JSON.parse(post.keywords ?? "[]"); } catch { /* ignore */ }

  const pendingCount = applicationList?.filter((a) => a.application.status === "대기중").length ?? 0;

  let parsedAuthorKeywords: string[] = [];
  try { parsedAuthorKeywords = JSON.parse((authorKeywords as string) ?? "[]"); } catch { /* ignore */ }

  return (
    <Layout>
      <div className="container py-12">
        <div className="max-w-6xl mx-auto">
          {/* 뒤로가기 버튼 */}
          <Link href="/board">
            <Button variant="ghost" size="sm" className="gap-2 mb-8 text-muted-foreground hover:text-foreground p-0">
              <ArrowLeft className="w-5 h-5" />
              <span className="text-base font-medium">전체 목록으로</span>
            </Button>
          </Link>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
            {/* 왼쪽 컬럼: 본문 내용 */}
            <div className="lg:col-span-2 space-y-10">
              {/* 제목 및 메타 정보 섹션 */}
              <div>
                <h1 className="text-3xl md:text-4xl font-black text-foreground mb-6 leading-tight">
                  {post.title}
                </h1>
                
                <div className="flex items-center justify-between py-4 border-b border-border">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center font-bold text-primary">
                      {authorName?.[0] ?? "U"}
                    </div>
                    <div>
                      <p className="font-bold text-foreground leading-none mb-1">{authorName ?? "익명"}</p>
                      <p className="text-xs text-muted-foreground">{new Date(post.createdAt).toLocaleDateString("ko-KR")}</p>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-4 text-muted-foreground">
                    <span className="flex items-center gap-1 text-sm">
                      <Eye className="w-4 h-4" />
                      {post.viewCount}
                    </span>
                  </div>
                </div>
              </div>

              {/* 본문 섹션 */}
              <div>
                <h2 className="text-xl font-bold text-foreground mb-6">프로젝트/스터디 소개</h2>
                <div className="prose prose-slate max-w-none text-foreground whitespace-pre-wrap leading-relaxed text-lg">
                  {post.content}
                </div>
              </div>

              {/* 관리자/작성자 전용 액션 (수정/삭제) */}
              {canManage && (
                <div className="flex gap-3 pt-6">
                  <Link href={`/post/${post.id}/edit`} className="flex-1">
                    <Button variant="outline" className="w-full gap-2 font-semibold">
                      <Pencil className="w-4 h-4" />
                      수정하기
                    </Button>
                  </Link>
                  <Button
                    variant="outline"
                    className="flex-1 gap-2 text-destructive border-destructive/20 hover:bg-destructive/5 font-semibold"
                    onClick={() => setDeleteDialogOpen(true)}
                  >
                    <Trash2 className="w-4 h-4" />
                    삭제하기
                  </Button>
                </div>
              )}

              {/* 신청자 목록 섹션 (작성자/관리자에게만 표시) */}
              {canManage && applicationList && applicationList.length > 0 && (
                <div className="mt-12 pt-12 border-t border-border">
                  <h2 className="font-black text-xl mb-6 flex items-center gap-2">
                    <ClipboardList className="w-6 h-6 text-primary" />
                    신청자 목록
                    <span className="text-sm bg-primary/10 text-primary px-2.5 py-0.5 rounded-full">
                      {applicationList.length}
                    </span>
                  </h2>
                  <div className="grid gap-4">
                    {applicationList.map(({ application, applicantName, applicantId }) => (
                      <div
                        key={application.id}
                        className="p-5 bg-card rounded-2xl border border-border flex items-start justify-between gap-4"
                      >
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-2">
                            <span className="font-bold">{applicantName ?? "익명"}</span>
                            <Badge variant={application.status === "수락" ? "default" : application.status === "거절" ? "destructive" : "outline"} className="text-[10px]">
                              {application.status}
                            </Badge>
                            {/* 지원자에게 메시지 보내기 버튼 */}
                            <Button
                              variant="ghost"
                              size="icon"
                              className="w-8 h-8 text-muted-foreground hover:text-primary"
                              onClick={() => {
                                if (applicantId) {
                                  setSelectedReceiver({ id: applicantId, name: applicantName ?? "익명" });
                                  setMessageModalOpen(true);
                                }
                              }}
                            >
                              <MessageSquare className="w-4 h-4" />
                            </Button>
                          </div>
                          <p className="text-sm text-muted-foreground">{application.introduction}</p>
                        </div>
                        {/* 신청이 '대기중'인 경우에만 수락/거절 버튼 표시 */}
                        {application.status === "대기중" && (
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              className="bg-green-600 hover:bg-green-700 text-xs h-8"
                              onClick={() => updateStatusMutation.mutate({ applicationId: application.id, status: "수락" })}
                              disabled={updateStatusMutation.isPending}
                            >
                              수락
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-red-500 hover:text-red-600 hover:bg-red-50 text-xs h-8"
                              onClick={() => updateStatusMutation.mutate({ applicationId: application.id, status: "거절" })}
                              disabled={updateStatusMutation.isPending}
                            >
                              거절
                            </Button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* 오른쪽 컬럼: 정보 카드 사이드바 (스크롤 시 고정) */}
            <div className="lg:col-span-1">
              <div className="sticky top-28 space-y-6">
                {/* 상세 정보 요약 카드 */}
                <div className="bg-card rounded-3xl border border-border p-8 shadow-sm">
                  <div className="grid grid-cols-2 gap-y-6 gap-x-4 mb-8 text-sm">
                    <div>
                      <p className="text-muted-foreground font-medium mb-1">모집 구분</p>
                      <p className="font-bold text-foreground">{post.category}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground font-medium mb-1">진행 방식</p>
                      <p className="font-bold text-foreground">{(post as any).meetingType ?? "미정"}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground font-medium mb-1">모집 인원</p>
                      <p className="font-bold text-foreground">{post.capacity}명</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground font-medium mb-1">마감 일정</p>
                      <p className="font-bold text-foreground">
                        {deadlineDate ? deadlineDate.toLocaleDateString("ko-KR") : "상시모집"}
                      </p>
                    </div>
                  </div>

                  <div className="mb-8">
                    <p className="text-muted-foreground text-sm font-medium mb-3">관심 키워드</p>
                    <div className="flex flex-wrap gap-2">
                      {parsedKeywords.length > 0 ? (
                        parsedKeywords.map((kw) => (
                          <span key={kw} className="px-3 py-1 bg-secondary/50 text-secondary-foreground rounded-lg text-xs font-semibold border border-border">
                            {kw}
                          </span>
                        ))
                      ) : (
                        <span className="text-sm text-muted-foreground italic">등록된 키워드가 없습니다.</span>
                      )}
                    </div>
                  </div>

                  {/* 신청 버튼 섹션 (작성자가 아닌 경우에만 표시) */}
                  {!isAuthor && (
                    <div className="space-y-4">
                      {myApplication ? (
                        <div className="w-full py-4 bg-primary/5 rounded-2xl border border-primary/20 text-center">
                          <p className="text-primary font-bold">이미 신청 완료된 모집입니다</p>
                          <p className="text-xs text-muted-foreground mt-1">상태: {myApplication.status}</p>
                        </div>
                      ) : displayStatus === "마감" ? (
                        <Button disabled className="w-full h-14 rounded-2xl text-lg font-bold">모집 마감</Button>
                      ) : (
                        <Button
                          className="w-full h-14 rounded-2xl text-lg font-bold shadow-lg shadow-primary/20 transition-all hover:scale-[1.02] active:scale-[0.98]"
                          onClick={() => (isAuthenticated ? setApplyDialogOpen(true) : (window.location.href = getLoginUrl()))}
                        >
                          {isAuthenticated ? "신청하기" : "로그인하고 신청하기"}
                        </Button>
                      )}

                      {/* 메시지 보내기 버튼 (로그인한 경우에만 표시) */}
                      {isAuthenticated && (
                        <Button
                          variant="outline"
                          className="w-full h-12 rounded-xl font-bold border-primary/20 text-primary hover:bg-primary/5"
                          onClick={() => setMessageModalOpen(true)}
                        >
                          작성자에게 문의하기
                        </Button>
                      )}
                    </div>
                  )}
                </div>

                {/* 작성자 간이 정보 섹션 */}
                <div className="bg-muted/30 rounded-3xl p-6 flex items-center gap-4 border border-border/50">
                  <div className="w-12 h-12 rounded-2xl bg-white shadow-sm flex items-center justify-center font-black text-primary text-xl flex-shrink-0">
                    {authorName?.[0] ?? "U"}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-foreground truncate">{authorName ?? "익명"}</p>
                    {parsedAuthorKeywords.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-1">
                        {parsedAuthorKeywords.map((kw) => (
                          <span key={kw} className="text-[10px] text-muted-foreground bg-white/50 px-1.5 py-0.5 rounded border border-border/50">
                            #{kw}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* [신청 모달] */}
      <Dialog open={applyDialogOpen} onOpenChange={setApplyDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="font-black">신청하기</DialogTitle>
            <DialogDescription>
              <span className="font-semibold text-foreground">{post.title}</span>에 신청합니다.
            </DialogDescription>
          </DialogHeader>
          <div className="py-2">
            <label className="text-sm font-semibold text-foreground mb-2 block">
              한 줄 소개 <span className="text-muted-foreground font-normal">(선택)</span>
            </label>
            <Textarea
              value={introduction}
              onChange={(e) => setIntroduction(e.target.value)}
              placeholder="자신을 간단히 소개해주세요 (최대 300자)"
              maxLength={300}
              rows={4}
              className="resize-none"
            />
            <p className="text-xs text-muted-foreground mt-1 text-right">{introduction.length}/300</p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setApplyDialogOpen(false)}>취소</Button>
            <Button
              onClick={() => applyMutation.mutate({ postId, introduction: introduction || undefined })}
              disabled={applyMutation.isPending}
              className="font-semibold"
            >
              {applyMutation.isPending ? "신청 중..." : "신청 완료"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* [삭제 확인 모달] */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>게시글을 삭제하시겠습니까?</AlertDialogTitle>
            <AlertDialogDescription>
              삭제된 게시글은 복구할 수 없습니다. 기존 신청 내역도 함께 삭제됩니다.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>취소</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteMutation.mutate({ id: post.id })}
              className="bg-destructive hover:bg-destructive/90"
            >
              삭제
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {/* [메시지 모달] */}
      {(messageModalOpen && (selectedReceiver || (data && !selectedReceiver))) && (
        <MessageModal
          open={messageModalOpen}
          onOpenChange={(open) => {
            setMessageModalOpen(open);
            if (!open) setSelectedReceiver(null); // 모달 닫힐 때 선택된 수신자 초기화
          }}
          receiverId={selectedReceiver?.id ?? post.authorId}
          receiverName={selectedReceiver?.name ?? authorName ?? "익명"}
          postId={post.id}
        />
      )}
    </Layout>
  );
}
