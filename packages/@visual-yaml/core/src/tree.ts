import {
  parseDocument,
  isMap,
  isSeq,
  isScalar,
  isAlias,
  isPair,
  type Document,
  type YAMLMap,
  type YAMLSeq,
  type Scalar,
  type Alias,
  type Pair,
  type Node as YAMLNode,
} from "yaml";
import type {
  YamlValue,
  TreeNode,
  TreeState,
  NodeType,
  ScalarStyle,
  CollectionStyle,
} from "./types";

let idCounter = 0;

export function resetIdCounter(): void {
  idCounter = 0;
}

export function generateId(): string {
  return `node_${++idCounter}`;
}

export function getNodeType(value: unknown): NodeType {
  if (value === null || value === undefined) return "null";
  if (typeof value === "string") return "string";
  if (typeof value === "number") return "number";
  if (typeof value === "boolean") return "boolean";
  if (Array.isArray(value)) return "array";
  return "object";
}

function getScalarStyle(node: Scalar): ScalarStyle | undefined {
  switch (node.type) {
    case "PLAIN":
      return "plain";
    case "QUOTE_SINGLE":
      return "single";
    case "QUOTE_DOUBLE":
      return "double";
    case "BLOCK_LITERAL":
      return "literal";
    case "BLOCK_FOLDED":
      return "folded";
    default:
      return undefined;
  }
}

function getCollectionStyle(
  node: YAMLMap | YAMLSeq,
): CollectionStyle | undefined {
  if (node.flow) return "flow";
  return "block";
}

function getComment(
  node: YAMLNode | Pair | null | undefined,
): string | undefined {
  if (!node) return undefined;
  const cb = (node as YAMLNode).commentBefore;
  return cb ? cb.trim() : undefined;
}

function getInlineComment(
  node: YAMLNode | Pair | null | undefined,
): string | undefined {
  if (!node) return undefined;
  const c = (node as YAMLNode).comment;
  return c ? c.trim() : undefined;
}

function buildNodeFromYAMLNode(
  yamlNode: YAMLNode | Pair | null,
  key: string,
  path: string,
  parentId: string | null,
): TreeNode {
  const id = generateId();

  // Handle alias nodes
  if (isAlias(yamlNode)) {
    const alias = yamlNode as Alias;
    return {
      id,
      key,
      path,
      type: "null",
      value: undefined,
      children: [],
      parentId,
      alias: alias.source,
      comment: getComment(yamlNode),
      commentInline: getInlineComment(yamlNode),
    };
  }

  // Handle scalar nodes
  if (isScalar(yamlNode)) {
    const scalar = yamlNode as Scalar;
    const value = scalar.value;
    const type = getNodeType(value);
    return {
      id,
      key,
      path,
      type,
      value: value as string | number | boolean | null,
      children: [],
      parentId,
      scalarStyle: getScalarStyle(scalar),
      anchor: scalar.anchor ?? undefined,
      comment: getComment(yamlNode),
      commentInline: getInlineComment(yamlNode),
    };
  }

  // Handle map nodes
  if (isMap(yamlNode)) {
    const map = yamlNode as YAMLMap;
    const node: TreeNode = {
      id,
      key,
      path,
      type: "object",
      value: undefined,
      children: [],
      parentId,
      collectionStyle: getCollectionStyle(map),
      anchor: (map as YAMLMap & { anchor?: string }).anchor ?? undefined,
      comment: getComment(yamlNode),
      commentInline: getInlineComment(yamlNode),
    };

    for (const item of map.items) {
      if (isPair(item)) {
        const pair = item as Pair;
        const childKey = String((pair.key as Scalar)?.value ?? pair.key);
        const childPath = path === "/" ? `/${childKey}` : `${path}/${childKey}`;
        const childNode = buildNodeFromYAMLNode(
          pair.value as YAMLNode,
          childKey,
          childPath,
          id,
        );
        // Pair-level comments (comment before the key)
        const pairComment = getComment(pair);
        if (pairComment && !childNode.comment) {
          childNode.comment = pairComment;
        }
        const pairInline = getInlineComment(pair);
        if (pairInline && !childNode.commentInline) {
          childNode.commentInline = pairInline;
        }
        node.children.push(childNode);
      }
    }

    return node;
  }

  // Handle seq nodes
  if (isSeq(yamlNode)) {
    const seq = yamlNode as YAMLSeq;
    const node: TreeNode = {
      id,
      key,
      path,
      type: "array",
      value: undefined,
      children: [],
      parentId,
      collectionStyle: getCollectionStyle(seq),
      anchor: (seq as YAMLSeq & { anchor?: string }).anchor ?? undefined,
      comment: getComment(yamlNode),
      commentInline: getInlineComment(yamlNode),
    };

    for (let i = 0; i < seq.items.length; i++) {
      const item = seq.items[i];
      const childPath = path === "/" ? `/${i}` : `${path}/${i}`;
      const childNode = buildNodeFromYAMLNode(
        item as YAMLNode,
        String(i),
        childPath,
        id,
      );
      node.children.push(childNode);
    }

    return node;
  }

  // Fallback: null
  return {
    id,
    key,
    path,
    type: "null",
    value: null,
    children: [],
    parentId,
  };
}

function buildNodeFromValue(
  value: YamlValue,
  key: string,
  path: string,
  parentId: string | null,
): TreeNode {
  const id = generateId();
  const type = getNodeType(value);

  if (
    type === "object" &&
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value)
  ) {
    const node: TreeNode = {
      id,
      key,
      path,
      type: "object",
      value: undefined,
      children: [],
      parentId,
    };
    for (const [k, v] of Object.entries(value)) {
      const childPath = path === "/" ? `/${k}` : `${path}/${k}`;
      node.children.push(buildNodeFromValue(v, k, childPath, id));
    }
    return node;
  }

  if (type === "array" && Array.isArray(value)) {
    const node: TreeNode = {
      id,
      key,
      path,
      type: "array",
      value: undefined,
      children: [],
      parentId,
    };
    for (let i = 0; i < value.length; i++) {
      const childPath = path === "/" ? `/${i}` : `${path}/${i}`;
      node.children.push(
        buildNodeFromValue(value[i], String(i), childPath, id),
      );
    }
    return node;
  }

  return {
    id,
    key,
    path,
    type,
    value: value as string | number | boolean | null,
    children: [],
    parentId,
  };
}

function collectNodes(node: TreeNode, map: Map<string, TreeNode>): void {
  map.set(node.id, node);
  for (const child of node.children) {
    collectNodes(child, map);
  }
}

/**
 * Parse a YAML string into a TreeState, preserving comments and style hints.
 */
export function fromYaml(yamlString: string): TreeState {
  idCounter = 0;
  const doc = parseDocument(yamlString, { keepSourceTokens: true });
  const root = buildNodeFromYAMLNode(doc.contents, "/", "/", null);
  // Top-level document comment
  const docComment = doc.commentBefore;
  if (docComment && !root.comment) {
    root.comment = docComment.trim();
  }
  const nodesById = new Map<string, TreeNode>();
  collectNodes(root, nodesById);
  return { root, nodesById };
}

/**
 * Parse a plain JS value into a TreeState (no YAML-specific metadata).
 */
export function fromValue(value: YamlValue): TreeState {
  idCounter = 0;
  const root = buildNodeFromValue(value, "/", "/", null);
  const nodesById = new Map<string, TreeNode>();
  collectNodes(root, nodesById);
  return { root, nodesById };
}

/**
 * Convert a TreeNode back to a plain JS value.
 */
export function toValue(node: TreeNode): YamlValue {
  if (node.type === "object") {
    const obj: Record<string, YamlValue> = {};
    for (const child of node.children) {
      obj[child.key] = toValue(child);
    }
    return obj;
  }
  if (node.type === "array") {
    return node.children.map(toValue);
  }
  return node.value ?? null;
}

/**
 * Convert a TreeState back to a YAML string, preserving style hints and comments.
 */
export function toYaml(state: TreeState): string {
  const doc = new (parseDocument("").constructor as typeof Document)();

  function buildYamlNode(treeNode: TreeNode): YAMLNode {
    if (treeNode.type === "object") {
      const map = doc.createNode({}) as YAMLMap;
      if (treeNode.collectionStyle === "flow") {
        map.flow = true;
      }
      if (treeNode.anchor) {
        (map as YAMLMap & { anchor?: string }).anchor = treeNode.anchor;
      }
      if (treeNode.comment) {
        map.commentBefore = treeNode.comment;
      }
      if (treeNode.commentInline) {
        map.comment = treeNode.commentInline;
      }
      for (const child of treeNode.children) {
        const valueNode = buildYamlNode(child);
        const pair = doc.createPair(child.key, valueNode);
        if (child.comment) {
          (pair as Pair & { commentBefore?: string }).commentBefore = undefined;
          valueNode.commentBefore = child.comment;
        }
        if (child.commentInline) {
          valueNode.comment = child.commentInline;
        }
        map.add(pair);
      }
      return map;
    }

    if (treeNode.type === "array") {
      const seq = doc.createNode([]) as YAMLSeq;
      if (treeNode.collectionStyle === "flow") {
        seq.flow = true;
      }
      if (treeNode.anchor) {
        (seq as YAMLSeq & { anchor?: string }).anchor = treeNode.anchor;
      }
      if (treeNode.comment) {
        seq.commentBefore = treeNode.comment;
      }
      if (treeNode.commentInline) {
        seq.comment = treeNode.commentInline;
      }
      for (const child of treeNode.children) {
        const childNode = buildYamlNode(child);
        seq.add(childNode);
      }
      return seq;
    }

    // Scalar
    const scalar = doc.createNode(treeNode.value ?? null) as Scalar;
    if (treeNode.scalarStyle) {
      const styleMap: Record<string, Scalar["type"]> = {
        plain: "PLAIN",
        single: "QUOTE_SINGLE",
        double: "QUOTE_DOUBLE",
        literal: "BLOCK_LITERAL",
        folded: "BLOCK_FOLDED",
      };
      scalar.type = styleMap[treeNode.scalarStyle] ?? "PLAIN";
    }
    if (treeNode.anchor) {
      scalar.anchor = treeNode.anchor;
    }
    if (treeNode.comment) {
      scalar.commentBefore = treeNode.comment;
    }
    if (treeNode.commentInline) {
      scalar.comment = treeNode.commentInline;
    }
    return scalar;
  }

  doc.contents = buildYamlNode(state.root);
  if (state.root.comment) {
    doc.commentBefore = state.root.comment;
  }

  return doc.toString();
}

export function findNode(state: TreeState, id: string): TreeNode | undefined {
  return state.nodesById.get(id);
}

export function findNodeByPath(
  state: TreeState,
  path: string,
): TreeNode | undefined {
  const segments = path.split("/").filter(Boolean);
  let current = state.root;
  for (const segment of segments) {
    const child = current.children.find((c) => c.key === segment);
    if (!child) return undefined;
    current = child;
  }
  return current;
}

export function isDescendant(
  state: TreeState,
  nodeId: string,
  potentialAncestorId: string,
): boolean {
  let current = state.nodesById.get(nodeId);
  while (current) {
    if (current.id === potentialAncestorId) return true;
    current = current.parentId
      ? state.nodesById.get(current.parentId)
      : undefined;
  }
  return false;
}

export function buildSubtree(
  value: YamlValue,
  key: string,
  path: string,
  parentId: string | null,
): TreeNode {
  return buildNodeFromValue(value, key, path, parentId);
}

export function reparentSubtree(
  node: TreeNode,
  newParentId: string | null,
  newPath: string,
): TreeNode {
  const reparented: TreeNode = {
    ...node,
    parentId: newParentId,
    path: newPath,
    children: node.children.map((child, i) => {
      const childKey = child.key;
      const childPath =
        newPath === "/" ? `/${childKey}` : `${newPath}/${childKey}`;
      return reparentSubtree(child, node.id, childPath);
    }),
  };
  return reparented;
}
