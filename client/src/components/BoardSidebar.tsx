import { useState } from "react";
import { Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";

export default function BoardSidebar({ onSelect }: { onSelect: (cat: string) => void }) {
  const [open, setOpen] = useState(false);
  const boards = [
    { id: "인기", label: "인기 게시판", icon: "🔥" },
    { id: "동아리", label: "동아리 게시판", icon: "👥" },
    { id: "학회", label: "학회 게시판", icon: "🎓" },
    { id: "스터디", label: "스터디 게시판", icon: "📚" },
  ];

  return (
    <>
      <Button size="icon" variant="ghost" onClick={() => setOpen(true)}><Menu className="w-5 h-5" /></Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="right" className="w-64 p-4">
          <SheetHeader className="mb-4">
            <SheetTitle className="font-black">게시판</SheetTitle>
          </SheetHeader>
          <div className="space-y-2">
            {boards.map((b) => (
              <button key={b.id} onClick={() => { onSelect(b.id); setOpen(false); }} className="w-full flex items-center gap-3 p-3 rounded-xl font-semibold hover:bg-muted">
                <span>{b.icon}</span><span>{b.label}</span>
              </button>
            ))}
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
