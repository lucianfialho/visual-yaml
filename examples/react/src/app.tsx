import { useState, useCallback } from "react";
import type { YamlValue } from "@visual-yaml/react";
import {
  VisualYaml,
  TreeView,
  FormView,
  SearchBar,
  Breadcrumbs,
} from "@visual-yaml/react";

const SAMPLE_YAML: YamlValue = {
  name: "my-app",
  version: "1.0.0",
  services: {
    web: {
      image: "nginx:latest",
      ports: ["80:80", "443:443"],
      environment: {
        NODE_ENV: "production",
        DEBUG: false,
        MAX_CONNECTIONS: 100,
      },
      volumes: ["/data:/app/data", "/logs:/app/logs"],
    },
    api: {
      build: ".",
      ports: ["3000:3000"],
      depends_on: ["db", "redis"],
      environment: {
        DATABASE_URL: "postgres://localhost:5432/app",
        REDIS_URL: "redis://localhost:6379",
      },
    },
    db: {
      image: "postgres:16",
      volumes: ["pgdata:/var/lib/postgresql/data"],
      environment: {
        POSTGRES_DB: "app",
        POSTGRES_USER: "admin",
        POSTGRES_PASSWORD: "secret",
      },
    },
    redis: {
      image: "redis:7-alpine",
      ports: ["6379:6379"],
    },
  },
  volumes: {
    pgdata: null,
  },
};

const cssVars: Record<string, string> = {
  "--vy-bg": "#1e1e1e",
  "--vy-bg-panel": "#252526",
  "--vy-bg-hover": "#2a2d2e",
  "--vy-bg-selected": "#2a5a1e",
  "--vy-bg-selected-muted": "#2a2d2e",
  "--vy-bg-match": "#3a3520",
  "--vy-text": "#cccccc",
  "--vy-text-muted": "#888888",
  "--vy-text-dim": "#666666",
  "--vy-text-dimmer": "#555555",
  "--vy-border": "#333333",
  "--vy-input-bg": "#3c3c3c",
  "--vy-input-border": "#555555",
  "--vy-accent": "#007acc",
  "--vy-accent-muted": "#094771",
  "--vy-string": "#ce9178",
  "--vy-number": "#b5cea8",
  "--vy-boolean": "#569cd6",
  "--vy-comment": "#6a9955",
  "--vy-anchor": "#c586c0",
  "--vy-error": "#f44747",
  "--vy-font": "'Cascadia Code', 'Fira Code', 'JetBrains Mono', monospace",
};

export function App() {
  const [value, setValue] = useState<YamlValue>(SAMPLE_YAML);

  const handleChange = useCallback((newValue: YamlValue) => {
    setValue(newValue);
  }, []);

  return (
    <div
      style={
        {
          ...cssVars,
          height: "100vh",
          display: "flex",
          flexDirection: "column",
          backgroundColor: "#1e1e1e",
          color: "#ccc",
        } as React.CSSProperties
      }
    >
      {/* Header */}
      <div
        style={{
          padding: "12px 16px",
          borderBottom: "1px solid #333",
          display: "flex",
          alignItems: "center",
          gap: 12,
          backgroundColor: "#252526",
        }}
      >
        <span style={{ fontWeight: 600, fontSize: 14 }}>Visual YAML</span>
        <span style={{ color: "#888", fontSize: 12 }}>React Example</span>
      </div>

      {/* Main content */}
      <VisualYaml value={value} onChange={handleChange}>
        <div style={{ flex: 1, display: "flex", overflow: "hidden" }}>
          {/* Left panel: Tree */}
          <div
            style={{
              width: "50%",
              display: "flex",
              flexDirection: "column",
              borderRight: "1px solid #333",
            }}
          >
            <SearchBar />
            <Breadcrumbs />
            <div style={{ flex: 1, overflow: "auto" }}>
              <TreeView />
            </div>
          </div>

          {/* Right panel: Form */}
          <div
            style={{
              width: "50%",
              display: "flex",
              flexDirection: "column",
            }}
          >
            <div
              style={{
                padding: "6px 12px",
                borderBottom: "1px solid #333",
                backgroundColor: "#252526",
                fontSize: 12,
                color: "#888",
              }}
            >
              Properties
            </div>
            <div style={{ flex: 1, overflow: "auto" }}>
              <FormView />
            </div>
          </div>
        </div>
      </VisualYaml>
    </div>
  );
}
