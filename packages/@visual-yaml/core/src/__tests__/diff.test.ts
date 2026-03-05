import { describe, it, expect } from "vitest";
import { computeDiff, getDiffPaths } from "../diff";

describe("computeDiff", () => {
  it("returns empty for identical values", () => {
    expect(computeDiff(42, 42)).toEqual([]);
    expect(computeDiff("a", "a")).toEqual([]);
    expect(computeDiff(null, null)).toEqual([]);
  });

  it("detects primitive changes", () => {
    const entries = computeDiff(1, 2);
    expect(entries).toHaveLength(1);
    expect(entries[0].type).toBe("changed");
  });

  it("detects added object properties", () => {
    const entries = computeDiff({ a: 1 }, { a: 1, b: 2 });
    const added = entries.filter((e) => e.type === "added");
    expect(added).toHaveLength(1);
    expect(added[0].path).toBe("/b");
  });

  it("detects removed object properties", () => {
    const entries = computeDiff({ a: 1, b: 2 }, { a: 1 });
    const removed = entries.filter((e) => e.type === "removed");
    expect(removed).toHaveLength(1);
    expect(removed[0].path).toBe("/b");
  });

  it("handles nested diffs", () => {
    const entries = computeDiff({ x: { y: 1 } }, { x: { y: 2 } });
    expect(entries).toHaveLength(1);
    expect(entries[0].path).toBe("/x/y");
  });

  it("handles array diffs", () => {
    const entries = computeDiff([1, 2], [1, 2, 3]);
    const added = entries.filter((e) => e.type === "added");
    expect(added).toHaveLength(1);
  });
});

describe("getDiffPaths", () => {
  it("returns a map of paths to diff types", () => {
    const entries = computeDiff({ a: 1, b: 2 }, { a: 99, c: 3 });
    const map = getDiffPaths(entries);
    expect(map.get("/a")).toBe("changed");
    expect(map.get("/b")).toBe("removed");
    expect(map.get("/c")).toBe("added");
  });
});
