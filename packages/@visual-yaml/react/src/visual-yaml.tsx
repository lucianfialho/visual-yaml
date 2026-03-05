import { useState, useCallback, useMemo, useRef, useEffect } from "react";
import type { ReactNode } from "react";
import {
  fromValue,
  toValue,
  History,
  searchNodes,
  getAncestorIds,
  type YamlValue,
  type YamlSchema,
  type TreeState,
  type TreeNode,
} from "@visual-yaml/core";
import { getVisibleNodes } from "@internal/ui";
import { StudioContext, type StudioState, type StudioActions } from "./context";

export interface VisualYamlProps {
  value: YamlValue;
  onChange?: (value: YamlValue) => void;
  schema?: YamlSchema | null;
  children: ReactNode;
}

export function VisualYaml({
  value,
  onChange,
  schema = null,
  children,
}: VisualYamlProps) {
  const historyRef = useRef(new History());

  const [tree, setTreeRaw] = useState<TreeState>(() => {
    const initial = fromValue(value);
    historyRef.current.push(initial);
    return initial;
  });

  const [focusedNodeId, setFocusedNodeId] = useState<string | null>(null);
  const [selectedNodeIds, setSelectedNodeIds] = useState<Set<string>>(
    new Set(),
  );
  const [anchorNodeId, setAnchorNodeId] = useState<string | null>(null);
  const [drillDownNodeId, setDrillDownNodeId] = useState<string | null>(null);
  const [expandedNodeIds, setExpandedNodeIds] = useState<Set<string>>(
    () => new Set([tree.root.id]),
  );
  const [searchQuery, setSearchQueryRaw] = useState("");
  const [searchMatchIndex, setSearchMatchIndex] = useState(0);
  const visibleNodesOverrideRef = useRef<TreeNode[] | null>(null);

  // Sync external value changes
  const prevValueRef = useRef(value);
  useEffect(() => {
    if (value !== prevValueRef.current) {
      prevValueRef.current = value;
      const newTree = fromValue(value);
      historyRef.current.push(newTree);
      setTreeRaw(newTree);
    }
  }, [value]);

  const searchMatches = useMemo(
    () => searchNodes(tree, searchQuery),
    [tree, searchQuery],
  );

  const searchMatchNodeIds = useMemo(
    () => new Set(searchMatches.map((m) => m.nodeId)),
    [searchMatches],
  );

  const setTree = useCallback(
    (newTree: TreeState) => {
      historyRef.current.push(newTree);
      setTreeRaw(newTree);
      onChange?.(toValue(newTree.root));
    },
    [onChange],
  );

  const selectNode = useCallback((nodeId: string | null) => {
    setFocusedNodeId(nodeId);
    setSelectedNodeIds(nodeId ? new Set([nodeId]) : new Set());
    setAnchorNodeId(nodeId);
  }, []);

  const selectAndDrillDown = useCallback((nodeId: string | null) => {
    setFocusedNodeId(nodeId);
    setSelectedNodeIds(nodeId ? new Set([nodeId]) : new Set());
    setAnchorNodeId(nodeId);
    setDrillDownNodeId(nodeId);
  }, []);

  const toggleNodeSelection = useCallback((nodeId: string) => {
    setSelectedNodeIds((prev) => {
      const next = new Set(prev);
      if (next.has(nodeId)) {
        next.delete(nodeId);
      } else {
        next.add(nodeId);
      }
      return next;
    });
    setFocusedNodeId(nodeId);
    setAnchorNodeId(nodeId);
  }, []);

  const selectNodeRange = useCallback(
    (toNodeId: string) => {
      if (!anchorNodeId) {
        selectNode(toNodeId);
        return;
      }
      const visible =
        visibleNodesOverrideRef.current ??
        getVisibleNodes(tree.root, (id: string) => expandedNodeIds.has(id));
      const anchorIdx = visible.findIndex(
        (n: TreeNode) => n.id === anchorNodeId,
      );
      const targetIdx = visible.findIndex((n: TreeNode) => n.id === toNodeId);
      if (anchorIdx === -1 || targetIdx === -1) return;
      const start = Math.min(anchorIdx, targetIdx);
      const end = Math.max(anchorIdx, targetIdx);
      const ids = new Set<string>();
      for (let i = start; i <= end; i++) {
        ids.add(visible[i].id);
      }
      setSelectedNodeIds(ids);
      setFocusedNodeId(toNodeId);
    },
    [anchorNodeId, tree.root, expandedNodeIds, selectNode],
  );

  const setSelection = useCallback(
    (
      focusedId: string | null,
      selectedIds: Set<string>,
      anchor: string | null,
    ) => {
      setFocusedNodeId(focusedId);
      setSelectedNodeIds(selectedIds);
      setAnchorNodeId(anchor);
    },
    [],
  );

  const setVisibleNodesOverride = useCallback((nodes: TreeNode[] | null) => {
    visibleNodesOverrideRef.current = nodes;
  }, []);

  const drillDown = useCallback((nodeId: string | null) => {
    setDrillDownNodeId(nodeId);
  }, []);

  const toggleExpand = useCallback((nodeId: string) => {
    setExpandedNodeIds((prev) => {
      const next = new Set(prev);
      if (next.has(nodeId)) {
        next.delete(nodeId);
      } else {
        next.add(nodeId);
      }
      return next;
    });
  }, []);

  const expandNode = useCallback((nodeId: string) => {
    setExpandedNodeIds((prev) => new Set([...prev, nodeId]));
  }, []);

  const collapseNode = useCallback((nodeId: string) => {
    setExpandedNodeIds((prev) => {
      const next = new Set(prev);
      next.delete(nodeId);
      return next;
    });
  }, []);

  const expandAll = useCallback(() => {
    const ids = new Set<string>();
    function walk(node: TreeNode) {
      if (node.type === "object" || node.type === "array") {
        ids.add(node.id);
      }
      for (const child of node.children) walk(child);
    }
    walk(tree.root);
    setExpandedNodeIds(ids);
  }, [tree.root]);

  const collapseAll = useCallback(() => {
    setExpandedNodeIds(new Set([tree.root.id]));
  }, [tree.root.id]);

  const undo = useCallback(() => {
    const prev = historyRef.current.undo();
    if (prev) {
      setTreeRaw(prev);
      onChange?.(toValue(prev.root));
    }
  }, [onChange]);

  const redo = useCallback(() => {
    const next = historyRef.current.redo();
    if (next) {
      setTreeRaw(next);
      onChange?.(toValue(next.root));
    }
  }, [onChange]);

  const setSearchQuery = useCallback(
    (query: string) => {
      setSearchQueryRaw(query);
      setSearchMatchIndex(0);
      if (query.trim()) {
        const matches = searchNodes(tree, query);
        const nodeIds = matches.map((m) => m.nodeId);
        const ancestors = getAncestorIds(tree, nodeIds);
        setExpandedNodeIds((prev) => new Set([...prev, ...ancestors]));
      }
    },
    [tree],
  );

  const nextSearchMatch = useCallback(() => {
    if (searchMatches.length === 0) return;
    setSearchMatchIndex((prev) => (prev + 1) % searchMatches.length);
  }, [searchMatches.length]);

  const prevSearchMatch = useCallback(() => {
    if (searchMatches.length === 0) return;
    setSearchMatchIndex(
      (prev) => (prev - 1 + searchMatches.length) % searchMatches.length,
    );
  }, [searchMatches.length]);

  const state: StudioState = useMemo(
    () => ({
      tree,
      focusedNodeId,
      selectedNodeIds,
      anchorNodeId,
      drillDownNodeId,
      expandedNodeIds,
      schema,
      searchQuery,
      searchMatches,
      searchMatchIndex,
      searchMatchNodeIds,
    }),
    [
      tree,
      focusedNodeId,
      selectedNodeIds,
      anchorNodeId,
      drillDownNodeId,
      expandedNodeIds,
      schema,
      searchQuery,
      searchMatches,
      searchMatchIndex,
      searchMatchNodeIds,
    ],
  );

  const actions: StudioActions = useMemo(
    () => ({
      setTree,
      selectNode,
      selectAndDrillDown,
      toggleNodeSelection,
      selectNodeRange,
      setSelection,
      setVisibleNodesOverride,
      drillDown,
      toggleExpand,
      expandNode,
      collapseNode,
      expandAll,
      collapseAll,
      undo,
      redo,
      canUndo: historyRef.current.canUndo,
      canRedo: historyRef.current.canRedo,
      setSearchQuery,
      nextSearchMatch,
      prevSearchMatch,
    }),
    [
      setTree,
      selectNode,
      selectAndDrillDown,
      toggleNodeSelection,
      selectNodeRange,
      setSelection,
      setVisibleNodesOverride,
      drillDown,
      toggleExpand,
      expandNode,
      collapseNode,
      expandAll,
      collapseAll,
      undo,
      redo,
      setSearchQuery,
      nextSearchMatch,
      prevSearchMatch,
    ],
  );

  const contextValue = useMemo(() => ({ state, actions }), [state, actions]);

  return (
    <StudioContext.Provider value={contextValue}>
      {children}
    </StudioContext.Provider>
  );
}
