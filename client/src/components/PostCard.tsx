import { Link } from "wouter";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";

// * PostCard ì»´í¬?ŒíŠ¸ ?ì„±(Props) ?•ì˜
interface PostCardProps {
  id: number;
  category: "?™ì•„ë¦? | "?™íšŒ" | "?¤í„°??;
  title: string;
  authorName?: string | null;
  capacity: number;
  deadline?: Date | string | null;
  keywords?: string | null; // JSON ë¬¸ì???•íƒœ
  status: "ëª¨ì§‘ì¤? | "ë§ˆê°";
  createdAt?: Date | string;
  score?: number; // ì¶”ì²œ ?œìŠ¤?œì— ?˜í•œ ?ìˆ˜ (?ˆëŠ” ê²½ìš° ?œì‹œ)
}

// * ì¹´í…Œê³ ë¦¬ë³?ë°°ì? ?¤í???
const CATEGORY_STYLES: Record<string, string> = {
  ?™ì•„ë¦? "bg-blue-100 text-blue-700 border-blue-200",
  ?™íšŒ: "bg-teal-100 text-teal-700 border-teal-200",
  ?¤í„°?? "bg-pink-100 text-pink-700 border-pink-200",
};

// * ?íƒœ(ëª¨ì§‘ì¤?ë§ˆê°)ë³?ë°°ì? ?¤í???
const STATUS_STYLES: Record<string, string> = {
  ëª¨ì§‘ì¤? "bg-green-100 text-green-700",
  ë§ˆê°: "bg-gray-100 text-gray-500",
};

// * [ëª¨ì§‘ ê¸€ ì¹´ë“œ ì»´í¬?ŒíŠ¸]
// * ???”ë©´?´ë‚˜ ê²Œì‹œ?ì—??ê°œë³„ ëª¨ì§‘ ?•ë³´ë¥??”ì•½?´ì„œ ë³´ì—¬ì£¼ëŠ” ì¹´ë“œ ?•íƒœ??ì»´í¬?ŒíŠ¸?…ë‹ˆ??
export default function PostCard({
  id,
  category,
  title,
  authorName,
  capacity,
  deadline,
  keywords,
  status,
  createdAt,
  score,
}: PostCardProps) {
  // ?¤ì›Œ???°ì´???Œì‹±
  let parsedKeywords: string[] = [];
  try {
    parsedKeywords = JSON.parse(keywords ?? "[]");
  } catch { /* ignore */ }

  // ë§ˆê°???•ì¸ ë°??íƒœ(ë§ˆê° ?¬ë?) ê²°ì •
  const deadlineDate = deadline ? new Date(deadline) : null;
  const isExpired = deadlineDate ? deadlineDate < new Date() : false;
  const displayStatus = isExpired ? "ë§ˆê°" : status;

  return (
    <Link href={`/post/${id}`} className="block no-underline group">
      <div className="bg-card rounded-3xl border border-border/80 p-6 h-full flex flex-col gap-4 hover:shadow-xl hover:border-primary/20 hover:-translate-y-1 transition-all duration-300">
        
        {/* ?ë‹¨: ì¹´í…Œê³ ë¦¬ ?´ë¦„ ë°?ëª¨ì§‘ ?íƒœ */}
        <div className="flex items-center justify-between">
          <span className="text-sm font-bold text-muted-foreground">
            {category}
          </span>
          <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${STATUS_STYLES[displayStatus]}`}>
            {displayStatus}
          </span>
        </div>

        {/* ì¤‘ì•™: ê²Œì‹œê¸€ ?œëª© (2ì¤??˜ì–´ê°€ë©?ë§ì¤„?„í‘œ) */}
        <h3 className="font-extrabold text-foreground text-lg leading-snug line-clamp-2 group-hover:text-primary transition-colors">
          {title}
        </h3>

        {/* ?¤ì›Œ???œê·¸ ëª©ë¡ (ìµœë? 4ê°??œì‹œ, ?˜ë¨¸ì§€??+N ?œì‹œ) */}
        <div className="flex flex-wrap gap-1.5 mt-1">
          {parsedKeywords.slice(0, 4).map((kw) => (
            <span
              key={kw}
              className="text-[11px] font-semibold bg-secondary text-secondary-foreground px-2 py-1 rounded-lg"
            >
              {kw}
            </span>
          ))}
          {parsedKeywords.length > 4 && (
            <span className="text-[11px] font-semibold bg-muted text-muted-foreground px-2 py-1 rounded-lg">
              +{parsedKeywords.length - 4}
            </span>
          )}
        </div>

        {/* ì¹´ë“œ ?˜ë‹¨ ?¹ì…˜???„ë˜ë¡?ë°€?´ë‚´ê¸??„í•œ ?¬ë°± */}
        <div className="flex-1" />

        {/* ?˜ë‹¨: êµ¬ë¶„??ë°??‘ì„±???•ë³´/ë§ˆê° ê¸°í•œ */}
        <div className="pt-4 border-t border-border flex items-center justify-between">
          {/* ?‘ì„±???„ë°”?€ ë°??´ë¦„ */}
          <div className="flex items-center gap-2">
            <Avatar className="w-6 h-6 border border-border">
              <AvatarFallback className="text-[10px] bg-primary/10 text-primary font-bold">
                {authorName ? authorName.charAt(0) : "U"}
              </AvatarFallback>
            </Avatar>
            <span className="text-sm font-semibold text-foreground">
              {authorName ?? "?µëª…"}
            </span>
          </div>

          {/* ì¶”ì²œ ?ìˆ˜(?ˆëŠ” ê²½ìš°) ë°?ë§ˆê°??*/}
          <div className="text-xs font-medium text-muted-foreground flex items-center gap-2">
            {score !== undefined && score > 0 && (
              <span className="text-primary bg-primary/10 px-1.5 py-0.5 rounded-md">??{score}</span>
            )}
            {deadlineDate ? (
              <span>{deadlineDate.toLocaleDateString("ko-KR", { month: "short", day: "numeric" })} ë§ˆê°</span>
            ) : (
              <span>?ì‹œëª¨ì§‘</span>
            )}
          </div>
        </div>
      </div>
    </Link>
  );
}

