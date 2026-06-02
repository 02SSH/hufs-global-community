import type { ReactNode } from "react";
import {
  buildOrgTree,
  type OrgChartPosition,
  type OrgTreeNode,
} from "@shared/orgChart";
import { OrgChartCanvas } from "./OrgChartCanvas";

interface OrgChartDiagramProps {
  positions: OrgChartPosition[];
  /** 노드 박스 안에 표시할 부가 정보 (충원 수·배치된 멤버 이름 등) */
  renderMeta?: (p: OrgChartPosition) => ReactNode;
  onNodeClick?: (p: OrgChartPosition) => void;
  /** 박스 간격(px). 연결선 길이·형제 간격에 반영. 기본 20 */
  spacing?: number;
  /** "free" 면 자유 배치(좌표) 캔버스로 렌더 (읽기전용) */
  layout?: "auto" | "free";
}

// 연결선: Tailwind 점선 보더(렌더 확실). ::before/::after 미사용.
const LINE = "border-dashed border-muted-foreground/60";

/**
 * 조직도를 위→아래(top-down) 중앙정렬 다이어그램으로 렌더한다.
 * 부모 박스 아래로 점선이 내려가고, 자식들은 가로로 펼쳐져 점선으로 연결된다.
 * 박스는 둥근 사각형, 클릭 가능. 다중 루트는 가로로 나란히 배치한다.
 */
export function OrgChartDiagram({
  positions,
  renderMeta,
  onNodeClick,
  spacing = 20,
  layout,
}: OrgChartDiagramProps) {
  if (!positions || positions.length === 0) return null;
  if (layout === "free") {
    return (
      <OrgChartCanvas
        positions={positions}
        renderMeta={renderMeta}
        onNodeClick={onNodeClick}
      />
    );
  }
  const roots = buildOrgTree(positions);
  return (
    <div className="overflow-x-auto pb-2">
      <div
        className="flex min-w-min items-start justify-center px-2"
        style={{ gap: spacing * 1.6 }}
      >
        {roots.map((r) => (
          <TreeNode
            key={r.id}
            node={r}
            renderMeta={renderMeta}
            onNodeClick={onNodeClick}
            spacing={spacing}
          />
        ))}
      </div>
    </div>
  );
}

function TreeNode({
  node,
  renderMeta,
  onNodeClick,
  spacing,
}: {
  node: OrgTreeNode;
  renderMeta?: (p: OrgChartPosition) => ReactNode;
  onNodeClick?: (p: OrgChartPosition) => void;
  spacing: number;
}) {
  const kids = node.children;
  return (
    <div className="flex flex-col items-center">
      {/* 직책 박스 (둥근 사각형) */}
      <button
        type="button"
        onClick={() => onNodeClick?.(node)}
        className="flex min-w-[116px] max-w-[200px] flex-col items-center gap-0.5 rounded-2xl border border-border bg-card px-4 py-2.5 text-center shadow-sm transition-colors hover:border-primary hover:shadow"
        style={
          node.color
            ? {
                borderColor: node.color,
                borderWidth: 2,
                backgroundColor: `${node.color}22`, // 색의 ~13% 틴트 (박스 전체)
              }
            : undefined
        }
      >
        <span className="text-sm font-bold leading-tight">
          {node.title || "(이름 없음)"}
        </span>
        {renderMeta && (
          <div className="text-[11px] leading-tight">{renderMeta(node)}</div>
        )}
      </button>

      {kids.length > 0 && (
        <>
          {/* 부모 박스 아래로 내려가는 점선 */}
          <div className={`w-0 border-l-2 ${LINE}`} style={{ height: spacing }} />
          {/* 자식들 가로 배치 */}
          <div className="flex items-start">
            {kids.map((child, i) => {
              const only = kids.length === 1;
              const first = i === 0;
              const last = i === kids.length - 1;
              return (
                <div
                  key={child.id}
                  className="relative flex flex-col items-center"
                  style={{ paddingLeft: spacing / 2, paddingRight: spacing / 2 }}
                >
                  {/* 형제 연결 가로 점선 (외동이면 생략) */}
                  {!only && (
                    <div
                      className={`absolute top-0 h-0 border-t-2 ${LINE}`}
                      style={{ left: first ? "50%" : 0, right: last ? "50%" : 0 }}
                    />
                  )}
                  {/* 자식으로 내려가는 세로 점선 */}
                  <div
                    className={`w-0 border-l-2 ${LINE}`}
                    style={{ height: spacing }}
                  />
                  <TreeNode
                    node={child}
                    renderMeta={renderMeta}
                    onNodeClick={onNodeClick}
                    spacing={spacing}
                  />
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
