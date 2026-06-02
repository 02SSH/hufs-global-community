import { describe, expect, it } from "vitest";
import { isValidOrgChart, buildOrgTree } from "../shared/orgChart";
import type { OrgChartPosition } from "../drizzle/schema";

const pos = (
  id: string,
  parentId: string | null,
  capacity = 1
): OrgChartPosition => ({ id, title: id, parentId, capacity });

describe("isValidOrgChart", () => {
  it("빈 조직도는 유효하다", () => {
    expect(isValidOrgChart([])).toBe(true);
  });

  it("루트 여러 개 + 정상 계층은 유효하다", () => {
    expect(
      isValidOrgChart([
        pos("a", null),
        pos("b", null),
        pos("c", "a"),
        pos("d", "c"),
      ])
    ).toBe(true);
  });

  it("id 중복은 무효다", () => {
    expect(isValidOrgChart([pos("a", null), pos("a", null)])).toBe(false);
  });

  it("존재하지 않는 상위(고아 parentId)는 무효다", () => {
    expect(isValidOrgChart([pos("a", null), pos("b", "zzz")])).toBe(false);
  });

  it("자기 자신을 상위로 두면 무효다", () => {
    expect(isValidOrgChart([pos("a", "a")])).toBe(false);
  });

  it("순환(A→B→A)은 무효다", () => {
    expect(isValidOrgChart([pos("a", "b"), pos("b", "a")])).toBe(false);
  });
});

describe("buildOrgTree", () => {
  it("부모-자식 중첩과 depth 를 구성한다", () => {
    const tree = buildOrgTree([pos("a", null), pos("b", "a"), pos("c", "b")]);
    expect(tree).toHaveLength(1);
    expect(tree[0].id).toBe("a");
    expect(tree[0].depth).toBe(0);
    expect(tree[0].children[0].id).toBe("b");
    expect(tree[0].children[0].depth).toBe(1);
    expect(tree[0].children[0].children[0].id).toBe("c");
    expect(tree[0].children[0].children[0].depth).toBe(2);
  });

  it("루트 여러 개는 입력 순서를 보존한다", () => {
    const tree = buildOrgTree([pos("x", null), pos("y", null)]);
    expect(tree.map((n) => n.id)).toEqual(["x", "y"]);
  });

  it("고아 parentId 노드는 루트로 취급한다", () => {
    const tree = buildOrgTree([pos("a", null), pos("orphan", "missing")]);
    expect(tree.map((n) => n.id).sort()).toEqual(["a", "orphan"]);
  });
});
