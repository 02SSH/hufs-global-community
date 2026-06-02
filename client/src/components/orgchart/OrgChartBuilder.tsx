import { useState } from "react";
import { nanoid } from "nanoid";
import { Plus, Trash2, GripVertical, ChevronUp, ChevronDown } from "lucide-react";
import {
  buildOrgTree,
  type OrgChartPosition,
  type OrgTreeNode,
} from "@shared/orgChart";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  useDraggable,
  useDroppable,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";

interface OrgChartBuilderProps {
  value: OrgChartPosition[];
  onChange: (next: OrgChartPosition[]) => void;
}

const ROOT_ID = "__org_root__";

/** 특정 직책의 모든 자손 id (드롭 시 사이클을 막는다) */
function descendantIds(
  positions: OrgChartPosition[],
  rootId: string
): Set<string> {
  const childrenOf = new Map<string, string[]>();
  for (const p of positions) {
    if (p.parentId) {
      const arr = childrenOf.get(p.parentId) ?? [];
      arr.push(p.id);
      childrenOf.set(p.parentId, arr);
    }
  }
  const result = new Set<string>();
  const stack = [...(childrenOf.get(rootId) ?? [])];
  while (stack.length) {
    const id = stack.pop()!;
    if (result.has(id)) continue;
    result.add(id);
    stack.push(...(childrenOf.get(id) ?? []));
  }
  return result;
}

/**
 * 작성자용 조직도 빌더.
 * 트리 순서로 들여쓰기 렌더. 행을 **드래그해 다른 직책 위에 놓으면 그 하위**로,
 * "최상위" 영역에 놓으면 루트로 이동(사이클 방지). ↑/↓ 로 형제 순서 변경.
 */
export function OrgChartBuilder({ value, onChange }: OrgChartBuilderProps) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } })
  );

  const add = (parentId: string | null) =>
    onChange([...value, { id: nanoid(), title: "", parentId, capacity: 1 }]);

  const update = (id: string, patch: Partial<OrgChartPosition>) =>
    onChange(value.map((p) => (p.id === id ? { ...p, ...patch } : p)));

  const remove = (id: string) => {
    const target = value.find((p) => p.id === id);
    onChange(
      value
        .filter((p) => p.id !== id)
        .map((p) =>
          p.parentId === id ? { ...p, parentId: target?.parentId ?? null } : p
        )
    );
  };

  // 같은 부모의 형제끼리 순서 교환 (dir: -1 위로 / +1 아래로)
  const move = (id: string, dir: -1 | 1) => {
    const node = value.find((p) => p.id === id);
    if (!node) return;
    const sibs = value.filter((p) => p.parentId === node.parentId);
    const si = sibs.findIndex((s) => s.id === id);
    const swap = sibs[si + dir];
    if (!swap) return;
    const arr = [...value];
    const i = arr.findIndex((p) => p.id === id);
    const j = arr.findIndex((p) => p.id === swap.id);
    [arr[i], arr[j]] = [arr[j], arr[i]];
    onChange(arr);
  };

  const reparent = (dragId: string, targetId: string | null) => {
    if (dragId === targetId) return;
    if (targetId && descendantIds(value, dragId).has(targetId)) return; // 사이클 방지
    onChange(
      value.map((p) => (p.id === dragId ? { ...p, parentId: targetId } : p))
    );
  };

  const onDragStart = (e: DragStartEvent) => setActiveId(e.active.id as string);
  const onDragEnd = (e: DragEndEvent) => {
    setActiveId(null);
    const dragId = e.active.id as string;
    const overId = e.over?.id as string | undefined;
    if (!overId || overId === dragId) return;
    reparent(dragId, overId === ROOT_ID ? null : overId);
  };

  // 트리 DFS 순서 + depth
  const ordered: { p: OrgTreeNode; depth: number }[] = [];
  const walk = (nodes: OrgTreeNode[]) => {
    for (const n of nodes) {
      ordered.push({ p: n, depth: n.depth });
      walk(n.children);
    }
  };
  walk(buildOrgTree(value));

  const activeNode = activeId ? value.find((p) => p.id === activeId) : null;

  if (value.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed bg-muted/30 p-6 text-center text-sm text-muted-foreground">
        <p>아직 직책이 없습니다.</p>
        <Button
          type="button"
          variant="link"
          size="sm"
          onClick={() => add(null)}
          className="mt-1 h-auto p-0"
        >
          첫 직책 추가하기
        </Button>
      </div>
    );
  }

  return (
    <DndContext sensors={sensors} onDragStart={onDragStart} onDragEnd={onDragEnd}>
      <div className="space-y-3">
        <div className="space-y-2">
          <RootDropZone />
          {ordered.map(({ p, depth }) => {
            const sibs = value.filter((s) => s.parentId === p.parentId);
            return (
              <BuilderRow
                key={p.id}
                p={p}
                depth={depth}
                isFirst={sibs[0]?.id === p.id}
                isLast={sibs[sibs.length - 1]?.id === p.id}
                update={update}
                remove={remove}
                add={add}
                move={move}
              />
            );
          })}
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => add(null)}
          className="h-9 gap-1.5 rounded-xl"
        >
          <Plus className="h-3.5 w-3.5" /> 최상위 직책 추가
        </Button>
      </div>
      <DragOverlay>
        {activeNode ? (
          <div className="rounded-xl border-2 border-primary bg-card px-3 py-2 text-sm font-bold shadow-lg">
            {activeNode.title || "(이름 없음)"}
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}

function RootDropZone() {
  const { setNodeRef, isOver } = useDroppable({ id: ROOT_ID });
  return (
    <div
      ref={setNodeRef}
      className={`rounded-lg border border-dashed px-3 py-1.5 text-center text-[11px] transition-colors ${
        isOver
          ? "border-primary bg-primary/10 font-bold text-primary"
          : "border-border text-muted-foreground"
      }`}
    >
      ⤴ 여기로 끌어다 놓으면 최상위 직책이 됩니다
    </div>
  );
}

function BuilderRow({
  p,
  depth,
  isFirst,
  isLast,
  update,
  remove,
  add,
  move,
}: {
  p: OrgChartPosition;
  depth: number;
  isFirst: boolean;
  isLast: boolean;
  update: (id: string, patch: Partial<OrgChartPosition>) => void;
  remove: (id: string) => void;
  add: (parentId: string | null) => void;
  move: (id: string, dir: -1 | 1) => void;
}) {
  const { attributes, listeners, setNodeRef: dragRef, isDragging } =
    useDraggable({ id: p.id });
  const { setNodeRef: dropRef, isOver } = useDroppable({ id: p.id });
  return (
    <div
      ref={dropRef}
      className={`flex items-center gap-2 rounded-xl border bg-card p-2.5 transition-colors ${
        isOver ? "border-primary ring-2 ring-primary/30" : "border-border"
      } ${isDragging ? "opacity-40" : ""}`}
      style={{ marginLeft: depth * 20 }}
    >
      <button
        ref={dragRef}
        {...listeners}
        {...attributes}
        type="button"
        className="shrink-0 cursor-grab touch-none text-muted-foreground hover:text-foreground"
        title="드래그해서 상위 직책 변경"
      >
        <GripVertical className="h-4 w-4" />
      </button>
      <div className="flex shrink-0 flex-col -space-y-1">
        <button
          type="button"
          onClick={() => move(p.id, -1)}
          disabled={isFirst}
          className="text-muted-foreground hover:text-foreground disabled:opacity-25"
          title="위로"
        >
          <ChevronUp className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => move(p.id, 1)}
          disabled={isLast}
          className="text-muted-foreground hover:text-foreground disabled:opacity-25"
          title="아래로"
        >
          <ChevronDown className="h-3.5 w-3.5" />
        </button>
      </div>
      <Input
        value={p.title}
        onChange={(e) => update(p.id, { title: e.target.value })}
        placeholder="직책명 (예: 회장)"
        maxLength={50}
        className="h-9 flex-1 text-sm font-semibold"
      />
      <div className="flex shrink-0 items-center gap-1">
        <span className="text-[11px] text-muted-foreground">정원</span>
        <Input
          type="number"
          value={p.capacity}
          onChange={(e) =>
            update(p.id, { capacity: Math.max(1, parseInt(e.target.value) || 1) })
          }
          min={1}
          max={999}
          className="h-9 w-16 text-sm"
        />
      </div>
      <input
        type="color"
        value={p.color ?? "#e5e7eb"}
        onChange={(e) => update(p.id, { color: e.target.value })}
        className="h-9 w-9 shrink-0 cursor-pointer rounded-lg border border-border bg-card p-0.5"
        title="직책 색상"
      />
      {p.color && (
        <button
          type="button"
          onClick={() => update(p.id, { color: undefined })}
          className="shrink-0 text-[10px] text-muted-foreground hover:text-foreground"
          title="색상 제거"
        >
          초기화
        </button>
      )}
      <button
        type="button"
        onClick={() => add(p.id)}
        className="shrink-0 p-1.5 text-muted-foreground hover:text-primary"
        title="하위 직책 추가"
      >
        <Plus className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={() => remove(p.id)}
        className="shrink-0 p-1.5 text-muted-foreground hover:text-destructive"
        title="삭제"
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </div>
  );
}
