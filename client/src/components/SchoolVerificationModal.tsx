import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import { GraduationCap, Mail, CheckCircle2, RotateCcw } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";

interface SchoolVerificationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function SchoolVerificationModal({
  isOpen,
  onClose,
  onSuccess,
}: SchoolVerificationModalProps) {
  const [email, setEmail] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [step, setStep] = useState<"email" | "otp">("email");
  const [timer, setTimer] = useState(180); // 3 minutes
  const [isTimerActive, setIsTimerActive] = useState(false);

  const requestMutation = trpc.auth.requestEmailVerification.useMutation({
    onSuccess: () => {
      setStep("otp");
      setIsTimerActive(true);
      setTimer(180);
      toast.success("인증 번호가 발송되었습니다.");
    },
    onError: (err) => toast.error(err.message),
  });

  const verifyMutation = trpc.auth.verifyEmailCode.useMutation({
    onSuccess: () => {
      toast.success("학교 인증이 완료되었습니다!");
      onSuccess();
      onClose();
    },
    onError: (err) => toast.error(err.message),
  });

  // Timer Logic
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isTimerActive && timer > 0) {
      interval = setInterval(() => {
        setTimer((prev) => prev - 1);
      }, 1000);
    } else if (timer === 0) {
      setIsTimerActive(false);
    }
    return () => clearInterval(interval);
  }, [isTimerActive, timer]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs
      .toString()
      .padStart(2, "0")}`;
  };

  const handleSendEmail = () => {
    if (!email.endsWith("@hufs.ac.kr") && !email.includes("@")) {
      return toast.error("올바른 학교 이메일을 입력해 주세요.");
    }
    requestMutation.mutate({ email });
  };

  const handleVerify = () => {
    if (otpCode.length !== 6) return toast.error("6자리 인증 번호를 입력해 주세요.");
    verifyMutation.mutate({ code: otpCode });
  };

  const handleResend = () => {
    requestMutation.mutate({ email });
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-[420px] rounded-3xl p-0 overflow-hidden border-none shadow-2xl">
        <div className="bg-white p-8">
          <DialogHeader className="flex flex-col items-center justify-center pb-6">
            <div className="w-16 h-16 bg-primary/10 rounded-2xl flex items-center justify-center mb-4 transition-transform hover:scale-110 duration-300">
              <GraduationCap className="w-10 h-10 text-primary" />
            </div>
            <DialogTitle className="text-2xl font-black text-center text-foreground">
              학교 인증이 필요합니다
            </DialogTitle>
            <DialogDescription className="text-center text-muted-foreground mt-2 break-keep">
              마이캠퍼스의 모든 기능을 이용하려면<br />학교 이메일로 인증해 주세요.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-6 py-4">
            {/* Email Input Section */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-muted-foreground ml-1">학교 이메일</label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground/50" />
                  <Input
                    placeholder="email@hufs.ac.kr"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={step === "otp" || requestMutation.isPending}
                    className="pl-10 h-12 rounded-xl border-muted bg-muted/30 focus:bg-white transition-all font-medium"
                  />
                </div>
                {step === "email" && (
                  <Button
                    onClick={handleSendEmail}
                    disabled={requestMutation.isPending || !email.includes("@")}
                    className="h-12 px-6 rounded-xl font-bold shadow-lg shadow-primary/10"
                  >
                    {requestMutation.isPending ? "발송 중" : "인증 요청"}
                  </Button>
                )}
                {step === "otp" && (
                  <Button
                    variant="outline"
                    onClick={handleResend}
                    disabled={requestMutation.isPending || isTimerActive && timer > 150}
                    className="h-12 px-4 rounded-xl font-bold border-primary/20 text-primary hover:bg-primary/5 gap-2"
                  >
                    <RotateCcw className={`w-4 h-4 ${requestMutation.isPending ? 'animate-spin' : ''}`} />
                    재전송
                  </Button>
                )}
              </div>
            </div>

            {/* OTP Input Section */}
            {step === "otp" && (
              <div className="space-y-2 animate-in fade-in slide-in-from-top-4 duration-500">
                <label className="text-xs font-bold text-muted-foreground ml-1">인증번호</label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <InputOTP
                      maxLength={6}
                      value={otpCode}
                      onChange={setOtpCode}
                      className="gap-2"
                    >
                      <InputOTPGroup className="w-full justify-between">
                        {[0, 1, 2, 3, 4, 5].map((index) => (
                          <InputOTPSlot
                            key={index}
                            index={index}
                            className="h-12 flex-1 rounded-xl border-muted bg-muted/30 font-bold text-lg"
                          />
                        ))}
                      </InputOTPGroup>
                    </InputOTP>
                    <span className={`absolute right-3 top-1/2 -translate-y-1/2 text-xs font-mono font-bold ${timer < 30 ? 'text-red-500' : 'text-primary'}`}>
                      {formatTime(timer)}
                    </span>
                  </div>
                  <Button
                    onClick={handleVerify}
                    disabled={verifyMutation.isPending || timer === 0}
                    className="h-12 px-6 rounded-xl font-black shadow-lg shadow-primary/20"
                  >
                    확인
                  </Button>
                </div>
              </div>
            )}
          </div>

          <DialogFooter className="flex flex-col sm:flex-row gap-2 mt-8">
            <Button
              variant="ghost"
              onClick={onClose}
              className="flex-1 h-12 rounded-xl font-bold text-muted-foreground hover:bg-muted/50"
            >
              다음에 하기
            </Button>
            <Button
              onClick={handleVerify}
              className={`flex-1 h-12 rounded-xl font-black shadow-xl transition-all ${
                step === "otp" && otpCode.length === 6
                  ? "bg-primary shadow-primary/25" 
                  : "bg-muted text-muted-foreground cursor-not-allowed"
              }`}
            >
              {verifyMutation.isPending ? "처리 중..." : "인증 완료"}
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}
