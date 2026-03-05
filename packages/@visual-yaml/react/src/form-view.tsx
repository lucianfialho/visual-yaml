import { useState, useCallback, useMemo } from "react";
import type { NodeType, TreeNode } from "@visual-yaml/core";
import {
  setValue,
  setKey,
  addProperty,
  removeNode,
  changeType,
  duplicateNode,
  setComment,
  setInlineComment,
} from "@visual-yaml/core";
import {
  getResolvedSchema,
  getValueColor,
  getDisplayValue,
  parseInputValue,
} from "@internal/ui";
import { useStudio } from "./context";

export interface FormViewProps {
  className?: string;
}

const NODE_TYPES: NodeType[] = [
  "string",
  "number",
  "boolean",
  "null",
  "object",
  "array",
];

function FieldRow({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "flex-start",
        gap: 8,
        padding: "4px 0",
      }}
    >
      <span
        style={{
          width: 80,
          flexShrink: 0,
          color: "var(--vy-text-muted, #888)",
          fontSize: 11,
          paddingTop: 4,
        }}
      >
        {label}
      </span>
      <div style={{ flex: 1, minWidth: 0 }}>{children}</div>
    </div>
  );
}

const inputStyle: React.CSSProperties = {
  width: "100%",
  background: "var(--vy-input-bg, #3c3c3c)",
  border: "1px solid var(--vy-input-border, #555)",
  borderRadius: 3,
  padding: "3px 6px",
  color: "var(--vy-text, #ccc)",
  fontFamily: "var(--vy-font, monospace)",
  fontSize: 12,
  outline: "none",
  boxSizing: "border-box" as const,
};

const buttonStyle: React.CSSProperties = {
  background: "var(--vy-input-bg, #3c3c3c)",
  border: "1px solid var(--vy-input-border, #555)",
  borderRadius: 3,
  padding: "3px 8px",
  color: "var(--vy-text, #ccc)",
  fontFamily: "var(--vy-font, monospace)",
  fontSize: 11,
  cursor: "pointer",
};

function NodeEditor({ node }: { node: TreeNode }) {
  const { state, actions } = useStudio();
  const [editingKey, setEditingKey] = useState(false);
  const [keyValue, setKeyValue] = useState(node.key);
  const [editingValue, setEditingValue] = useState(false);
  const [valueInput, setValueInput] = useState(getDisplayValue(node));
  const [commentValue, setCommentValue] = useState(node.comment ?? "");
  const [inlineCommentValue, setInlineCommentValue] = useState(
    node.commentInline ?? "",
  );

  const nodeSchema = useMemo(
    () => getResolvedSchema(state.schema, state.schema ?? undefined, node.path),
    [state.schema, node.path],
  );

  const parent = node.parentId ? state.tree.nodesById.get(node.parentId) : null;
  const isRoot = node.parentId === null;
  const isArrayItem = parent?.type === "array";

  const handleKeySubmit = useCallback(() => {
    if (keyValue !== node.key && keyValue.trim()) {
      actions.setTree(setKey(state.tree, node.id, keyValue.trim()));
    }
    setEditingKey(false);
  }, [keyValue, node.key, node.id, state.tree, actions]);

  const handleValueSubmit = useCallback(() => {
    const parsed = parseInputValue(valueInput, nodeSchema?.type, node.type);
    actions.setTree(setValue(state.tree, node.id, parsed));
    setEditingValue(false);
  }, [valueInput, nodeSchema, node.type, node.id, state.tree, actions]);

  const handleTypeChange = useCallback(
    (newType: NodeType) => {
      actions.setTree(changeType(state.tree, node.id, newType));
    },
    [node.id, state.tree, actions],
  );

  const handleDelete = useCallback(() => {
    actions.setTree(removeNode(state.tree, node.id));
    actions.selectNode(null);
  }, [node.id, state.tree, actions]);

  const handleDuplicate = useCallback(() => {
    actions.setTree(duplicateNode(state.tree, node.id));
  }, [node.id, state.tree, actions]);

  const handleAddChild = useCallback(() => {
    if (node.type === "object") {
      const existingKeys = new Set(node.children.map((c) => c.key));
      let key = "new_key";
      let i = 1;
      while (existingKeys.has(key)) {
        key = `new_key_${i++}`;
      }
      actions.setTree(addProperty(state.tree, node.id, key, ""));
    } else if (node.type === "array") {
      actions.setTree(
        addProperty(state.tree, node.id, String(node.children.length), ""),
      );
    }
  }, [node, state.tree, actions]);

  const handleCommentBlur = useCallback(() => {
    const val = commentValue.trim() || undefined;
    if (val !== (node.comment ?? undefined)) {
      actions.setTree(setComment(state.tree, node.id, val));
    }
  }, [commentValue, node.comment, node.id, state.tree, actions]);

  const handleInlineCommentBlur = useCallback(() => {
    const val = inlineCommentValue.trim() || undefined;
    if (val !== (node.commentInline ?? undefined)) {
      actions.setTree(setInlineComment(state.tree, node.id, val));
    }
  }, [inlineCommentValue, node.commentInline, node.id, state.tree, actions]);

  return (
    <div style={{ padding: "8px 12px" }}>
      {/* Path */}
      <div
        style={{
          color: "var(--vy-text-dim, #666)",
          fontSize: 11,
          marginBottom: 8,
          wordBreak: "break-all",
        }}
      >
        {node.path}
      </div>

      {/* Key */}
      {!isRoot && !isArrayItem && (
        <FieldRow label="Key">
          {editingKey ? (
            <input
              style={inputStyle}
              value={keyValue}
              onChange={(e) => setKeyValue(e.target.value)}
              onBlur={handleKeySubmit}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleKeySubmit();
                if (e.key === "Escape") {
                  setKeyValue(node.key);
                  setEditingKey(false);
                }
              }}
              autoFocus
            />
          ) : (
            <span
              onClick={() => {
                setKeyValue(node.key);
                setEditingKey(true);
              }}
              style={{
                cursor: "pointer",
                color: "var(--vy-text, #ccc)",
                fontSize: 12,
              }}
            >
              {node.key}
            </span>
          )}
        </FieldRow>
      )}

      {/* Type */}
      <FieldRow label="Type">
        <select
          value={node.type}
          onChange={(e) => handleTypeChange(e.target.value as NodeType)}
          style={{
            ...inputStyle,
            cursor: "pointer",
          }}
        >
          {NODE_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </FieldRow>

      {/* Value */}
      {node.type !== "object" && node.type !== "array" && (
        <FieldRow label="Value">
          {node.type === "boolean" ? (
            <select
              value={String(node.value)}
              onChange={(e) => {
                actions.setTree(
                  setValue(state.tree, node.id, e.target.value === "true"),
                );
              }}
              style={{ ...inputStyle, cursor: "pointer" }}
            >
              <option value="true">true</option>
              <option value="false">false</option>
            </select>
          ) : node.type === "null" ? (
            <span
              style={{
                color: getValueColor(node),
                fontSize: 12,
              }}
            >
              null
            </span>
          ) : editingValue ? (
            <input
              style={inputStyle}
              value={valueInput}
              onChange={(e) => setValueInput(e.target.value)}
              onBlur={handleValueSubmit}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleValueSubmit();
                if (e.key === "Escape") {
                  setValueInput(getDisplayValue(node));
                  setEditingValue(false);
                }
              }}
              autoFocus
            />
          ) : (
            <span
              onClick={() => {
                setValueInput(getDisplayValue(node));
                setEditingValue(true);
              }}
              style={{
                cursor: "pointer",
                color: getValueColor(node),
                fontSize: 12,
                wordBreak: "break-all",
              }}
            >
              {getDisplayValue(node) || '""'}
            </span>
          )}
        </FieldRow>
      )}

      {/* Children count for containers */}
      {(node.type === "object" || node.type === "array") && (
        <FieldRow label="Children">
          <span style={{ color: "var(--vy-text-muted, #888)", fontSize: 12 }}>
            {node.children.length}{" "}
            {node.type === "object" ? "properties" : "items"}
          </span>
        </FieldRow>
      )}

      {/* Anchor */}
      {node.anchor && (
        <FieldRow label="Anchor">
          <span style={{ color: "var(--vy-anchor, #c586c0)", fontSize: 12 }}>
            &{node.anchor}
          </span>
        </FieldRow>
      )}

      {/* Alias */}
      {node.alias && (
        <FieldRow label="Alias">
          <span style={{ color: "var(--vy-anchor, #c586c0)", fontSize: 12 }}>
            *{node.alias}
          </span>
        </FieldRow>
      )}

      {/* Comment */}
      <FieldRow label="Comment">
        <input
          style={inputStyle}
          placeholder="# comment above node"
          value={commentValue}
          onChange={(e) => setCommentValue(e.target.value)}
          onBlur={handleCommentBlur}
          onKeyDown={(e) => {
            if (e.key === "Enter") (e.target as HTMLInputElement).blur();
          }}
        />
      </FieldRow>

      {/* Inline comment */}
      <FieldRow label="Inline #">
        <input
          style={inputStyle}
          placeholder="# inline comment"
          value={inlineCommentValue}
          onChange={(e) => setInlineCommentValue(e.target.value)}
          onBlur={handleInlineCommentBlur}
          onKeyDown={(e) => {
            if (e.key === "Enter") (e.target as HTMLInputElement).blur();
          }}
        />
      </FieldRow>

      {/* Schema info */}
      {nodeSchema?.description && (
        <FieldRow label="Schema">
          <span
            style={{
              color: "var(--vy-text-muted, #888)",
              fontSize: 11,
              fontStyle: "italic",
            }}
          >
            {nodeSchema.description}
          </span>
        </FieldRow>
      )}

      {/* Actions */}
      <div
        style={{
          display: "flex",
          gap: 6,
          marginTop: 12,
          flexWrap: "wrap",
        }}
      >
        {(node.type === "object" || node.type === "array") && (
          <button style={buttonStyle} onClick={handleAddChild}>
            + Add {node.type === "object" ? "Property" : "Item"}
          </button>
        )}
        {!isRoot && (
          <>
            <button style={buttonStyle} onClick={handleDuplicate}>
              Duplicate
            </button>
            <button
              style={{ ...buttonStyle, color: "var(--vy-error, #f44747)" }}
              onClick={handleDelete}
            >
              Delete
            </button>
          </>
        )}
      </div>
    </div>
  );
}

export function FormView({ className }: FormViewProps) {
  const { state } = useStudio();

  const selectedNode = useMemo(() => {
    if (!state.focusedNodeId) return null;
    return state.tree.nodesById.get(state.focusedNodeId) ?? null;
  }, [state.focusedNodeId, state.tree.nodesById]);

  return (
    <div
      className={className}
      style={{
        height: "100%",
        overflow: "auto",
        backgroundColor: "var(--vy-bg, #1e1e1e)",
        fontFamily: "var(--vy-font, monospace)",
        fontSize: 12,
        color: "var(--vy-text, #ccc)",
      }}
    >
      {selectedNode ? (
        <NodeEditor key={selectedNode.id} node={selectedNode} />
      ) : (
        <div
          style={{
            padding: 16,
            color: "var(--vy-text-dim, #666)",
            textAlign: "center",
          }}
        >
          Select a node to edit
        </div>
      )}
    </div>
  );
}
