/**
 * 온보딩 1단계 — 학교 이메일 입력
 *
 * 흐름
 *   사용자 입력 → auth.requestEmailVerification 호출
 *   성공 → sessionStorage 에 email 저장 → /onboarding/verify 로 이동
 *   실패 → toast 로 안내
 */

import { useState } from "react";
import { useLocation } from "wouter";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Mail, Loader2 } from "lucide-react";

const ONBOARDING_EMAIL_KEY = "hufsquare.onboarding.email";

export default function OnboardingEmail() {
  const [, setLocation] = useLocation();
  const [email, setEmail] = useState("");

  const mutation = trpc.auth.requestEmailVerification.useMutation({
    onSuccess: (data) => {
      sessionStorage.setItem(ONBOARDING_EMAIL_KEY, data.email);
      toast.success("인증 코드를 발송했습니다. 메일함을 확인해주세요.");
      setLocation("/onboarding/verify");
    },
    onError: (err) => {
      toast.error(err.message || "코드 발송에 실패했습니다.");
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim().toLowerCase();
    if (!trimmed.endsWith("@hufs.ac.kr")) {
      toast.error("한국외국어대학교 이메일(@hufs.ac.kr)만 사용할 수 있습니다.");
      return;
    }
    mutation.mutate({ email: trimmed });
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-6">
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-2 text-center">
          <div className="mx-auto h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center">
            <Mail className="h-6 w-6 text-primary" />
          </div>
          <CardTitle className="text-2xl">학교 이메일 인증</CardTitle>
          <CardDescription>
            한국외대 재학생만 가입 가능합니다.
            <br />
            본인의 <b>@hufs.ac.kr</b> 이메일을 입력해주세요.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">학교 이메일</Label>
              <Input
                id="email"
                type="email"
                placeholder="hong@hufs.ac.kr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={mutation.isPending}
                autoComplete="email"
                autoFocus
                required
              />
              <p className="text-xs text-muted-foreground">
                코드는 5분 동안 유효합니다.
              </p>
            </div>
            <Button
              type="submit"
              className="w-full h-11"
              disabled={mutation.isPending || !email.trim()}
            >
              {mutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  발송 중...
                </>
              ) : (
                "인증 코드 받기"
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

export { ONBOARDING_EMAIL_KEY };
