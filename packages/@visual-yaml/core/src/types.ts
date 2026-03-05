export type YamlPrimitive = string | number | boolean | null;
export type YamlArray = YamlValue[];
export type YamlObject = { [key: string]: YamlValue };
export type YamlValue = YamlPrimitive | YamlArray | YamlObject;

export type NodeType =
  | "string"
  | "number"
  | "boolean"
  | "null"
  | "object"
  | "array";

/**
 * YAML-specific scalar style hints.
 * These control how the value is serialized back to YAML.
 */
export type ScalarStyle =
  | "plain"    // unquoted
  | "single"   // 'single quoted'
  | "double"   // "double quoted"
  | "literal"  // | (block literal, preserves newlines)
  | "folded";  // > (block folded, wraps lines)

/**
 * YAML-specific collection style hints.
 */
export type CollectionStyle =
  | "block"  // standard indented YAML
  | "flow";  // inline JSON-like { } or [ ]

export interface TreeNode {
  id: string;
  key: string;
  path: string;
  type: NodeType;
  value: YamlPrimitive | undefined;
  children: TreeNode[];
  parentId: string | null;
  /** Comment above this node (YAML #comment) */
  comment?: string;
  /** Inline comment after the value */
  commentInline?: string;
  /** YAML anchor name (e.g., &anchor) */
  anchor?: string;
  /** YAML alias reference (e.g., *anchor) — node is a reference, not a value */
  alias?: string;
  /** Scalar serialization style hint */
  scalarStyle?: ScalarStyle;
  /** Collection serialization style hint */
  collectionStyle?: CollectionStyle;
}

export interface TreeState {
  root: TreeNode;
  nodesById: Map<string, TreeNode>;
}

export interface YamlSchemaProperty {
  type?: string | string[];
  description?: string;
  enum?: YamlValue[];
  default?: YamlValue;
  const?: YamlValue;
  properties?: Record<string, YamlSchemaProperty>;
  items?: YamlSchemaProperty | YamlSchemaProperty[];
  additionalItems?: YamlSchemaProperty | boolean;
  additionalProperties?: YamlSchemaProperty | boolean;
  patternProperties?: Record<string, YamlSchemaProperty>;
  required?: string[];
  $ref?: string;
  allOf?: YamlSchemaProperty[];
  anyOf?: YamlSchemaProperty[];
  oneOf?: YamlSchemaProperty[];
  not?: YamlSchemaProperty;
  if?: YamlSchemaProperty;
  then?: YamlSchemaProperty;
  else?: YamlSchemaProperty;
  definitions?: Record<string, YamlSchemaProperty>;
  $defs?: Record<string, YamlSchemaProperty>;
  minimum?: number;
  maximum?: number;
  exclusiveMinimum?: number | boolean;
  exclusiveMaximum?: number | boolean;
  multipleOf?: number;
  minLength?: number;
  maxLength?: number;
  pattern?: string;
  format?: string;
  minItems?: number;
  maxItems?: number;
  uniqueItems?: boolean;
  minProperties?: number;
  maxProperties?: number;
  deprecated?: boolean;
  readOnly?: boolean;
  writeOnly?: boolean;
  examples?: YamlValue[];
  title?: string;
}

export interface YamlSchema extends YamlSchemaProperty {
  $schema?: string;
}
