import { useMemo } from "react";
import { computeDiff, type DiffEntry } from "@visual-yaml/core";
import { DIFF_COLORS, formatValue } from "@internal/ui";

function DiffRow({ entry }: { entry: DiffEntry }) {
  const colors = DIFF_COLORS[entry.type];

  return (
    <div
      style={{
        display: "flex",
        alignItems: "flex-start",
        padding: "3px 12px",
        borderBottom: "1px solid var(--vy-border-subtle, #2a2a2a)",
        backgroundColor: colors.bg,
        fontFamily: "var(--vy-font, monospace)",
        fontSize: 12,
        gap: 8,
      }}
    >
      <span
        style={{
          color: colors.label,
          fontWeight: 600,
          width: 14,
          flexShrink: 0,
          textAlign: "center",
        }}
      >
        {colors.marker}
      </span>
      <span
        style={{
          color: "var(--vy-text, #ccc)",
          flexShrink: 0,
          minWidth: 100,
        }}
      >
        {entry.path}
      </span>
      <span style={{ flex: 1, display: "flex", gap: 8, overflow: "hidden" }}>
        {entry.type === "changed" && (
          <>
            <span style={{ color: "#f48771", textDecoration: "line-through" }}>
              {formatValue(entry.oldValue)}
            </span>
            <span style={{ color: "var(--vy-text-dim, #666)" }}>&rarr;</span>
            <span style={{ color: "#4ec94e" }}>
              {formatValue(entry.newValue)}
            </span>
          </>
        )}
        {entry.type === "added" && (
          <span style={{ color: "#4ec94e" }}>
            {formatValue(entry.newValue)}
          </span>
        )}
        {entry.type === "removed" && (
          <span style={{ color: "#f48771", textDecoration: "line-through" }}>
            {formatValue(entry.oldValue)}
          </span>
        )}
      </span>
    </div>
  );
}

export interface DiffViewProps {
  originalYaml: unknown;
  currentYaml: unknown;
  className?: string;
}

export function DiffView({
  originalYaml,
  currentYaml,
  className,
}: DiffViewProps) {
  const entries = useMemo(
    () => computeDiff(originalYaml as never, currentYaml as never),
    [originalYaml, currentYaml],
  );

  const added = entries.filter((e) => e.type === "added").length;
  const removed = entries.filter((e) => e.type === "removed").length;
  const changed = entries.filter((e) => e.type === "changed").length;

  return (
    <div
      className={className}
      style={{
        backgroundColor: "var(--vy-bg, #1e1e1e)",
        color: "var(--vy-text, #ccc)",
        overflow: "auto",
        height: "100%",
        display: "flex",
        flexDirection: "column",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 12,
          padding: "6px 12px",
          borderBottom: "1px solid var(--vy-border, #333)",
          backgroundColor: "var(--vy-bg-panel, #252526)",
          fontFamily: "var(--vy-font, monospace)",
          fontSize: 12,
          flexShrink: 0,
        }}
      >
        <span style={{ color: "var(--vy-text-muted, #999)" }}>
          {entries.length === 0 ? "No changes" : `${entries.length} changes`}
        </span>
        {added > 0 && <span style={{ color: "#4ec94e" }}>+{added} added</span>}
        {removed > 0 && (
          <span style={{ color: "#f48771" }}>-{removed} removed</span>
        )}
        {changed > 0 && (
          <span style={{ color: "#dcdcaa" }}>~{changed} modified</span>
        )}
      </div>
      <div style={{ flex: 1, overflow: "auto" }}>
        {entries.length === 0 ? (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              height: "100%",
              color: "var(--vy-text-dimmer, #555)",
              fontFamily: "var(--vy-font, monospace)",
              fontSize: 13,
            }}
          >
            No differences detected
          </div>
        ) : (
          entries.map((entry, i) => <DiffRow key={i} entry={entry} />)
        )}
      </div>
    </div>
  );
}
