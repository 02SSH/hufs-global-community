/**
 * 온보딩 3단계 — 실명·학번·학과·입학년도 입력 후 정회원 전환
 *
 * 흐름
 *   sessionStorage 의 verificationToken / verifiedEmail 로드 (없으면 1단계로)
 *   department.list 로 학과 옵션 가져옴
 *   사용자 입력 → auth.completeRegistration 호출
 *   성공 → sessionStorage 비우고 me.invalidate 후 메인으로
 */

import { useEffect, useMemo, useState } from "react";
import { useLocation } from "wouter";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { UserCheck, Loader2 } from "lucide-react";
import {
  ONBOARDING_TOKEN_KEY,
  ONBOARDING_VERIFIED_EMAIL_KEY,
} from "./Verify";
import { ONBOARDING_EMAIL_KEY } from "./Email";

const CURRENT_YEAR = new Date().getFullYear();
const YEAR_OPTIONS = Array.from({ length: 15 }, (_, i) => CURRENT_YEAR + 1 - i);

export default function OnboardingProfile() {
  const [, setLocation] = useLocation();
  const utils = trpc.useUtils();

  const [verificationToken, setVerificationToken] = useState<string | null>(null);
  const [verifiedEmail, setVerifiedEmail] = useState<string | null>(null);

  const [realName, setRealName] = useState("");
  const [studentId, setStudentId] = useState("");
  const [admissionYear, setAdmissionYear] = useState<string>("");
  const [departmentId, setDepartmentId] = useState<string>("");

  // 1~2단계가 끝나지 않았으면 처음으로 돌려보냄
  useEffect(() => {
    const tok = sessionStorage.getItem(ONBOARDING_TOKEN_KEY);
    const em = sessionStorage.getItem(ONBOARDING_VERIFIED_EMAIL_KEY);
    if (!tok || !em) {
      setLocation("/onboarding/email");
      return;
    }
    setVerificationToken(tok);
    setVerifiedEmail(em);
  }, [setLocation]);

  // 학과 목록 — public 라우터
  const deptQuery = trpc.department.list.useQuery();

  const departments = useMemo(() => deptQuery.data ?? [], [deptQuery.data]);

  const completeMutation = trpc.auth.completeRegistration.useMutation({
    onSuccess: async () => {
      // sessionStorage 정리
      sessionStorage.removeItem(ONBOARDING_EMAIL_KEY);
      sessionStorage.removeItem(ONBOARDING_TOKEN_KEY);
      sessionStorage.removeItem(ONBOARDING_VERIFIED_EMAIL_KEY);

      // me 캐시 무효화 → 새 상태 반영
      await utils.auth.me.invalidate();

      toast.success("가입이 완료되었습니다. 환영합니다!");
      setLocation("/profile?setup=true");
    },
    onError: (err) => {
      // 토큰 만료/재사용 등은 처음으로 되돌림
      const fatal =
        err.data?.code === "UNAUTHORIZED" || err.data?.code === "FORBIDDEN";
      toast.error(err.message || "가입에 실패했습니다.");
      if (fatal) {
        sessionStorage.removeItem(ONBOARDING_TOKEN_KEY);
        sessionStorage.removeItem(ONBOARDING_VERIFIED_EMAIL_KEY);
        setLocation("/onboarding/email");
      }
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!verificationToken) return;

    const trimmedName = realName.trim();
    if (trimmedName.length < 1 || trimmedName.length > 50) {
      toast.error("실명은 1~50자 사이여야 합니다.");
      return;
    }
    if (!/^\d{9,10}$/.test(studentId)) {
      toast.error("학번은 9~10자리 숫자여야 합니다.");
      return;
    }
    const yearNum = Number(admissionYear);
    if (!yearNum || yearNum < 1990 || yearNum > CURRENT_YEAR + 1) {
      toast.error("입학년도를 선택해주세요.");
      return;
    }
    const deptIdNum = Number(departmentId);
    if (!deptIdNum) {
      toast.error("학과를 선택해주세요.");
      return;
    }

    completeMutation.mutate({
      verificationToken,
      realName: trimmedName,
      studentId,
      admissionYear: yearNum,
      departmentId: deptIdNum,
    });
  };

  if (!verificationToken || !verifiedEmail) return null;

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-6">
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-2 text-center">
          <div className="mx-auto h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center">
            <UserCheck className="h-6 w-6 text-primary" />
          </div>
          <CardTitle className="text-2xl">기본 정보 입력</CardTitle>
          <CardDescription>
            인증 이메일: <b>{verifiedEmail}</b>
            <br />
            실명·학번·학과를 입력하면 가입이 완료됩니다.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="realName">실명</Label>
              <Input
                id="realName"
                value={realName}
                onChange={(e) => setRealName(e.target.value)}
                placeholder="홍길동"
                maxLength={50}
                disabled={completeMutation.isPending}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="studentId">학번</Label>
              <Input
                id="studentId"
                value={studentId}
                onChange={(e) =>
                  setStudentId(e.target.value.replace(/[^\d]/g, "").slice(0, 10))
                }
                placeholder="202012345"
                inputMode="numeric"
                disabled={completeMutation.isPending}
                required
              />
              <p className="text-xs text-muted-foreground">
                9~10자리 숫자입니다.
              </p>
            </div>

            <div className="space-y-2">
              <Label>입학년도</Label>
              <Select
                value={admissionYear}
                onValueChange={setAdmissionYear}
                disabled={completeMutation.isPending}
              >
                <SelectTrigger>
                  <SelectValue placeholder="입학년도를 선택하세요" />
                </SelectTrigger>
                <SelectContent>
                  {YEAR_OPTIONS.map((y) => (
                    <SelectItem key={y} value={String(y)}>
                      {y}년
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>학과</Label>
              <Select
                value={departmentId}
                onValueChange={setDepartmentId}
                disabled={completeMutation.isPending || deptQuery.isLoading}
              >
                <SelectTrigger>
                  <SelectValue
                    placeholder={
                      deptQuery.isLoading
                        ? "학과 목록 불러오는 중..."
                        : "학과를 선택하세요"
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  {departments.map((d) => (
                    <SelectItem key={d.id} value={String(d.id)}>
                      {d.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <Button
              type="submit"
              className="w-full h-11"
              disabled={completeMutation.isPending}
            >
              {completeMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  가입 처리 중...
                </>
              ) : (
                "가입 완료하기"
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
