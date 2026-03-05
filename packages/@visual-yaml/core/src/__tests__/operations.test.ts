import { describe, it, expect, beforeEach } from "vitest";
import { fromYaml, fromValue, toValue, resetIdCounter } from "../tree";
import {
  setValue,
  setKey,
  addProperty,
  removeNode,
  changeType,
  duplicateNode,
  reorderChildren,
  setComment,
  setInlineComment,
} from "../operations";

beforeEach(() => {
  resetIdCounter();
});

describe("setValue", () => {
  it("updates a scalar value", () => {
    const state = fromYaml(`name: old`);
    const nameNode = state.root.children[0];
    const updated = setValue(state, nameNode.id, "new");
    expect(updated.nodesById.get(nameNode.id)!.value).toBe("new");
  });
});

describe("setKey", () => {
  it("renames a key", () => {
    const state = fromYaml(`oldKey: value`);
    const node = state.root.children[0];
    const updated = setKey(state, node.id, "newKey");
    expect(updated.nodesById.get(node.id)!.key).toBe("newKey");
  });
});

describe("addProperty", () => {
  it("adds a child to an object", () => {
    const state = fromYaml(`a: 1`);
    const updated = addProperty(state, state.root.id, "b", 2);
    expect(updated.root.children).toHaveLength(2);
    expect(updated.root.children[1].key).toBe("b");
    expect(updated.root.children[1].value).toBe(2);
  });

  it("adds a child to an array", () => {
    const state = fromValue({ items: [1, 2] });
    const items = state.root.children[0];
    const updated = addProperty(state, items.id, "2", 3);
    const value = toValue(updated.root);
    expect((value as Record<string, unknown>).items).toEqual([1, 2, 3]);
  });
});

describe("removeNode", () => {
  it("removes a node", () => {
    const state = fromYaml(`a: 1\nb: 2\nc: 3`);
    const bNode = state.root.children[1];
    const updated = removeNode(state, bNode.id);
    expect(updated.root.children).toHaveLength(2);
    expect(updated.root.children.map((c) => c.key)).toEqual(["a", "c"]);
  });

  it("fixes array indices after removal", () => {
    const state = fromValue([10, 20, 30]);
    const middle = state.root.children[1];
    const updated = removeNode(state, middle.id);
    expect(updated.root.children.map((c) => c.key)).toEqual(["0", "1"]);
  });
});

describe("changeType", () => {
  it("changes a string to a number", () => {
    const state = fromYaml(`val: hello`);
    const node = state.root.children[0];
    const updated = changeType(state, node.id, "number");
    expect(updated.nodesById.get(node.id)!.type).toBe("number");
    expect(updated.nodesById.get(node.id)!.value).toBe(0);
  });

  it("changes a scalar to an object", () => {
    const state = fromYaml(`val: hello`);
    const node = state.root.children[0];
    const updated = changeType(state, node.id, "object");
    expect(updated.nodesById.get(node.id)!.type).toBe("object");
    expect(updated.nodesById.get(node.id)!.children).toHaveLength(0);
  });
});

describe("duplicateNode", () => {
  it("duplicates a node in an object", () => {
    const state = fromYaml(`a: 1\nb: 2`);
    const aNode = state.root.children[0];
    const updated = duplicateNode(state, aNode.id);
    expect(updated.root.children).toHaveLength(3);
    expect(updated.root.children[1].key).toBe("a_copy");
    expect(updated.root.children[1].value).toBe(1);
  });
});

describe("reorderChildren", () => {
  it("moves a child from one position to another", () => {
    const state = fromYaml(`a: 1\nb: 2\nc: 3`);
    const updated = reorderChildren(state, state.root.id, 2, 0);
    expect(updated.root.children.map((c) => c.key)).toEqual(["c", "a", "b"]);
  });
});

describe("setComment / setInlineComment", () => {
  it("sets a comment on a node", () => {
    const state = fromYaml(`name: test`);
    const node = state.root.children[0];
    const updated = setComment(state, node.id, "This is the name");
    expect(updated.nodesById.get(node.id)!.comment).toBe("This is the name");
  });

  it("sets an inline comment on a node", () => {
    const state = fromYaml(`name: test`);
    const node = state.root.children[0];
    const updated = setInlineComment(state, node.id, "required");
    expect(updated.nodesById.get(node.id)!.commentInline).toBe("required");
  });
});
