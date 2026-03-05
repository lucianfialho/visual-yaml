import { describe, it, expect, beforeEach } from "vitest";
import { History } from "../history";
import { fromValue, resetIdCounter } from "../tree";
import type { YamlValue } from "../types";

beforeEach(() => {
  resetIdCounter();
});

function makeState(value: YamlValue) {
  return fromValue(value);
}

describe("History", () => {
  it("starts with no undo/redo", () => {
    const h = new History();
    expect(h.canUndo).toBe(false);
    expect(h.canRedo).toBe(false);
    expect(h.current).toBe(null);
  });

  it("tracks current after push", () => {
    const h = new History();
    const s = makeState({ a: 1 });
    h.push(s);
    expect(h.current).toBe(s);
    expect(h.canUndo).toBe(false);
  });

  it("allows undo after two pushes", () => {
    const h = new History();
    const s1 = makeState({ a: 1 });
    const s2 = makeState({ a: 2 });
    h.push(s1);
    h.push(s2);
    expect(h.canUndo).toBe(true);

    const result = h.undo();
    expect(result).toBe(s1);
    expect(h.canRedo).toBe(true);
  });

  it("allows redo after undo", () => {
    const h = new History();
    const s1 = makeState("a");
    const s2 = makeState("b");
    h.push(s1);
    h.push(s2);
    h.undo();

    const result = h.redo();
    expect(result).toBe(s2);
  });

  it("discards redo stack on new push after undo", () => {
    const h = new History();
    const s1 = makeState(1);
    const s2 = makeState(2);
    const s3 = makeState(3);
    h.push(s1);
    h.push(s2);
    h.undo();
    h.push(s3);

    expect(h.current).toBe(s3);
    expect(h.canRedo).toBe(false);
  });
});
