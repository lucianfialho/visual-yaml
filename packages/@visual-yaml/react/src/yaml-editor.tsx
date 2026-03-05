import {} from "react";
import type { ReactNode } from "react";
import type { YamlValue, YamlSchema } from "@visual-yaml/core";
import { VisualYaml } from "./visual-yaml";
import { TreeView } from "./tree-view";
import { SearchBar } from "./search-bar";
import { Breadcrumbs } from "./breadcrumbs";
import { DEFAULT_CSS_VARS } from "@internal/ui";

export interface YamlEditorProps {
  value: YamlValue;
  onChange?: (value: YamlValue) => void;
  schema?: YamlSchema | null;
  showSearch?: boolean;
  showBreadcrumbs?: boolean;
  className?: string;
  style?: React.CSSProperties;
  children?: ReactNode;
}

export function YamlEditor({
  value,
  onChange,
  schema,
  showSearch = true,
  showBreadcrumbs = true,
  className,
  style,
  children,
}: YamlEditorProps) {
  const cssVarStyle: Record<string, string> = {};
  for (const [key, val] of Object.entries(DEFAULT_CSS_VARS)) {
    cssVarStyle[key] = val;
  }

  return (
    <VisualYaml value={value} onChange={onChange} schema={schema}>
      <div
        className={className}
        style={{
          ...cssVarStyle,
          display: "flex",
          flexDirection: "column",
          height: "100%",
          backgroundColor: "var(--vy-bg, #1e1e1e)",
          color: "var(--vy-text, #ccc)",
          ...style,
        }}
      >
        {showSearch && <SearchBar />}
        {showBreadcrumbs && <Breadcrumbs />}
        {children ?? (
          <div style={{ flex: 1, overflow: "auto" }}>
            <TreeView />
          </div>
        )}
      </div>
    </VisualYaml>
  );
}
