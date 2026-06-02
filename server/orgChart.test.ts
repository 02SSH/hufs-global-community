import { describe, expect, it } from "vitest";
import { isValidOrgChart, buildOrgTree, groupPublicOrgMembers } from "../shared/orgChart";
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

describe("groupPublicOrgMembers (privacy 게이팅)", () => {
  const row = (
    positionId: string | null,
    consent: number,
    contact: string | null,
    name = "홍길동"
  ) => ({ positionId, name, consent, contact });

  it("미동의자(consent=0) 연락처는 제거된다", () => {
    const out = groupPublicOrgMembers([row("p1", 0, "010-1234")]);
    expect(out[0].members[0].contact).toBeNull();
  });

  it("동의자(consent=1) 연락처는 노출된다", () => {
    const out = groupPublicOrgMembers([row("p1", 1, "kakao_id")]);
    expect(out[0].members[0].contact).toBe("kakao_id");
  });

  it("미배치(positionId=null)는 제외된다", () => {
    expect(groupPublicOrgMembers([row(null, 1, "x")])).toHaveLength(0);
  });

  it("같은 직책 여러 명은 한 그룹으로 묶이고 각자 게이팅된다", () => {
    const out = groupPublicOrgMembers([
      row("p1", 1, "a", "김"),
      row("p1", 0, "b", "이"),
    ]);
    expect(out).toHaveLength(1);
    expect(out[0].members).toHaveLength(2);
    expect(out[0].members[0].contact).toBe("a"); // 김(동의)
    expect(out[0].members[1].contact).toBeNull(); // 이(미동의)
  });
});
