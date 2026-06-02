import type { OrgChartPosition } from "../drizzle/schema";

// 클라이언트/서버가 조직도 타입을 이 모듈 한 곳에서 가져올 수 있도록 재노출
export type {
  OrgChartPosition,
  PostOrgChart,
  OrgChartSettings,
} from "../drizzle/schema";

/**
 * 조직도 구조 유효성 검사 — 서버(authoritative)와 클라이언트(즉시 피드백)가 공유한다.
 * - id 유일성
 * - parentId 참조 무결성 (존재하는 직책만 상위로 지정 가능)
 * - 사이클 부재 (자기 자신/순환 참조 차단)
 */
export function isValidOrgChart(
  positions: { id: string; parentId: string | null }[]
): boolean {
  const ids = new Set<string>();
  for (const p of positions) {
    if (ids.has(p.id)) return false; // id 중복
    ids.add(p.id);
  }
  const parentOf = new Map<string, string | null>(
    positions.map((p) => [p.id, p.parentId])
  );
  for (const p of positions) {
    if (p.parentId !== null && !ids.has(p.parentId)) return false; // 고아 parentId
    let cur: string | null = p.parentId;
    let hops = 0;
    while (cur !== null) {
      if (cur === p.id) return false; // 사이클
      if (++hops > positions.length) return false; // 안전장치
      cur = parentOf.get(cur) ?? null;
    }
  }
  return true;
}

export interface OrgTreeNode extends OrgChartPosition {
  children: OrgTreeNode[];
  depth: number;
}

/**
 * 평면 positions 배열을 부모-자식 트리로 변환한다.
 * - parentId 가 null 이거나 존재하지 않으면(고아) 루트로 취급한다.
 * - 입력 배열 순서를 형제 정렬 순서로 보존한다.
 * - 사이클이 섞여도 무한루프 없이 방문 노드를 한 번만 배치한다(방어적).
 */
export function buildOrgTree(positions: OrgChartPosition[]): OrgTreeNode[] {
  const byId = new Map<string, OrgTreeNode>();
  for (const p of positions) {
    byId.set(p.id, { ...p, children: [], depth: 0 });
  }
  const roots: OrgTreeNode[] = [];
  for (const p of positions) {
    const node = byId.get(p.id)!;
    const parent = p.parentId !== null ? byId.get(p.parentId) : undefined;
    if (parent && parent.id !== node.id) {
      parent.children.push(node);
    } else {
      roots.push(node); // 루트 또는 고아
    }
  }
  const assignDepth = (
    nodes: OrgTreeNode[],
    depth: number,
    seen: Set<string>
  ): void => {
    for (const n of nodes) {
      if (seen.has(n.id)) continue;
      seen.add(n.id);
      n.depth = depth;
      assignDepth(n.children, depth + 1, seen);
    }
  };
  assignDepth(roots, 0, new Set());
  return roots;
}

// ─── 공개 조직도 멤버 게이팅 (privacy 단일 출처) ──────────────────────────────
export interface RawPublicMemberRow {
  positionId: string | null;
  name: string | null;
  consent: number; // applications.publicContactConsent (0/1)
  contact: string | null; // applications.publicContact
}
export interface PublicOrgMember {
  name: string;
  contact: string | null;
}
export interface PublicOrgPositionMembers {
  positionId: string;
  members: PublicOrgMember[];
}

/**
 * 공개 조직도 멤버를 직책별로 그룹화하고 **미동의자의 연락처를 제거**한다.
 * privacy 게이팅의 단일 출처 — consent !== 1 이면 contact 를 항상 null 로 내보낸다.
 * 미배치(positionId 없음) 행은 제외한다.
 */
export function groupPublicOrgMembers(
  rows: RawPublicMemberRow[]
): PublicOrgPositionMembers[] {
  const byPosition = new Map<string, PublicOrgMember[]>();
  for (const r of rows) {
    if (!r.positionId) continue; // 미배치 제외
    const list = byPosition.get(r.positionId) ?? [];
    list.push({
      name: r.name ?? "(이름 없음)",
      contact: r.consent === 1 ? r.contact ?? null : null,
    });
    byPosition.set(r.positionId, list);
  }
  return Array.from(byPosition.entries()).map(([positionId, members]) => ({
    positionId,
    members,
  }));
}

/**
 * 트리 구조를 바탕으로 각 직책의 자유배치 좌표(x/y)를 계산한다.
 * auto→free 전환 시 초기 위치로 사용(이후 사용자가 드래그로 조정).
 * 리프는 가로로 나열하고 부모는 자식들의 중앙에 배치, y 는 depth 기준.
 */
export function computeAutoLayout(
  positions: OrgChartPosition[],
  opts?: { hGap?: number; vGap?: number }
): OrgChartPosition[] {
  const H = opts?.hGap ?? 180;
  const V = opts?.vGap ?? 120;
  const roots = buildOrgTree(positions);
  const coord = new Map<string, { x: number; y: number }>();
  let leaf = 0;
  const assign = (node: OrgTreeNode, depth: number): number => {
    let x: number;
    if (node.children.length === 0) {
      x = leaf * H;
      leaf += 1;
    } else {
      const xs = node.children.map((c) => assign(c, depth + 1));
      x = (xs[0] + xs[xs.length - 1]) / 2;
    }
    coord.set(node.id, { x, y: depth * V });
    return x;
  };
  for (const r of roots) {
    assign(r, 0);
    leaf += 1; // 루트 서브트리 사이 간격
  }
  return positions.map((p) => ({
    ...p,
    x: coord.get(p.id)?.x ?? 0,
    y: coord.get(p.id)?.y ?? 0,
  }));
}
