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
  isOpen: boolean;    // ëª¨ë‹¬???´ë¦¼/?«í˜ ?íƒœ
  onClose: () => void; // ëª¨ë‹¬???«ì„ ???¸ì¶œ?˜ëŠ” ?¨ìˆ˜
  onSuccess: () => void; // ?¸ì¦ ?±ê³µ ???¸ì¶œ?˜ëŠ” ?¨ìˆ˜
}

// * [?™êµ ?¸ì¦ ëª¨ë‹¬ ì»´í¬?ŒíŠ¸]
// * ë§ì»¤ë¦¬ì–´ ?¤í??¼ì˜ UIë¥?ê°€ì§??™êµ ë©”ì¼ ?¸ì¦ ëª¨ë‹¬?…ë‹ˆ??
// * ?´ë©”???…ë ¥ -> ?¸ì¦ë²ˆí˜¸ ë°œì†¡ -> ë²ˆí˜¸ ê²€ì¦??œì„œë¡?ì§„í–‰?©ë‹ˆ??
export function SchoolVerificationModal({
  isOpen,
  onClose,
  onSuccess,
}: SchoolVerificationModalProps) {
  // --- ?íƒœ ê´€ë¦?---
  const [email, setEmail] = useState(""); // ?…ë ¥???´ë©”??  const [otpCode, setOtpCode] = useState(""); // ?…ë ¥??6?ë¦¬ ?¸ì¦ë²ˆí˜¸
  const [step, setStep] = useState<"email" | "otp">("email"); // ?„ì¬ ?¨ê³„ (?´ë©”???…ë ¥ / ë²ˆí˜¸ ?…ë ¥)
  const [timer, setTimer] = useState(180); // ?¨ì? ?œê°„ (ì´??¨ìœ„, ê¸°ë³¸ 3ë¶?
  const [isTimerActive, setIsTimerActive] = useState(false); // ?€?´ë¨¸ ?œì„±???¬ë?

  // --- API ?¸ì¶œ (TRPC) ---
  
  // ?¸ì¦ ë©”ì¼ ë°œì†¡ ?”ì²­
  const requestMutation = trpc.auth.requestEmailVerification.useMutation({
    onSuccess: () => {
      setStep("otp"); // ?¤ìŒ ?¨ê³„(ë²ˆí˜¸ ?…ë ¥)ë¡??´ë™
      setIsTimerActive(true); // ?€?´ë¨¸ ?œì‘
      setTimer(180); // ?€?´ë¨¸ ì´ˆê¸°??      toast.success("?¸ì¦ ë²ˆí˜¸ê°€ ë°œì†¡?˜ì—ˆ?µë‹ˆ??");
    },
    onError: (err) => toast.error(err.message),
  });

  // ?¸ì¦ ë²ˆí˜¸ ê²€ì¦??”ì²­
  const verifyMutation = trpc.auth.verifyEmailCode.useMutation({
    onSuccess: () => {
      toast.success("?™êµ ?¸ì¦???„ë£Œ?˜ì—ˆ?µë‹ˆ??");
      onSuccess(); // ë¶€ëª?ì»´í¬?ŒíŠ¸???±ê³µ ?Œë¦¼
      onClose(); // ëª¨ë‹¬ ?«ê¸°
    },
    onError: (err) => toast.error(err.message),
  });

  // --- ?€?´ë¨¸ ë¡œì§ ---
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isTimerActive && timer > 0) {
      interval = setInterval(() => {
        setTimer((prev) => prev - 1);
      }, 1000);
    } else if (timer === 0) {
      setIsTimerActive(false); // ?œê°„ ì´ˆê³¼ ???€?´ë¨¸ ?•ì?
    }
    return () => clearInterval(interval);
  }, [isTimerActive, timer]);

  // ì´??¨ìœ„ë¥?MM:SS ?•ì‹?¼ë¡œ ë³€??  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs
      .toString()
      .padStart(2, "0")}`;
  };

  // --- ?´ë²¤???¸ë“¤??---

  // ë©”ì¼ ë°œì†¡ ë²„íŠ¼ ?´ë¦­ ??  const handleSendEmail = () => {
    if (!email.endsWith("@hufs.ac.kr") && !email.includes("@")) {
      return toast.error("?¬ë°”ë¥??™êµ ?´ë©”?¼ì„ ?…ë ¥??ì£¼ì„¸??");
    }
    requestMutation.mutate({ email });
  };

  // ?¸ì¦ ?„ë£Œ(?•ì¸) ë²„íŠ¼ ?´ë¦­ ??  const handleVerify = () => {
    if (otpCode.length !== 6) return toast.error("6?ë¦¬ ?¸ì¦ ë²ˆí˜¸ë¥??…ë ¥??ì£¼ì„¸??");
    verifyMutation.mutate({ code: otpCode });
  };

  // ?¸ì¦ ë²ˆí˜¸ ?¬ì „???´ë¦­ ??  const handleResend = () => {
    requestMutation.mutate({ email });
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-[420px] rounded-3xl p-0 overflow-hidden border-none shadow-2xl">
        <div className="bg-white p-8">
          {/* ëª¨ë‹¬ ?ë‹¨: ?„ì´ì½?ë°??œëª© */}
          <DialogHeader className="flex flex-col items-center justify-center pb-6">
            <div className="w-16 h-16 bg-primary/10 rounded-2xl flex items-center justify-center mb-4 transition-transform hover:scale-110 duration-300">
              <GraduationCap className="w-10 h-10 text-primary" />
            </div>
            <DialogTitle className="text-2xl font-black text-center text-foreground">
              ?™êµ ?¸ì¦???„ìš”?©ë‹ˆ??            </DialogTitle>
            <DialogDescription className="text-center text-muted-foreground mt-2 break-keep">
              ë§ˆì´ìº í¼?¤ì˜ ëª¨ë“  ê¸°ëŠ¥???´ìš©?˜ë ¤ë©?br />?™êµ ?´ë©”?¼ë¡œ ?¸ì¦??ì£¼ì„¸??
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-6 py-4">
            {/* 1?¨ê³„: ?™êµ ?´ë©”???…ë ¥ ?¹ì…˜ */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-muted-foreground ml-1">?™êµ ?´ë©”??/label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground/50" />
                  <Input
                    placeholder="waterbin@hufs.ac.kr"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={step === "otp"} // ë²ˆí˜¸ ?…ë ¥ ?¨ê³„?ì„œ???˜ì • ë¶ˆê?
                    className="pl-10 h-12 rounded-xl border-muted bg-muted/30 focus:bg-white transition-all font-medium"
                  />
                </div>
                {/* 2?¨ê³„?ì„œë§?ë³´ì´???¬ì „??ë²„íŠ¼ */}
                {step === "otp" && (
                  <Button
                    variant="outline"
                    onClick={handleResend}
                    disabled={requestMutation.isPending || (isTimerActive && timer > 150)}
                    className="h-12 px-4 rounded-xl font-bold border-primary/20 text-primary hover:bg-primary/5 gap-2"
                  >
                    <RotateCcw className={`w-4 h-4 ${requestMutation.isPending ? 'animate-spin' : ''}`} />
                    ?¬ì „??                  </Button>
                )}
              </div>
            </div>

            {/* 2?¨ê³„: ?¸ì¦ë²ˆí˜¸ ?…ë ¥ ?¹ì…˜ (step??"otp"???Œë§Œ ?œì‹œ) */}
            {step === "otp" && (
              <div className="space-y-2 animate-in fade-in slide-in-from-top-4 duration-500">
                <label className="text-xs font-bold text-muted-foreground ml-1">?¸ì¦ë²ˆí˜¸</label>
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
                    {/* ?°ì¸¡ ?˜ë‹¨ ?€?´ë¨¸ ?œì‹œ */}
                    <span className={`absolute right-3 top-1/2 -translate-y-1/2 text-xs font-mono font-bold ${timer < 30 ? 'text-red-500' : 'text-primary'}`}>
                      {formatTime(timer)}
                    </span>
                  </div>
                  <Button
                    onClick={handleVerify}
                    disabled={verifyMutation.isPending || timer === 0}
                    className="h-12 px-6 rounded-xl font-black shadow-lg shadow-primary/20"
                  >
                    ?•ì¸
                  </Button>
                </div>
              </div>
            )}
          </div>

          {/* ëª¨ë‹¬ ?˜ë‹¨ ë²„íŠ¼ ?¹ì…˜ */}
          <DialogFooter className="flex flex-col sm:flex-row gap-2 mt-8">
            <Button
              variant="ghost"
              onClick={onClose}
              className="flex-1 h-12 rounded-xl font-bold text-muted-foreground hover:bg-muted/50"
            >
              ?¤ìŒ???˜ê¸°
            </Button>
            <Button
              disabled={step === "email" || verifyMutation.isPending}
              onClick={handleVerify}
              className={`flex-1 h-12 rounded-xl font-black shadow-xl transition-all ${
                step === "otp" 
                  ? "bg-primary shadow-primary/25" 
                  : "bg-muted text-muted-foreground cursor-not-allowed"
              }`}
            >
              {verifyMutation.isPending ? "ì²˜ë¦¬ ì¤?.." : "?„ë£Œ"}
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}

