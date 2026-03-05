import { useMemo } from "react";
import { useStudio } from "./context";

export interface BreadcrumbsProps {
  className?: string;
}

export function Breadcrumbs({ className }: BreadcrumbsProps) {
  const { state, actions } = useStudio();

  const crumbs = useMemo(() => {
    const nodeId = state.focusedNodeId ?? state.drillDownNodeId;
    if (!nodeId) return [{ id: state.tree.root.id, label: "/" }];

    const result: { id: string; label: string }[] = [];
    let current = state.tree.nodesById.get(nodeId);
    while (current) {
      result.unshift({
        id: current.id,
        label: current.parentId === null ? "/" : current.key,
      });
      current = current.parentId
        ? state.tree.nodesById.get(current.parentId)
        : undefined;
    }
    return result;
  }, [state.focusedNodeId, state.drillDownNodeId, state.tree]);

  return (
    <div
      className={className}
      style={{
        display: "flex",
        alignItems: "center",
        gap: 2,
        padding: "4px 8px",
        backgroundColor: "var(--vy-bg-panel, #252526)",
        borderBottom: "1px solid var(--vy-border, #333)",
        fontFamily: "var(--vy-font, monospace)",
        fontSize: 12,
        overflow: "auto",
        whiteSpace: "nowrap",
      }}
    >
      {crumbs.map((crumb, i) => (
        <span key={crumb.id} style={{ display: "flex", alignItems: "center" }}>
          {i > 0 && (
            <span
              style={{
                color: "var(--vy-text-dim, #666)",
                margin: "0 2px",
              }}
            >
              /
            </span>
          )}
          <button
            onClick={() => actions.selectAndDrillDown(crumb.id)}
            style={{
              background: "none",
              border: "none",
              color:
                i === crumbs.length - 1
                  ? "var(--vy-text, #ccc)"
                  : "var(--vy-text-muted, #888)",
              cursor: "pointer",
              padding: "1px 3px",
              borderRadius: 2,
              fontFamily: "inherit",
              fontSize: "inherit",
            }}
            onMouseEnter={(e) => {
              (e.target as HTMLElement).style.backgroundColor =
                "var(--vy-bg-hover, #2a2d2e)";
            }}
            onMouseLeave={(e) => {
              (e.target as HTMLElement).style.backgroundColor = "transparent";
            }}
          >
            {crumb.label}
          </button>
        </span>
      ))}
    </div>
  );
}
