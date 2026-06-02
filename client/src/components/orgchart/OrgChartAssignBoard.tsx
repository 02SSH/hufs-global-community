import { useMemo } from "react";
import {
  buildOrgTree,
  type OrgChartPosition,
  type OrgTreeNode,
} from "@shared/orgChart";

type AppItem = {
  application: {
    id: number;
    status: string;
    assignedPositionId: string | null;
    hopedPositionId: string | null;
  };
  applicantName: string | null;
};

interface OrgChartAssignBoardProps {
  positions: OrgChartPosition[];
  applications: AppItem[];
  onAssign: (applicationId: number, positionId: string | null) => void;
  busy?: boolean;
}

const STATUS_STYLE: Record<string, string> = {
  대기중: "bg-amber-100 text-amber-700",
  "1차합격": "bg-violet-100 text-violet-700",
  수락: "bg-green-100 text-green-700",
  거절: "bg-red-100 text-red-600",
};

/**
 * 작성자용 조직도 배치 보드 — 직책별 배치된 지원자 + 충원율 + 미배치 버킷.
 * 각 지원자의 select 로 직책을 배치/이동/해제한다(서버가 정원 검증).
 */
export function OrgChartAssignBoard({
  positions,
  applications,
  onAssign,
  busy,
}: OrgChartAssignBoardProps) {
  const byPosition = useMemo(() => {
    const map = new Map<string, AppItem[]>();
    for (const a of applications) {
      const pid = a.application.assignedPositionId;
      if (pid) {
        const arr = map.get(pid) ?? [];
        arr.push(a);
        map.set(pid, arr);
      }
    }
    return map;
  }, [applications]);

  const unassigned = applications.filter(
    (a) => !a.application.assignedPositionId
  );

  const titleOf = (id: string | null): string | null =>
    id ? positions.find((p) => p.id === id)?.title ?? "삭제된 직책" : null;

  // 트리 순서 + depth
  const ordered: { node: OrgTreeNode; depth: number }[] = [];
  const walk = (nodes: OrgTreeNode[]) => {
    for (const n of nodes) {
      ordered.push({ node: n, depth: n.depth });
      walk(n.children);
    }
  };
  walk(buildOrgTree(positions));

  const ApplicantRow = ({ a }: { a: AppItem }) => {
    const hoped = titleOf(a.application.hopedPositionId);
    return (
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-background px-2.5 py-1.5">
        <span className="text-sm font-semibold">
          {a.applicantName ?? "익명"}
        </span>
        <span
          className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
            STATUS_STYLE[a.application.status] ?? "bg-muted text-muted-foreground"
          }`}
        >
          {a.application.status}
        </span>
        {hoped && (
          <span className="text-[10px] text-muted-foreground">희망: {hoped}</span>
        )}
        <select
          value={a.application.assignedPositionId ?? ""}
          disabled={busy}
          onChange={(e) => onAssign(a.application.id, e.target.value || null)}
          className="ml-auto h-7 rounded border border-border bg-card px-1.5 text-xs disabled:opacity-50"
          title="직책 배치"
        >
          <option value="">미배치</option>
          {positions.map((p) => (
            <option key={p.id} value={p.id}>
              {p.title || "(이름 없음)"}
            </option>
          ))}
        </select>
      </div>
    );
  };

  return (
    <div className="space-y-3">
      {ordered.map(({ node, depth }) => {
        const assigned = byPosition.get(node.id) ?? [];
        // 정원 점유 = 거절 제외 배치 수 (서버 정원 검증과 동일 기준)
        const occupied = assigned.filter(
          (a) => a.application.status !== "거절"
        ).length;
        const accepted = assigned.filter(
          (a) => a.application.status === "수락"
        ).length;
        const filled = occupied >= node.capacity;
        return (
          <div
            key={node.id}
            className="rounded-xl border border-border bg-card p-3"
            style={{ marginLeft: depth * 20 }}
          >
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span
                className="text-sm font-bold"
                style={node.color ? { color: node.color } : undefined}
              >
                {node.title || "(이름 없음)"}
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                  filled
                    ? "bg-green-100 text-green-700"
                    : "bg-muted text-muted-foreground"
                }`}
                title="거절 제외 배치 수 / 정원"
              >
                정원 {occupied}/{node.capacity}
              </span>
              <span className="text-[11px] text-muted-foreground">
                수락 {accepted}
              </span>
            </div>
            {assigned.length > 0 ? (
              <div className="space-y-1.5">
                {assigned.map((a) => (
                  <ApplicantRow key={a.application.id} a={a} />
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">배치된 지원자 없음</p>
            )}
          </div>
        );
      })}

      <div className="rounded-xl border border-dashed border-border bg-muted/20 p-3">
        <div className="mb-2 flex items-center gap-2">
          <span className="text-sm font-bold text-muted-foreground">미배치</span>
          <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-bold text-muted-foreground">
            {unassigned.length}명
          </span>
        </div>
        {unassigned.length > 0 ? (
          <div className="space-y-1.5">
            {unassigned.map((a) => (
              <ApplicantRow key={a.application.id} a={a} />
            ))}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">
            모든 지원자가 배치되었습니다.
          </p>
        )}
      </div>
    </div>
  );
}
