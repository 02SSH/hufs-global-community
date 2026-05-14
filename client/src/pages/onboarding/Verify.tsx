/**
 * 온보딩 2단계 — 6자리 인증 코드 입력
 *
 * 흐름
 *   sessionStorage 의 email 로드 (없으면 1단계로)
 *   사용자가 6자리 입력 → auth.verifyEmailCode 호출
 *   성공 → 검증 토큰 sessionStorage 보관 → /onboarding/profile 로 이동
 *   실패 → 남은 시도 횟수 toast 로 안내
 */

import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ShieldCheck, Loader2 } from "lucide-react";
import { ONBOARDING_EMAIL_KEY } from "./Email";

const ONBOARDING_TOKEN_KEY = "hufsquare.onboarding.verificationToken";
const ONBOARDING_VERIFIED_EMAIL_KEY = "hufsquare.onboarding.verifiedEmail";

export default function OnboardingVerify() {
  const [, setLocation] = useLocation();
  const [code, setCode] = useState("");
  const [email, setEmail] = useState<string | null>(null);

  // 1단계의 이메일이 없으면 처음으로 돌려보냄
  useEffect(() => {
    const saved = sessionStorage.getItem(ONBOARDING_EMAIL_KEY);
    if (!saved) {
      setLocation("/onboarding/email");
      return;
    }
    setEmail(saved);
  }, [setLocation]);

  const resendMutation = trpc.auth.requestEmailVerification.useMutation({
    onSuccess: () => toast.success("인증 코드를 다시 발송했습니다."),
    onError: (err) => toast.error(err.message || "재발송에 실패했습니다."),
  });

  const verifyMutation = trpc.auth.verifyEmailCode.useMutation({
    onSuccess: (data) => {
      sessionStorage.setItem(ONBOARDING_TOKEN_KEY, data.verificationToken);
      sessionStorage.setItem(ONBOARDING_VERIFIED_EMAIL_KEY, data.email);
      toast.success("이메일 인증에 성공했습니다.");
      setLocation("/onboarding/profile");
    },
    onError: (err) => {
      toast.error(err.message || "인증에 실패했습니다.");
      setCode("");
    },
  });

  const handleSubmit = (value: string) => {
    if (!email) return;
    if (value.length !== 6) return;
    verifyMutation.mutate({ email, code: value });
  };

  const handleResend = () => {
    if (!email) return;
    resendMutation.mutate({ email });
    setCode("");
  };

  if (!email) return null;

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-6">
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-2 text-center">
          <div className="mx-auto h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center">
            <ShieldCheck className="h-6 w-6 text-primary" />
          </div>
          <CardTitle className="text-2xl">인증 코드 입력</CardTitle>
          <CardDescription>
            <span className="font-medium text-foreground">{email}</span>
            으로 발송된
            <br />
            6자리 코드를 입력해주세요.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex justify-center">
            <InputOTP
              maxLength={6}
              value={code}
              onChange={(v) => {
                setCode(v);
                if (v.length === 6) handleSubmit(v);
              }}
              disabled={verifyMutation.isPending}
              autoFocus
            >
              <InputOTPGroup>
                <InputOTPSlot index={0} />
                <InputOTPSlot index={1} />
                <InputOTPSlot index={2} />
                <InputOTPSlot index={3} />
                <InputOTPSlot index={4} />
                <InputOTPSlot index={5} />
              </InputOTPGroup>
            </InputOTP>
          </div>

          {verifyMutation.isPending && (
            <p className="text-sm text-muted-foreground text-center flex items-center justify-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin" />
              검증 중...
            </p>
          )}

          <div className="space-y-2 pt-2">
            <Button
              type="button"
              variant="ghost"
              className="w-full"
              onClick={handleResend}
              disabled={resendMutation.isPending || verifyMutation.isPending}
            >
              {resendMutation.isPending ? "재발송 중..." : "인증 코드 재발송"}
            </Button>
            <Button
              type="button"
              variant="link"
              className="w-full text-xs text-muted-foreground"
              onClick={() => setLocation("/onboarding/email")}
            >
              다른 이메일로 다시 시작
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export { ONBOARDING_TOKEN_KEY, ONBOARDING_VERIFIED_EMAIL_KEY };
