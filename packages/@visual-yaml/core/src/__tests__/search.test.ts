import { describe, it, expect, beforeEach } from "vitest";
import { fromYaml, resetIdCounter } from "../tree";
import { searchNodes, getAncestorIds } from "../search";

beforeEach(() => {
  resetIdCounter();
});

describe("searchNodes", () => {
  it("returns empty for blank query", () => {
    const state = fromYaml(`name: Alice`);
    expect(searchNodes(state, "")).toEqual([]);
    expect(searchNodes(state, "   ")).toEqual([]);
  });

  it("matches keys", () => {
    const state = fromYaml(`username: alice\nemail: a@b.com`);
    const matches = searchNodes(state, "user");
    expect(matches).toHaveLength(1);
    expect(matches[0].field).toBe("key");
  });

  it("matches values", () => {
    const state = fromYaml(`name: Alice`);
    const matches = searchNodes(state, "alice");
    expect(matches).toHaveLength(1);
    expect(matches[0].field).toBe("value");
  });

  it("is case-insensitive", () => {
    const state = fromYaml(`Name: ALICE`);
    expect(searchNodes(state, "name")).toHaveLength(1);
    expect(searchNodes(state, "alice")).toHaveLength(1);
  });

  it("matches comments", () => {
    const state = fromYaml(`name: test # important field`);
    const matches = searchNodes(state, "important");
    expect(matches.length).toBeGreaterThan(0);
    expect(matches.some((m) => m.field === "comment")).toBe(true);
  });

  it("matches across nested structures", () => {
    const state = fromYaml(`a:\n  b:\n    target: found`);
    const matches = searchNodes(state, "target");
    expect(matches.length).toBeGreaterThan(0);
  });
});

describe("getAncestorIds", () => {
  it("returns empty for root-level nodes", () => {
    const state = fromYaml(`a: 1`);
    const ancestors = getAncestorIds(state, [state.root.id]);
    expect(ancestors.size).toBe(0);
  });

  it("returns parent IDs for nested nodes", () => {
    const state = fromYaml(`a:\n  b:\n    c: 1`);
    const c = state.root.children[0].children[0].children[0];
    const ancestors = getAncestorIds(state, [c.id]);
    expect(ancestors.has(state.root.id)).toBe(true);
    expect(ancestors.has(state.root.children[0].id)).toBe(true);
    expect(ancestors.has(c.id)).toBe(false);
  });
});
