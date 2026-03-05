export type {
  YamlValue,
  YamlPrimitive,
  YamlArray,
  YamlObject,
  NodeType,
  ScalarStyle,
  CollectionStyle,
  TreeNode,
  TreeState,
  YamlSchema,
  YamlSchemaProperty,
} from "./types";

export {
  fromYaml,
  fromValue,
  toValue,
  toYaml,
  findNode,
  findNodeByPath,
  isDescendant,
  resetIdCounter,
  getNodeType,
  generateId,
  buildSubtree,
  reparentSubtree,
} from "./tree";

export {
  setValue,
  setKey,
  addProperty,
  insertProperty,
  insertNode,
  removeNode,
  moveNode,
  reorderChildren,
  reorderChildrenMulti,
  changeType,
  duplicateNode,
  setComment,
  setInlineComment,
} from "./operations";

export { History } from "./history";

export {
  resolveSchema,
  resolveRef,
  getPropertySchema,
  clearSchemaCache,
} from "./schema";

export { validateNode, type ValidationResult } from "./validate";

export { searchNodes, getAncestorIds, type SearchMatch } from "./search";

export {
  computeDiff,
  getDiffPaths,
  type DiffEntry,
  type DiffType,
} from "./diff";
