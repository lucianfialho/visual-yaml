import type { YamlValue, TreeNode, TreeState, NodeType } from "./types";
import { generateId, buildSubtree, getNodeType } from "./tree";

function rebuildState(root: TreeNode): TreeState {
  const nodesById = new Map<string, TreeNode>();
  function collect(node: TreeNode) {
    nodesById.set(node.id, node);
    for (const child of node.children) collect(child);
  }
  collect(root);
  return { root, nodesById };
}

function updateNode(
  root: TreeNode,
  targetId: string,
  updater: (node: TreeNode) => TreeNode,
): TreeNode {
  if (root.id === targetId) return updater(root);
  const newChildren = root.children.map((child) =>
    updateNode(child, targetId, updater),
  );
  if (newChildren.every((c, i) => c === root.children[i])) return root;
  return { ...root, children: newChildren };
}

function updatePaths(node: TreeNode, parentPath: string): TreeNode {
  const path =
    parentPath === "/" ? `/${node.key}` : `${parentPath}/${node.key}`;
  return {
    ...node,
    path,
    children: node.children.map((child) => updatePaths(child, path)),
  };
}

export function setValue(
  state: TreeState,
  nodeId: string,
  value: string | number | boolean | null,
): TreeState {
  const newRoot = updateNode(state.root, nodeId, (node) => ({
    ...node,
    value,
    type: getNodeType(value),
  }));
  return rebuildState(newRoot);
}

export function setKey(
  state: TreeState,
  nodeId: string,
  newKey: string,
): TreeState {
  const node = state.nodesById.get(nodeId);
  if (!node || !node.parentId) return state;

  const newRoot = updateNode(state.root, node.parentId, (parent) => {
    const newChildren = parent.children.map((child) => {
      if (child.id !== nodeId) return child;
      const updated = { ...child, key: newKey };
      return updatePaths(updated, parent.path);
    });
    return { ...parent, children: newChildren };
  });
  return rebuildState(newRoot);
}

export function addProperty(
  state: TreeState,
  parentId: string,
  key: string,
  value: YamlValue,
): TreeState {
  const parent = state.nodesById.get(parentId);
  if (!parent) return state;

  const childPath =
    parent.path === "/" ? `/${key}` : `${parent.path}/${key}`;
  const newChild = buildSubtree(value, key, childPath, parentId);

  const newRoot = updateNode(state.root, parentId, (p) => ({
    ...p,
    children: [...p.children, newChild],
  }));
  return rebuildState(newRoot);
}

export function insertProperty(
  state: TreeState,
  parentId: string,
  key: string,
  value: YamlValue,
  index: number,
): TreeState {
  const parent = state.nodesById.get(parentId);
  if (!parent) return state;

  const childPath =
    parent.path === "/" ? `/${key}` : `${parent.path}/${key}`;
  const newChild = buildSubtree(value, key, childPath, parentId);

  const newRoot = updateNode(state.root, parentId, (p) => {
    const children = [...p.children];
    children.splice(index, 0, newChild);
    return { ...p, children };
  });
  return rebuildState(newRoot);
}

export function insertNode(
  state: TreeState,
  parentId: string,
  node: TreeNode,
  index: number,
): TreeState {
  const parent = state.nodesById.get(parentId);
  if (!parent) return state;

  const reparented: TreeNode = {
    ...node,
    parentId,
  };

  const newRoot = updateNode(state.root, parentId, (p) => {
    const children = [...p.children];
    const clampedIndex = Math.min(Math.max(0, index), children.length);
    children.splice(clampedIndex, 0, reparented);
    // Fix array indices
    if (p.type === "array") {
      return {
        ...p,
        children: children.map((child, i) =>
          updatePaths({ ...child, key: String(i) }, p.path),
        ),
      };
    }
    return { ...p, children };
  });
  return rebuildState(newRoot);
}

export function removeNode(state: TreeState, nodeId: string): TreeState {
  const node = state.nodesById.get(nodeId);
  if (!node || !node.parentId) return state;

  const newRoot = updateNode(state.root, node.parentId, (parent) => {
    const newChildren = parent.children.filter((c) => c.id !== nodeId);
    // Fix array indices
    if (parent.type === "array") {
      return {
        ...parent,
        children: newChildren.map((child, i) =>
          updatePaths({ ...child, key: String(i) }, parent.path),
        ),
      };
    }
    return { ...parent, children: newChildren };
  });
  return rebuildState(newRoot);
}

export function moveNode(
  state: TreeState,
  nodeId: string,
  newParentId: string,
  index?: number,
): TreeState {
  const node = state.nodesById.get(nodeId);
  if (!node || !node.parentId) return state;

  // Remove from old parent
  let newState = removeNode(state, nodeId);

  // Insert at new parent
  const targetIdx = index ?? newState.nodesById.get(newParentId)?.children.length ?? 0;
  newState = insertNode(newState, newParentId, { ...node }, targetIdx);

  return newState;
}

export function reorderChildren(
  state: TreeState,
  parentId: string,
  fromIndex: number,
  toIndex: number,
): TreeState {
  const parent = state.nodesById.get(parentId);
  if (!parent) return state;

  const children = [...parent.children];
  const [moved] = children.splice(fromIndex, 1);
  children.splice(toIndex, 0, moved);

  const newRoot = updateNode(state.root, parentId, (p) => {
    if (p.type === "array") {
      return {
        ...p,
        children: children.map((child, i) =>
          updatePaths({ ...child, key: String(i) }, p.path),
        ),
      };
    }
    return { ...p, children };
  });
  return rebuildState(newRoot);
}

export function reorderChildrenMulti(
  state: TreeState,
  parentId: string,
  movedIds: string[],
  targetSiblingId: string,
  position: "before" | "after",
): TreeState {
  const parent = state.nodesById.get(parentId);
  if (!parent) return state;

  const movedSet = new Set(movedIds);
  const remaining = parent.children.filter((c) => !movedSet.has(c.id));
  const movedNodes = movedIds
    .map((id) => parent.children.find((c) => c.id === id))
    .filter((n): n is TreeNode => !!n);

  const targetIdx = remaining.findIndex((c) => c.id === targetSiblingId);
  if (targetIdx === -1) return state;

  const insertAt = position === "after" ? targetIdx + 1 : targetIdx;
  const newChildren = [
    ...remaining.slice(0, insertAt),
    ...movedNodes,
    ...remaining.slice(insertAt),
  ];

  const newRoot = updateNode(state.root, parentId, (p) => {
    if (p.type === "array") {
      return {
        ...p,
        children: newChildren.map((child, i) =>
          updatePaths({ ...child, key: String(i) }, p.path),
        ),
      };
    }
    return { ...p, children: newChildren };
  });
  return rebuildState(newRoot);
}

export function changeType(
  state: TreeState,
  nodeId: string,
  newType: NodeType,
): TreeState {
  const defaults: Record<NodeType, YamlValue> = {
    string: "",
    number: 0,
    boolean: false,
    null: null,
    object: {},
    array: [],
  };

  const newRoot = updateNode(state.root, nodeId, (node) => {
    if (newType === "object" || newType === "array") {
      return {
        ...node,
        type: newType,
        value: undefined,
        children: [],
        scalarStyle: undefined,
      };
    }
    return {
      ...node,
      type: newType,
      value: defaults[newType] as string | number | boolean | null,
      children: [],
      collectionStyle: undefined,
    };
  });
  return rebuildState(newRoot);
}

export function duplicateNode(
  state: TreeState,
  nodeId: string,
): TreeState {
  const node = state.nodesById.get(nodeId);
  if (!node || !node.parentId) return state;

  const parent = state.nodesById.get(node.parentId);
  if (!parent) return state;

  const cloned = cloneWithNewIds(node, node.parentId);
  if (parent.type === "object") {
    cloned.key = `${node.key}_copy`;
  }

  const idx = parent.children.findIndex((c) => c.id === nodeId);
  return insertNode(state, node.parentId, cloned, idx + 1);
}

function cloneWithNewIds(node: TreeNode, parentId: string | null): TreeNode {
  const newId = generateId();
  return {
    ...node,
    id: newId,
    parentId,
    children: node.children.map((child) => cloneWithNewIds(child, newId)),
  };
}

/**
 * Set or update a comment on a node.
 */
export function setComment(
  state: TreeState,
  nodeId: string,
  comment: string | undefined,
): TreeState {
  const newRoot = updateNode(state.root, nodeId, (node) => ({
    ...node,
    comment,
  }));
  return rebuildState(newRoot);
}

/**
 * Set or update an inline comment on a node.
 */
export function setInlineComment(
  state: TreeState,
  nodeId: string,
  commentInline: string | undefined,
): TreeState {
  const newRoot = updateNode(state.root, nodeId, (node) => ({
    ...node,
    commentInline,
  }));
  return rebuildState(newRoot);
}
