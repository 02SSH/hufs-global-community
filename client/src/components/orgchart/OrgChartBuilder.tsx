import { nanoid } from "nanoid";
import { Plus, Trash2 } from "lucide-react";
import {
  buildOrgTree,
  type OrgChartPosition,
  type OrgTreeNode,
} from "@shared/orgChart";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface OrgChartBuilderProps {
  value: OrgChartPosition[];
  onChange: (next: OrgChartPosition[]) => void;
}

/** 특정 직책의 모든 자손 id (상위 직책 선택지에서 제외해 사이클을 막는다) */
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
 * 작성자용 조직도(직책 계층) 빌더.
 * 평면 리스트를 트리 순서로 들여쓰기 렌더하고, 상위 직책은 자손을 제외한
 * 후보만 선택 가능(사이클 방지). 삭제 시 자식은 부모로 승격해 고아를 막는다.
 */
export function OrgChartBuilder({ value, onChange }: OrgChartBuilderProps) {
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

  // 트리 DFS 순서 + depth 로 렌더 (편집은 평면 배열 대상)
  const ordered: { p: OrgTreeNode; depth: number }[] = [];
  const walk = (nodes: OrgTreeNode[]) => {
    for (const n of nodes) {
      ordered.push({ p: n, depth: n.depth });
      walk(n.children);
    }
  };
  walk(buildOrgTree(value));

  return (
    <div className="space-y-3">
      {value.length === 0 ? (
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
      ) : (
        <div className="space-y-2">
          {ordered.map(({ p, depth }) => {
            const blocked = descendantIds(value, p.id);
            return (
              <div
                key={p.id}
                className="flex items-center gap-2 rounded-xl border border-border bg-card p-2.5"
                style={{ marginLeft: depth * 20 }}
              >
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
                      update(p.id, {
                        capacity: Math.max(1, parseInt(e.target.value) || 1),
                      })
                    }
                    min={1}
                    max={999}
                    className="h-9 w-16 text-sm"
                  />
                </div>
                <select
                  value={p.parentId ?? ""}
                  onChange={(e) =>
                    update(p.id, { parentId: e.target.value || null })
                  }
                  className="h-9 w-28 shrink-0 rounded-lg border border-border bg-card px-2 text-xs"
                  title="상위 직책"
                >
                  <option value="">최상위</option>
                  {value
                    .filter((o) => o.id !== p.id && !blocked.has(o.id))
                    .map((o) => (
                      <option key={o.id} value={o.id}>
                        ↳ {o.title || "(이름 없음)"}
                      </option>
                    ))}
                </select>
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
          })}
        </div>
      )}
      {value.length > 0 && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => add(null)}
          className="h-9 gap-1.5 rounded-xl"
        >
          <Plus className="h-3.5 w-3.5" /> 최상위 직책 추가
        </Button>
      )}
    </div>
  );
}
