import { useEffect, useRef, useState, type ReactNode } from "react";
import type { OrgChartPosition } from "@shared/orgChart";

interface OrgChartCanvasProps {
  positions: OrgChartPosition[];
  /** true 면 박스를 포인터로 드래그해 좌표를 바꿀 수 있다(편집). */
  editable?: boolean;
  onPositionsChange?: (next: OrgChartPosition[]) => void;
  renderMeta?: (p: OrgChartPosition) => ReactNode;
  onNodeClick?: (p: OrgChartPosition) => void;
}

const BOX_W = 150; // 박스 고정 폭 (연결선 앵커·크기 계산)
const BOX_H = 60; // 박스 대략 높이 (연결선 앵커)
const PAD = 28;

/**
 * 자유 배치(free) 조직도 캔버스.
 * 박스를 x/y 절대좌표로 두고, 부모-자식을 SVG 점선 곡선으로 잇는다.
 * 편집·읽기 모두 **컨테이너 폭에 맞춰 자동 축소(fit)** 해 가로 스크롤 없이 전부 보인다.
 * 편집 드래그는 이동량을 scale 로 보정하고, 드래그 동안 scale 을 고정해 출렁임을 막는다.
 */
export function OrgChartCanvas({
  positions,
  editable = false,
  onPositionsChange,
  renderMeta,
  onNodeClick,
}: OrgChartCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerW, setContainerW] = useState(0);
  const [dragging, setDragging] = useState(false);
  const frozenScale = useRef(1);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setContainerW(el.clientWidth));
    ro.observe(el);
    setContainerW(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  if (!positions || positions.length === 0) return null;
  const byId = new Map(positions.map((p) => [p.id, p]));
  const W = Math.max(...positions.map((p) => p.x ?? 0)) + BOX_W + PAD;
  const H = Math.max(...positions.map((p) => p.y ?? 0)) + BOX_H + PAD;

  // 폭에 맞춰 축소. 드래그 중에는 직전 scale 을 고정(refit 으로 인한 출렁임 방지).
  const liveScale = containerW > 0 && W > containerW ? containerW / W : 1;
  if (!dragging) frozenScale.current = liveScale;
  const scale = dragging ? frozenScale.current : liveScale;

  const move = (id: string, x: number, y: number) => {
    if (!onPositionsChange) return;
    onPositionsChange(positions.map((p) => (p.id === id ? { ...p, x, y } : p)));
  };

  return (
    <div
      ref={containerRef}
      className="relative overflow-hidden rounded-xl border border-border bg-muted/10"
      style={{ height: H * scale }}
    >
      <div
        className="relative"
        style={{
          width: W,
          height: H,
          transform: scale !== 1 ? `scale(${scale})` : undefined,
          transformOrigin: "top left",
        }}
      >
        <svg
          className="pointer-events-none absolute inset-0 text-muted-foreground"
          width={W}
          height={H}
        >
          {positions.map((p) => {
            if (!p.parentId) return null;
            const parent = byId.get(p.parentId);
            if (!parent) return null;
            const x1 = (parent.x ?? 0) + BOX_W / 2;
            const y1 = (parent.y ?? 0) + BOX_H;
            const x2 = (p.x ?? 0) + BOX_W / 2;
            const y2 = p.y ?? 0;
            const my = (y1 + y2) / 2;
            return (
              <path
                key={p.id}
                d={`M ${x1} ${y1} C ${x1} ${my}, ${x2} ${my}, ${x2} ${y2}`}
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                strokeDasharray="5 4"
              />
            );
          })}
        </svg>
        {positions.map((p) => (
          <CanvasBox
            key={p.id}
            p={p}
            editable={editable}
            scale={scale}
            onMove={move}
            onDragStart={() => setDragging(true)}
            onDragEnd={() => setDragging(false)}
            renderMeta={renderMeta}
            onNodeClick={onNodeClick}
          />
        ))}
      </div>
    </div>
  );
}

function CanvasBox({
  p,
  editable,
  scale,
  onMove,
  onDragStart,
  onDragEnd,
  renderMeta,
  onNodeClick,
}: {
  p: OrgChartPosition;
  editable: boolean;
  scale: number;
  onMove: (id: string, x: number, y: number) => void;
  onDragStart: () => void;
  onDragEnd: () => void;
  renderMeta?: (p: OrgChartPosition) => ReactNode;
  onNodeClick?: (p: OrgChartPosition) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef<{ sx: number; sy: number; ox: number; oy: number } | null>(
    null
  );
  const [moved, setMoved] = useState(false);

  const onPointerDown = (e: React.PointerEvent) => {
    if (!editable) return;
    e.preventDefault();
    ref.current?.setPointerCapture(e.pointerId);
    drag.current = { sx: e.clientX, sy: e.clientY, ox: p.x ?? 0, oy: p.y ?? 0 };
    setMoved(false);
    onDragStart();
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag.current) return;
    const sdx = e.clientX - drag.current.sx; // 화면 이동량
    const sdy = e.clientY - drag.current.sy;
    if (Math.abs(sdx) + Math.abs(sdy) > 3) setMoved(true);
    onMove(
      p.id,
      Math.max(0, drag.current.ox + sdx / scale), // 콘텐츠 좌표 = 화면이동 / scale
      Math.max(0, drag.current.oy + sdy / scale)
    );
  };
  const onPointerUp = (e: React.PointerEvent) => {
    if (drag.current) {
      drag.current = null;
      ref.current?.releasePointerCapture(e.pointerId);
      onDragEnd();
    }
  };

  return (
    <div
      ref={ref}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onClick={() => {
        if (!moved) onNodeClick?.(p);
      }}
      className={`absolute flex flex-col items-center gap-0.5 rounded-2xl border border-border bg-card px-3 py-2 text-center shadow-sm ${
        editable ? "cursor-grab touch-none select-none" : "cursor-pointer"
      }`}
      style={{
        left: p.x ?? 0,
        top: p.y ?? 0,
        width: BOX_W,
        ...(p.color
          ? { borderColor: p.color, borderWidth: 2, backgroundColor: `${p.color}22` }
          : {}),
      }}
    >
      <span className="text-sm font-bold leading-tight">
        {p.title || "(이름 없음)"}
      </span>
      {renderMeta && (
        <div className="text-[11px] leading-tight">{renderMeta(p)}</div>
      )}
    </div>
  );
}
