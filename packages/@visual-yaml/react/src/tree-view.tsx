import { useMemo, useCallback, useRef, useEffect } from "react";
import type { TreeNode } from "@visual-yaml/core";
import {
  getVisibleNodes,
  getDisplayKey,
  getDisplayValue,
  getValueColor,
} from "@internal/ui";
import { useStudio } from "./context";

export interface TreeViewProps {
  className?: string;
}

function NodeRow({
  node,
  depth,
  isExpanded,
  isFocused,
  isSelected,
  isSearchMatch,
  onToggle,
  onSelect,
  onDrillDown,
}: {
  node: TreeNode;
  depth: number;
  isExpanded: boolean;
  isFocused: boolean;
  isSelected: boolean;
  isSearchMatch: boolean;
  onToggle: () => void;
  onSelect: (e: React.MouseEvent) => void;
  onDrillDown: () => void;
}) {
  const { state } = useStudio();
  const hasChildren = node.type === "object" || node.type === "array";
  const displayKey = getDisplayKey(node, state.tree);
  const indent = depth * 16;

  return (
    <div
      role="treeitem"
      aria-selected={isSelected}
      aria-expanded={hasChildren ? isExpanded : undefined}
      data-node-id={node.id}
      onClick={onSelect}
      onDoubleClick={hasChildren ? onDrillDown : undefined}
      style={{
        display: "flex",
        alignItems: "center",
        paddingLeft: indent + 8,
        paddingRight: 8,
        height: 26,
        cursor: "pointer",
        fontSize: 13,
        fontFamily: "var(--vy-font, monospace)",
        backgroundColor: isFocused
          ? "var(--vy-bg-selected, #2a5a1e)"
          : isSelected
            ? "var(--vy-bg-selected-muted, #2a2d2e)"
            : isSearchMatch
              ? "var(--vy-bg-match, #3a3520)"
              : "transparent",
        color: "var(--vy-text, #cccccc)",
        userSelect: "none",
        whiteSpace: "nowrap",
        overflow: "hidden",
      }}
      onMouseEnter={(e) => {
        if (!isFocused && !isSelected) {
          (e.currentTarget as HTMLElement).style.backgroundColor =
            "var(--vy-bg-hover, #2a2d2e)";
        }
      }}
      onMouseLeave={(e) => {
        if (!isFocused && !isSelected && !isSearchMatch) {
          (e.currentTarget as HTMLElement).style.backgroundColor =
            "transparent";
        }
      }}
    >
      {/* Expand/collapse toggle */}
      <span
        onClick={(e) => {
          e.stopPropagation();
          onToggle();
        }}
        style={{
          width: 16,
          flexShrink: 0,
          textAlign: "center",
          color: "var(--vy-text-dim, #666)",
          fontSize: 10,
        }}
      >
        {hasChildren ? (isExpanded ? "▼" : "▶") : ""}
      </span>

      {/* Key */}
      <span
        style={{
          color: "var(--vy-text, #cccccc)",
          marginRight: 4,
          flexShrink: 0,
        }}
      >
        {displayKey}
      </span>

      {/* Separator */}
      {node.type !== "object" && node.type !== "array" && (
        <span style={{ color: "var(--vy-text-dim, #666)", marginRight: 4 }}>
          :
        </span>
      )}

      {/* Value or type badge */}
      {hasChildren ? (
        <span style={{ color: "var(--vy-text-muted, #888)", fontSize: 11 }}>
          {node.type === "object"
            ? `{${node.children.length}}`
            : `[${node.children.length}]`}
        </span>
      ) : (
        <span
          style={{
            color: getValueColor(node),
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
        >
          {getDisplayValue(node)}
        </span>
      )}

      {/* Anchor badge */}
      {node.anchor && (
        <span
          style={{
            color: "var(--vy-anchor, #c586c0)",
            fontSize: 10,
            marginLeft: 6,
          }}
        >
          &amp;{node.anchor}
        </span>
      )}

      {/* Alias badge */}
      {node.alias && (
        <span
          style={{
            color: "var(--vy-anchor, #c586c0)",
            fontSize: 10,
            marginLeft: 6,
          }}
        >
          *{node.alias}
        </span>
      )}

      {/* Comment */}
      {node.commentInline && (
        <span
          style={{
            color: "var(--vy-comment, #6a9955)",
            fontSize: 11,
            marginLeft: 8,
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
        >
          # {node.commentInline}
        </span>
      )}
    </div>
  );
}

export function TreeView({ className }: TreeViewProps) {
  const { state, actions } = useStudio();
  const containerRef = useRef<HTMLDivElement>(null);

  const visibleNodes = useMemo(
    () =>
      getVisibleNodes(state.tree.root, (id: string) =>
        state.expandedNodeIds.has(id),
      ),
    [state.tree.root, state.expandedNodeIds],
  );

  useEffect(() => {
    actions.setVisibleNodesOverride(visibleNodes);
    return () => actions.setVisibleNodesOverride(null);
  }, [visibleNodes, actions]);

  const getDepth = useCallback(
    (node: TreeNode): number => {
      let depth = 0;
      let current = node;
      while (current.parentId) {
        depth++;
        const parent = state.tree.nodesById.get(current.parentId);
        if (!parent) break;
        current = parent;
      }
      return depth;
    },
    [state.tree.nodesById],
  );

  const handleSelect = useCallback(
    (nodeId: string, e: React.MouseEvent) => {
      if (e.metaKey || e.ctrlKey) {
        actions.toggleNodeSelection(nodeId);
      } else if (e.shiftKey) {
        actions.selectNodeRange(nodeId);
      } else {
        actions.selectNode(nodeId);
      }
    },
    [actions],
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      const { focusedNodeId } = state;
      if (!focusedNodeId) return;

      const idx = visibleNodes.findIndex(
        (n: TreeNode) => n.id === focusedNodeId,
      );
      if (idx === -1) return;

      switch (e.key) {
        case "ArrowDown": {
          e.preventDefault();
          if (idx < visibleNodes.length - 1) {
            const nextId = visibleNodes[idx + 1].id;
            if (e.shiftKey) {
              actions.selectNodeRange(nextId);
            } else {
              actions.selectNode(nextId);
            }
          }
          break;
        }
        case "ArrowUp": {
          e.preventDefault();
          if (idx > 0) {
            const prevId = visibleNodes[idx - 1].id;
            if (e.shiftKey) {
              actions.selectNodeRange(prevId);
            } else {
              actions.selectNode(prevId);
            }
          }
          break;
        }
        case "ArrowRight": {
          e.preventDefault();
          const node = visibleNodes[idx];
          if (
            (node.type === "object" || node.type === "array") &&
            !state.expandedNodeIds.has(node.id)
          ) {
            actions.expandNode(node.id);
          }
          break;
        }
        case "ArrowLeft": {
          e.preventDefault();
          const node = visibleNodes[idx];
          if (state.expandedNodeIds.has(node.id)) {
            actions.collapseNode(node.id);
          } else if (node.parentId) {
            actions.selectNode(node.parentId);
          }
          break;
        }
        case "Enter": {
          e.preventDefault();
          const node = visibleNodes[idx];
          if (node.type === "object" || node.type === "array") {
            actions.toggleExpand(node.id);
          }
          break;
        }
      }
    },
    [state, visibleNodes, actions],
  );

  return (
    <div
      ref={containerRef}
      role="tree"
      tabIndex={0}
      className={className}
      onKeyDown={handleKeyDown}
      style={{
        height: "100%",
        overflow: "auto",
        backgroundColor: "var(--vy-bg, #1e1e1e)",
        outline: "none",
      }}
    >
      {visibleNodes.map((node: TreeNode) => (
        <NodeRow
          key={node.id}
          node={node}
          depth={getDepth(node)}
          isExpanded={state.expandedNodeIds.has(node.id)}
          isFocused={state.focusedNodeId === node.id}
          isSelected={state.selectedNodeIds.has(node.id)}
          isSearchMatch={state.searchMatchNodeIds.has(node.id)}
          onToggle={() => actions.toggleExpand(node.id)}
          onSelect={(e) => handleSelect(node.id, e)}
          onDrillDown={() => actions.selectAndDrillDown(node.id)}
        />
      ))}
    </div>
  );
}
