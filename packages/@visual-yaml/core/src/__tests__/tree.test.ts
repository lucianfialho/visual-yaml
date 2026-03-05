import { describe, it, expect, beforeEach } from "vitest";
import { fromYaml, fromValue, toValue, toYaml, findNode, findNodeByPath, resetIdCounter } from "../tree";

beforeEach(() => {
  resetIdCounter();
});

describe("fromYaml / toValue", () => {
  it("parses a simple YAML mapping", () => {
    const yaml = `name: visual-yaml\nversion: 1`;
    const state = fromYaml(yaml);

    expect(state.root.type).toBe("object");
    expect(state.root.children).toHaveLength(2);
    expect(state.root.children[0].key).toBe("name");
    expect(state.root.children[0].value).toBe("visual-yaml");
    expect(state.root.children[1].key).toBe("version");
    expect(state.root.children[1].value).toBe(1);
  });

  it("parses nested objects", () => {
    const yaml = `server:\n  host: localhost\n  port: 8080`;
    const state = fromYaml(yaml);

    const server = state.root.children[0];
    expect(server.type).toBe("object");
    expect(server.children).toHaveLength(2);
    expect(server.children[0].value).toBe("localhost");
    expect(server.children[1].value).toBe(8080);
  });

  it("parses arrays", () => {
    const yaml = `items:\n  - one\n  - two\n  - three`;
    const state = fromYaml(yaml);

    const items = state.root.children[0];
    expect(items.type).toBe("array");
    expect(items.children).toHaveLength(3);
    expect(items.children[0].value).toBe("one");
    expect(items.children[2].value).toBe("three");
  });

  it("preserves comments", () => {
    const yaml = `# Top comment\nname: test # inline comment`;
    const state = fromYaml(yaml);

    const nameNode = state.root.children[0];
    expect(nameNode.commentInline).toBe("inline comment");
  });

  it("preserves scalar styles", () => {
    const yaml = `plain: hello\nsingle: 'quoted'\ndouble: "also quoted"\nliteral: |\n  line 1\n  line 2\nfolded: >\n  this is\n  folded`;
    const state = fromYaml(yaml);

    expect(state.root.children[0].scalarStyle).toBe("plain");
    expect(state.root.children[1].scalarStyle).toBe("single");
    expect(state.root.children[2].scalarStyle).toBe("double");
    expect(state.root.children[3].scalarStyle).toBe("literal");
    expect(state.root.children[4].scalarStyle).toBe("folded");
  });

  it("round-trips values correctly", () => {
    const yaml = `name: test\ncount: 42\nenabled: true\nitems:\n  - a\n  - b`;
    const state = fromYaml(yaml);
    const value = toValue(state.root);

    expect(value).toEqual({
      name: "test",
      count: 42,
      enabled: true,
      items: ["a", "b"],
    });
  });

  it("handles null values", () => {
    const yaml = `empty: null\nalso_empty:`;
    const state = fromYaml(yaml);

    expect(state.root.children[0].type).toBe("null");
    expect(state.root.children[0].value).toBe(null);
    expect(state.root.children[1].type).toBe("null");
  });

  it("handles booleans", () => {
    const yaml = `yes_val: true\nno_val: false`;
    const state = fromYaml(yaml);

    expect(state.root.children[0].type).toBe("boolean");
    expect(state.root.children[0].value).toBe(true);
    expect(state.root.children[1].value).toBe(false);
  });
});

describe("fromValue", () => {
  it("creates tree from plain JS value", () => {
    const state = fromValue({ name: "test", items: [1, 2] });

    expect(state.root.type).toBe("object");
    expect(state.root.children).toHaveLength(2);
    expect(state.root.children[1].type).toBe("array");
    expect(state.root.children[1].children).toHaveLength(2);
  });
});

describe("toYaml", () => {
  it("produces valid YAML output", () => {
    const state = fromValue({ name: "test", count: 42 });
    const output = toYaml(state);

    expect(output).toContain("name: test");
    expect(output).toContain("count: 42");
  });
});

describe("findNode / findNodeByPath", () => {
  it("finds nodes by ID", () => {
    const state = fromYaml(`a: 1\nb: 2`);
    const node = state.root.children[0];
    expect(findNode(state, node.id)).toBe(node);
  });

  it("finds nodes by path", () => {
    const state = fromYaml(`server:\n  host: localhost`);
    const node = findNodeByPath(state, "server/host");
    expect(node).toBeDefined();
    expect(node!.value).toBe("localhost");
  });

  it("returns undefined for unknown path", () => {
    const state = fromYaml(`a: 1`);
    expect(findNodeByPath(state, "nonexistent")).toBeUndefined();
  });
});
