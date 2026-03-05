import { useCallback, useRef } from "react";
import { useStudio } from "./context";

export interface SearchBarProps {
  className?: string;
}

export function SearchBar({ className }: SearchBarProps) {
  const { state, actions } = useStudio();
  const inputRef = useRef<HTMLInputElement>(null);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter") {
        e.preventDefault();
        if (e.shiftKey) {
          actions.prevSearchMatch();
        } else {
          actions.nextSearchMatch();
        }
      }
      if (e.key === "Escape") {
        actions.setSearchQuery("");
        inputRef.current?.blur();
      }
    },
    [actions],
  );

  return (
    <div
      className={className}
      style={{
        display: "flex",
        alignItems: "center",
        gap: 6,
        padding: "4px 8px",
        backgroundColor: "var(--vy-bg-panel, #252526)",
        borderBottom: "1px solid var(--vy-border, #333)",
        fontFamily: "var(--vy-font, monospace)",
        fontSize: 12,
      }}
    >
      <input
        ref={inputRef}
        type="text"
        placeholder="Search..."
        value={state.searchQuery}
        onChange={(e) => actions.setSearchQuery(e.target.value)}
        onKeyDown={handleKeyDown}
        style={{
          flex: 1,
          background: "var(--vy-input-bg, #3c3c3c)",
          border: "1px solid var(--vy-input-border, #555)",
          borderRadius: 3,
          padding: "3px 6px",
          color: "var(--vy-text, #ccc)",
          fontFamily: "inherit",
          fontSize: "inherit",
          outline: "none",
        }}
      />
      {state.searchMatches.length > 0 && (
        <>
          <span style={{ color: "var(--vy-text-muted, #888)" }}>
            {state.searchMatchIndex + 1}/{state.searchMatches.length}
          </span>
          <button
            onClick={actions.prevSearchMatch}
            style={{
              background: "none",
              border: "none",
              color: "var(--vy-text-muted, #888)",
              cursor: "pointer",
              padding: "0 2px",
              fontSize: 14,
            }}
          >
            ↑
          </button>
          <button
            onClick={actions.nextSearchMatch}
            style={{
              background: "none",
              border: "none",
              color: "var(--vy-text-muted, #888)",
              cursor: "pointer",
              padding: "0 2px",
              fontSize: 14,
            }}
          >
            ↓
          </button>
        </>
      )}
      <button
        onClick={actions.expandAll}
        title="Expand all"
        style={{
          background: "none",
          border: "none",
          color: "var(--vy-text-muted, #888)",
          cursor: "pointer",
          padding: "0 4px",
          fontSize: 11,
        }}
      >
        ⊞
      </button>
      <button
        onClick={actions.collapseAll}
        title="Collapse all"
        style={{
          background: "none",
          border: "none",
          color: "var(--vy-text-muted, #888)",
          cursor: "pointer",
          padding: "0 4px",
          fontSize: 11,
        }}
      >
        ⊟
      </button>
    </div>
  );
}
