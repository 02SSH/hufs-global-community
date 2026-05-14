import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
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

interface AdvancedSearchModalProps {
  open: boolean;
  onOpenChange: (open: boolean ) => void;
  onSearch: (filters: AdvancedSearchFilters) => void;
}

export interface AdvancedSearchFilters {
  startDate?: string;
  endDate?: string;
  department?: string;
  sortBy?: "views" | "recommended";
}

const DEPARTMENTS = [
  "전체",
  "국어국문학과",
  "영어영문학과",
  "중어중문학과",
  "일어일문학과",
  "사학과",
  "철학과",
  "미디어커뮤니케이션학과",
  "정치외교학과",
  "경제학과",
  "무역학과",
  "경영학과",
  "회계학과",
  "수학과",
  "물리학과",
  "화학과",
  "생물학과",
  "정보통신공학과",
  "컴퓨터공학과",
  "소프트웨어학과",
];

export default function AdvancedSearchModal({
  open,
  onOpenChange,
  onSearch,
}: AdvancedSearchModalProps) {
  // 필터 상태 (프론트만 작동)
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");
  const [department, setDepartment] = useState<string>("전체");
  const [sortBy, setSortBy] = useState<"views" | "recommended" | undefined>(undefined);

  const handleSearch = () => {
    onSearch({
      startDate: startDate || undefined,
      endDate: endDate || undefined,
      department: department !== "전체" ? department : undefined,
      sortBy,
    });
    onOpenChange(false);
  };

  // 초기화 버튼 클릭 시
  const handleReset = () => {
    setStartDate("");
    setEndDate("");
    setDepartment("전체");
    setSortBy(undefined);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>고급 검색</DialogTitle>
        </DialogHeader>

        <div className="flex flex-col gap-6 py-4">
          {/* 작성 날짜 필터 */}
          <div className="flex flex-col gap-2">
            <Label className="text-sm font-semibold">작성 날짜</Label>
            <div className="flex gap-2 items-center">
              <Input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                placeholder="시작 날짜"
                className="flex-1"
              />
              <span className="text-muted-foreground">~</span>
              <Input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                placeholder="종료 날짜"
                className="flex-1"
              />
            </div>
            <p className="text-xs text-muted-foreground">
              {startDate && endDate
                ? `${startDate} ~ ${endDate}`
                : "날짜를 선택하세요"}
            </p>
          </div>

          {/* 학과 필터 */}
          <div className="flex flex-col gap-2">
            <Label htmlFor="department" className="text-sm font-semibold">
              학과
            </Label>
            <Select value={department} onValueChange={setDepartment}>
              <SelectTrigger id="department">
                <SelectValue placeholder="학과를 선택하세요" />
              </SelectTrigger>
              <SelectContent>
                {DEPARTMENTS.map((dept) => (
                  <SelectItem key={dept} value={dept}>
                    {dept}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* 정렬기준 필터 */}
          <div className="flex flex-col gap-2">
            <Label htmlFor="sort" className="text-sm font-semibold">
              정렬기준
            </Label>
            <Select
              value={sortBy ?? "none"}
              onValueChange={(value) =>
                setSortBy((value || "none") as "views" | "recommended" | undefined)
              }
            >
              <SelectTrigger id="sort">
                <SelectValue placeholder="정렬기준을 선택하세요" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">선택하기</SelectItem>
                <SelectItem value="views">조회순</SelectItem>
                <SelectItem value="recommended">추천순</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <DialogFooter className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={handleReset}
            className="flex-1"
          >
            초기화
          </Button>
          <Button type="button" onClick={handleSearch} className="flex-1">
            검색
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}