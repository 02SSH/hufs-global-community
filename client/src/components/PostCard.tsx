import { Link } from "wouter";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";

interface PostCardProps {
  id: number;
  category: "동아리" | "학회" | "스터디";
  title: string;
  authorName?: string | null;
  capacity: number;
  deadline?: Date | string | null;
  keywords?: string | null;
  status: "모집중" | "마감";
  createdAt?: Date | string;
  score?: number; // 추천 점수
}

const CATEGORY_STYLES: Record<string, string> = {
  동아리: "bg-blue-100 text-blue-700 border-blue-200",
  학회: "bg-teal-100 text-teal-700 border-teal-200",
  스터디: "bg-pink-100 text-pink-700 border-pink-200",
};

const STATUS_STYLES: Record<string, string> = {
  모집중: "bg-green-100 text-green-700",
  마감: "bg-gray-100 text-gray-500",
};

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
  let parsedKeywords: string[] = [];
  try {
    parsedKeywords = JSON.parse(keywords ?? "[]");
  } catch { /* ignore */ }

  const deadlineDate = deadline ? new Date(deadline) : null;
  const isExpired = deadlineDate ? deadlineDate < new Date() : false;
  const displayStatus = isExpired ? "마감" : status;

  return (
    <Link href={`/post/${id}`} className="block no-underline group">
      <div className="bg-card rounded-3xl border border-border/80 p-6 h-full flex flex-col gap-4 hover:shadow-xl hover:border-primary/20 hover:-translate-y-1 transition-all duration-300">
        
        {/* Top row: Category & Status */}
        <div className="flex items-center justify-between">
          <span className="text-sm font-bold text-muted-foreground">
            {category}
          </span>
          <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${STATUS_STYLES[displayStatus]}`}>
            {displayStatus}
          </span>
        </div>

        {/* Title */}
        <h3 className="font-extrabold text-foreground text-lg leading-snug line-clamp-2 group-hover:text-primary transition-colors">
          {title}
        </h3>

        {/* Keywords */}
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

        {/* Spacer to push bottom section down */}
        <div className="flex-1" />

        {/* Bottom row: Divider and Author Info */}
        <div className="pt-4 border-t border-border flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Avatar className="w-6 h-6 border border-border">
              <AvatarFallback className="text-[10px] bg-primary/10 text-primary font-bold">
                {authorName ? authorName.charAt(0) : "U"}
              </AvatarFallback>
            </Avatar>
            <span className="text-sm font-semibold text-foreground">
              {authorName ?? "익명"}
            </span>
          </div>

          <div className="text-xs font-medium text-muted-foreground flex items-center gap-2">
            {score !== undefined && score > 0 && (
              <span className="text-primary bg-primary/10 px-1.5 py-0.5 rounded-md">★ {score}</span>
            )}
            {deadlineDate ? (
              <span>{deadlineDate.toLocaleDateString("ko-KR", { month: "short", day: "numeric" })} 마감</span>
            ) : (
              <span>상시모집</span>
            )}
          </div>
        </div>
      </div>
    </Link>
  );
}
