import type { ReactNode } from "react";
import {
  buildOrgTree,
  type OrgChartPosition,
  type OrgTreeNode,
} from "@shared/orgChart";

interface OrgChartTreeProps {
  positions: OrgChartPosition[];
  /** 각 직책 카드에 끼워넣을 부가 콘텐츠 (충원 현황·지원자 등) */
  renderExtra?: (position: OrgChartPosition) => ReactNode;
  /** 정원 표시 여부 (기본 true) */
  showCapacity?: boolean;
}

/** 조직도(직책 계층)를 읽기전용 트리로 렌더한다. 무의존(순수 Tailwind). */
export function OrgChartTree({
  positions,
  renderExtra,
  showCapacity = true,
}: OrgChartTreeProps) {
  if (!positions || positions.length === 0) return null;
  const roots = buildOrgTree(positions);
  return (
    <div className="space-y-1.5">
      {roots.map((node) => (
        <OrgNode
          key={node.id}
          node={node}
          renderExtra={renderExtra}
          showCapacity={showCapacity}
        />
      ))}
    </div>
  );
}

function OrgNode({
  node,
  renderExtra,
  showCapacity,
}: {
  node: OrgTreeNode;
  renderExtra?: (p: OrgChartPosition) => ReactNode;
  showCapacity: boolean;
}) {
  return (
    <div>
      <div
        className="flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2"
        style={
          node.color
            ? { borderLeftColor: node.color, borderLeftWidth: 4 }
            : undefined
        }
      >
        <span className="text-sm font-bold">{node.title || "(이름 없음)"}</span>
        {showCapacity && (
          <span className="text-[11px] font-semibold text-muted-foreground">
            정원 {node.capacity}
          </span>
        )}
        {node.description && (
          <span className="hidden truncate text-[11px] text-muted-foreground sm:inline">
            · {node.description}
          </span>
        )}
        {renderExtra && <div className="ml-auto">{renderExtra(node)}</div>}
      </div>
      {node.children.length > 0 && (
        <div className="ml-4 mt-1.5 space-y-1.5 border-l-2 border-dashed border-muted-foreground/50 pl-3">
          {node.children.map((child) => (
            <OrgNode
              key={child.id}
              node={child}
              renderExtra={renderExtra}
              showCapacity={showCapacity}
            />
          ))}
        </div>
      )}
    </div>
  );
}
