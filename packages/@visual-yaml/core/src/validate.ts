import type { TreeNode, YamlSchemaProperty } from "./types";

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

export function validateNode(
  node: TreeNode,
  schema: YamlSchemaProperty,
): ValidationResult {
  const errors: string[] = [];

  // Type check
  if (schema.type) {
    const types = Array.isArray(schema.type) ? schema.type : [schema.type];
    const typeMap: Record<string, string> = {
      string: "string",
      number: "number",
      integer: "number",
      boolean: "boolean",
      null: "null",
      object: "object",
      array: "array",
    };
    const expectedNodeTypes = types.map((t) => typeMap[t]).filter(Boolean);
    if (
      expectedNodeTypes.length > 0 &&
      !expectedNodeTypes.includes(node.type)
    ) {
      errors.push(
        `Expected type ${types.join(" | ")}, got ${node.type}`,
      );
    }
  }

  // Enum check
  if (schema.enum && node.value !== undefined) {
    const match = schema.enum.some(
      (v) => JSON.stringify(v) === JSON.stringify(node.value),
    );
    if (!match) {
      errors.push(
        `Value must be one of: ${schema.enum.map((v) => JSON.stringify(v)).join(", ")}`,
      );
    }
  }

  // String constraints
  if (node.type === "string" && typeof node.value === "string") {
    if (
      schema.minLength !== undefined &&
      node.value.length < schema.minLength
    ) {
      errors.push(`String must be at least ${schema.minLength} characters`);
    }
    if (
      schema.maxLength !== undefined &&
      node.value.length > schema.maxLength
    ) {
      errors.push(`String must be at most ${schema.maxLength} characters`);
    }
    if (schema.pattern) {
      const regex = new RegExp(schema.pattern);
      if (!regex.test(node.value)) {
        errors.push(`String must match pattern: ${schema.pattern}`);
      }
    }
  }

  // Number constraints
  if (node.type === "number" && typeof node.value === "number") {
    if (schema.minimum !== undefined && node.value < schema.minimum) {
      errors.push(`Value must be >= ${schema.minimum}`);
    }
    if (schema.maximum !== undefined && node.value > schema.maximum) {
      errors.push(`Value must be <= ${schema.maximum}`);
    }
    if (schema.multipleOf !== undefined && node.value % schema.multipleOf !== 0) {
      errors.push(`Value must be a multiple of ${schema.multipleOf}`);
    }
  }

  // Required properties
  if (node.type === "object" && schema.required) {
    const childKeys = new Set(node.children.map((c) => c.key));
    for (const req of schema.required) {
      if (!childKeys.has(req)) {
        errors.push(`Missing required property: ${req}`);
      }
    }
  }

  // Array constraints
  if (node.type === "array") {
    if (
      schema.minItems !== undefined &&
      node.children.length < schema.minItems
    ) {
      errors.push(`Array must have at least ${schema.minItems} items`);
    }
    if (
      schema.maxItems !== undefined &&
      node.children.length > schema.maxItems
    ) {
      errors.push(`Array must have at most ${schema.maxItems} items`);
    }
  }

  return { valid: errors.length === 0, errors };
}
