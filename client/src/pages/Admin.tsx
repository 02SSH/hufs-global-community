import { useState } from "react";
import { trpc } from "@/lib/trpc";
import Layout from "@/components/Layout";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { useAuth } from "@/_core/hooks/useAuth";
import { useLocation } from "wouter";
import { Loader2, Trash2, ShieldAlert, CheckCircle, Ban } from "lucide-react";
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

export default function Admin() {
  const { user, isAuthenticated } = useAuth();
  const [, navigate] = useLocation();
  const utils = trpc.useUtils();

  const [deleteUserId, setDeleteUserId] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<"users" | "reports">("users");

  // Redirect if not admin
  if (isAuthenticated && user?.role !== "admin") {
    navigate("/");
    return null;
  }

  const { data: users, isLoading } = trpc.admin.listUsers.useQuery(undefined, {
    enabled: isAuthenticated && user?.role === "admin" && activeTab === "users",
  });

  const { data: reports, isLoading: reportsLoading } = trpc.admin.listReports.useQuery(undefined, {
    enabled: isAuthenticated && user?.role === "admin" && activeTab === "reports",
  });

  const deleteMutation = trpc.admin.deleteUser.useMutation({
    onSuccess: () => {
      toast.success("사용자가 삭제되었습니다.");
      setDeleteUserId(null);
      utils.admin.listUsers.invalidate();
    },
    onError: (err) => {
      toast.error(err.message || "삭제에 실패했습니다.");
      setDeleteUserId(null);
    },
  });

  const updateReportStatusMutation = trpc.admin.updateReportStatus.useMutation({
    onSuccess: () => {
      toast.success("신고 상태가 업데이트되었습니다.");
      utils.admin.listReports.invalidate();
    },
    onError: (err) => toast.error(err.message),
  });

  const updateUserStatusMutation = trpc.admin.updateUserStatus.useMutation({
    onSuccess: () => {
      toast.success("사용자 상태가 업데이트되었습니다.");
      utils.admin.listUsers.invalidate();
    },
    onError: (err) => toast.error(err.message),
  });

  return (
    <Layout>
      <div className="container py-8 max-w-5xl mx-auto">
        <h1 className="text-3xl font-black mb-8 text-foreground">관리자 대시보드</h1>

        <div className="flex gap-4 mb-6">
          <Button
            variant={activeTab === "users" ? "default" : "outline"}
            onClick={() => setActiveTab("users")}
            className="rounded-xl font-bold"
          >
            가입 회원 관리
          </Button>
          <Button
            variant={activeTab === "reports" ? "default" : "outline"}
            onClick={() => setActiveTab("reports")}
            className="rounded-xl font-bold"
          >
            신고 내역 관리
          </Button>
        </div>

        <div className="bg-card rounded-2xl border border-border p-6 shadow-sm">
          <h2 className="text-xl font-bold mb-4">
            {activeTab === "users" ? "가입 회원 관리" : "신고 내역 관리"}
          </h2>

          {activeTab === "users" && (
            isLoading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-primary" />
            </div>
          ) : !users || users.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              가입된 회원이 없습니다.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>ID</TableHead>
                    <TableHead>이름</TableHead>
                    <TableHead>이메일</TableHead>
                    <TableHead>로그인 방식</TableHead>
                    <TableHead>권한</TableHead>
                    <TableHead>가입일</TableHead>
                    <TableHead className="text-right">관리</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {users.map((u) => (
                    <TableRow key={u.id}>
                      <TableCell>{u.id}</TableCell>
                      <TableCell className="font-medium">{u.name ?? "익명"}</TableCell>
                      <TableCell>{u.email ?? "-"}</TableCell>
                      <TableCell>{u.loginMethod ?? "-"}</TableCell>
                      <TableCell>
                        <span
                          className={`px-2 py-1 rounded-full text-xs font-semibold ${
                            u.role === "admin"
                              ? "bg-primary/20 text-primary"
                              : "bg-muted text-muted-foreground"
                          }`}
                        >
                          {u.role}
                        </span>
                      </TableCell>
                      <TableCell>
                        {new Date(u.createdAt).toLocaleDateString()}
                      </TableCell>
                      <TableCell className="text-right">
                        {u.id !== user?.id && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-destructive border-destructive/30 hover:bg-destructive/10"
                            onClick={() => setDeleteUserId(u.id)}
                          >
                            <Trash2 className="w-4 h-4 mr-1" />
                            삭제
                          </Button>
                        )}
                        {u.status !== "disabled" ? (
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-amber-600 border-amber-600/30 hover:bg-amber-600/10 ml-2"
                            onClick={() => updateUserStatusMutation.mutate({ userId: u.id, status: "disabled" })}
                          >
                            <Ban className="w-4 h-4 mr-1" />
                            정지
                          </Button>
                        ) : (
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-green-600 border-green-600/30 hover:bg-green-600/10 ml-2"
                            onClick={() => updateUserStatusMutation.mutate({ userId: u.id, status: "verified" })}
                          >
                            <CheckCircle className="w-4 h-4 mr-1" />
                            해제
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )
        )}
          {activeTab === "reports" && (
            reportsLoading ? (
              <div className="flex justify-center py-12">
                <Loader2 className="w-8 h-8 animate-spin text-primary" />
              </div>
            ) : !reports || reports.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                접수된 신고 내역이 없습니다.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>신고 ID</TableHead>
                      <TableHead>신고자</TableHead>
                      <TableHead>타겟 종류</TableHead>
                      <TableHead>타겟 ID</TableHead>
                      <TableHead>신고 사유</TableHead>
                      <TableHead>상태</TableHead>
                      <TableHead>일시</TableHead>
                      <TableHead className="text-right">관리</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {reports.map((r) => (
                      <TableRow key={r.report.id}>
                        <TableCell>{r.report.id}</TableCell>
                        <TableCell className="font-medium">{r.reporterName ?? "익명"}</TableCell>
                        <TableCell>
                          <span className="px-2 py-1 rounded-md bg-secondary text-xs font-bold">
                            {r.report.targetType}
                          </span>
                        </TableCell>
                        <TableCell>{r.report.targetId}</TableCell>
                        <TableCell className="max-w-[200px] truncate" title={r.report.reason}>
                          {r.report.reason}
                        </TableCell>
                        <TableCell>
                          <span className={`px-2 py-1 rounded-full text-[10px] font-bold ${
                            r.report.status === "pending" ? "bg-amber-100 text-amber-700" :
                            r.report.status === "resolved" ? "bg-green-100 text-green-700" :
                            "bg-gray-100 text-gray-500"
                          }`}>
                            {r.report.status}
                          </span>
                        </TableCell>
                        <TableCell>{new Date(r.report.createdAt).toLocaleDateString()}</TableCell>
                        <TableCell className="text-right">
                          {r.report.status === "pending" && (
                            <>
                              <Button
                                variant="outline"
                                size="sm"
                                className="text-green-600 border-green-600/30 hover:bg-green-600/10 mr-2"
                                onClick={() => updateReportStatusMutation.mutate({ id: r.report.id, status: "resolved" })}
                              >
                                <CheckCircle className="w-4 h-4 mr-1" /> 처리완료
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                className="text-muted-foreground border-muted hover:bg-muted"
                                onClick={() => updateReportStatusMutation.mutate({ id: r.report.id, status: "dismissed" })}
                              >
                                <ShieldAlert className="w-4 h-4 mr-1" /> 무시
                              </Button>
                            </>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )
          )}
        </div>
      </div>

      <AlertDialog
        open={deleteUserId !== null}
        onOpenChange={(open) => !open && setDeleteUserId(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>사용자를 삭제하시겠습니까?</AlertDialogTitle>
            <AlertDialogDescription>
              이 작업은 취소할 수 없습니다. 사용자의 모든 정보가 삭제됩니다.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>취소</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive hover:bg-destructive/90"
              onClick={() => {
                if (deleteUserId) deleteMutation.mutate({ userId: deleteUserId });
              }}
            >
              삭제
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Layout>
  );
}
