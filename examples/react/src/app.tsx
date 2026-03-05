import { useState, useCallback, useEffect, useRef } from "react";
import type { YamlValue, YamlSchema } from "@visual-yaml/react";
import { YamlEditor, DiffView } from "@visual-yaml/react";
import { resolveSchema } from "@visual-yaml/core";

type ViewMode = "tree" | "diff" | "raw";

const VIEW_MODES: { id: ViewMode; label: string }[] = [
  { id: "tree", label: "Tree" },
  { id: "raw", label: "Raw" },
];

const samples: { name: string; filename: string; data: YamlValue }[] = [
  {
    name: "Docker Compose",
    filename: "docker-compose.yml",
    data: {
      version: "3.8",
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
          depends_on: ["api"],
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
    },
  },
  {
    name: "GitHub Actions",
    filename: ".github/workflows/ci.yml",
    data: {
      name: "CI",
      on: {
        push: { branches: ["main"] },
        pull_request: { branches: ["main"] },
      },
      jobs: {
        test: {
          "runs-on": "ubuntu-latest",
          strategy: {
            matrix: {
              "node-version": ["18.x", "20.x", "22.x"],
            },
          },
          steps: [
            { uses: "actions/checkout@v4" },
            {
              name: "Setup Node.js",
              uses: "actions/setup-node@v4",
              with: { "node-version": "${{ matrix.node-version }}" },
            },
            { run: "npm ci" },
            { run: "npm test" },
            { run: "npm run build" },
          ],
        },
        lint: {
          "runs-on": "ubuntu-latest",
          steps: [
            { uses: "actions/checkout@v4" },
            {
              name: "Setup Node.js",
              uses: "actions/setup-node@v4",
              with: { "node-version": "20.x" },
            },
            { run: "npm ci" },
            { run: "npm run lint" },
          ],
        },
      },
    },
  },
  {
    name: "Kubernetes Deployment",
    filename: "deployment.yaml",
    data: {
      apiVersion: "apps/v1",
      kind: "Deployment",
      metadata: {
        name: "my-app",
        labels: { app: "my-app", version: "v1" },
      },
      spec: {
        replicas: 3,
        selector: {
          matchLabels: { app: "my-app" },
        },
        template: {
          metadata: {
            labels: { app: "my-app", version: "v1" },
          },
          spec: {
            containers: [
              {
                name: "app",
                image: "my-app:latest",
                ports: [{ containerPort: 8080 }],
                env: [
                  { name: "NODE_ENV", value: "production" },
                  {
                    name: "DATABASE_URL",
                    valueFrom: {
                      secretKeyRef: { name: "db-secret", key: "url" },
                    },
                  },
                ],
                resources: {
                  requests: { cpu: "100m", memory: "128Mi" },
                  limits: { cpu: "500m", memory: "512Mi" },
                },
                livenessProbe: {
                  httpGet: { path: "/health", port: 8080 },
                  initialDelaySeconds: 15,
                  periodSeconds: 10,
                },
              },
            ],
          },
        },
      },
    },
  },
];

export function App() {
  const [activeSample, setActiveSample] = useState(samples[0].filename);
  const [yamlValue, setYamlValue] = useState<YamlValue>(samples[0].data);
  const [viewMode, setViewMode] = useState<ViewMode>("tree");
  const [schema, setSchema] = useState<YamlSchema | null>(null);
  const [filename, setFilename] = useState(samples[0].filename);
  const [originalYaml, setOriginalYaml] = useState<YamlValue>(samples[0].data);
  const [isDragOver, setIsDragOver] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [treeShowValues, setTreeShowValues] = useState(false);
  const [treeShowCounts, setTreeShowCounts] = useState(false);
  const [editorShowDescriptions, setEditorShowDescriptions] = useState(false);
  const [editorShowCounts, setEditorShowCounts] = useState(false);
  const [rawText, setRawText] = useState(
    JSON.stringify(samples[0].data, null, 2),
  );
  const [rawError, setRawError] = useState<string | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const dropRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;
    resolveSchema(yamlValue, filename).then((s) => {
      if (!cancelled) setSchema(s);
    });
    return () => {
      cancelled = true;
    };
  }, [filename, yamlValue]);

  const loadYaml = useCallback((text: string, fname: string) => {
    try {
      const parsed = JSON.parse(text);
      setYamlValue(parsed);
      setOriginalYaml(structuredClone(parsed));
      setFilename(fname);
      setActiveSample(fname);
      setSchema(null);
      setRawText(JSON.stringify(parsed, null, 2));
      setRawError(null);
      setParseError(null);
    } catch {
      setParseError("Invalid YAML/JSON");
    }
  }, []);

  const handleSampleChange = useCallback(
    (e: React.ChangeEvent<HTMLSelectElement>) => {
      const fname = e.target.value;
      const sample = samples.find((s) => s.filename === fname);
      if (sample) {
        setActiveSample(fname);
        setFilename(fname);
        setYamlValue(sample.data);
        setOriginalYaml(structuredClone(sample.data));
        setSchema(null);
        setRawText(JSON.stringify(sample.data, null, 2));
        setRawError(null);
      }
    },
    [],
  );

  const handleDownload = useCallback(() => {
    const text = JSON.stringify(yamlValue, null, 2);
    const blob = new Blob([text], { type: "application/x-yaml" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }, [yamlValue, filename]);

  const handleCopyYaml = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(yamlValue, null, 2));
    } catch {}
  }, [yamlValue]);

  const handleRawChange = useCallback((newText: string) => {
    setRawText(newText);
    try {
      const parsed = JSON.parse(newText);
      setRawError(null);
      setYamlValue(parsed);
    } catch (e) {
      setRawError(e instanceof Error ? e.message : "Invalid JSON");
    }
  }, []);

  useEffect(() => {
    const el = dropRef.current;
    if (!el) return;
    function handleDragOverEvt(e: DragEvent) {
      if (!e.dataTransfer?.types.includes("Files")) return;
      e.preventDefault();
      setIsDragOver(true);
    }
    function handleDragLeave(e: DragEvent) {
      if (!e.dataTransfer?.types.includes("Files")) return;
      e.preventDefault();
      if (e.relatedTarget === null || !el!.contains(e.relatedTarget as Node))
        setIsDragOver(false);
    }
    function handleDrop(e: DragEvent) {
      if (!e.dataTransfer?.types.includes("Files")) return;
      e.preventDefault();
      setIsDragOver(false);
      const file = e.dataTransfer?.files[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === "string")
            loadYaml(reader.result, file.name);
        };
        reader.readAsText(file);
      }
    }
    el.addEventListener("dragover", handleDragOverEvt);
    el.addEventListener("dragleave", handleDragLeave);
    el.addEventListener("drop", handleDrop);
    return () => {
      el.removeEventListener("dragover", handleDragOverEvt);
      el.removeEventListener("dragleave", handleDragLeave);
      el.removeEventListener("drop", handleDrop);
    };
  }, [loadYaml]);

  const toolbarBtnStyle: React.CSSProperties = {
    background: "none",
    border: "none",
    color: "#888",
    cursor: "pointer",
    padding: "4px 8px",
    fontSize: 12,
    fontFamily: "var(--vy-font, monospace)",
  };

  return (
    <div
      ref={dropRef}
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100vh",
        position: "relative",
        backgroundColor: "#1e1e1e",
        color: "#ccc",
        fontFamily: "system-ui, -apple-system, sans-serif",
      }}
    >
      {isDragOver && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            zIndex: 50,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: "rgba(0,0,0,0.6)",
            pointerEvents: "none",
          }}
        >
          <div
            style={{
              border: "2px dashed #007acc",
              borderRadius: 8,
              padding: "24px 32px",
            }}
          >
            <span
              style={{ color: "#ccc", fontSize: 16, fontFamily: "monospace" }}
            >
              Drop YAML file here
            </span>
          </div>
        </div>
      )}

      {parseError && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "4px 12px",
            fontSize: 12,
            backgroundColor: "#4a1e1e",
            color: "#f44747",
            borderBottom: "1px solid #333",
            flexShrink: 0,
          }}
        >
          <span>{parseError}</span>
          <button
            onClick={() => setParseError(null)}
            style={{ ...toolbarBtnStyle, color: "#f44747" }}
          >
            ✕
          </button>
        </div>
      )}

      {/* Toolbar */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          padding: "0 12px",
          height: 40,
          borderBottom: "1px solid #333",
          backgroundColor: "#252526",
          flexShrink: 0,
        }}
      >
        <button
          onClick={() => setSidebarOpen((v) => !v)}
          style={toolbarBtnStyle}
          title={sidebarOpen ? "Hide sidebar" : "Show sidebar"}
        >
          {sidebarOpen ? "◧" : "◨"}
        </button>
        <select
          value={activeSample}
          onChange={handleSampleChange}
          style={{
            background: "#3c3c3c",
            border: "1px solid #555",
            borderRadius: 3,
            color: "#ccc",
            padding: "3px 8px",
            fontSize: 12,
            fontFamily: "monospace",
            cursor: "pointer",
          }}
        >
          {samples.map((s) => (
            <option key={s.filename} value={s.filename}>
              {s.name}
            </option>
          ))}
        </select>

        <div style={{ width: 1, height: 20, backgroundColor: "#555" }} />

        <input
          ref={fileInputRef}
          type="file"
          accept=".yml,.yaml,.json"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              const reader = new FileReader();
              reader.onload = () => {
                if (typeof reader.result === "string")
                  loadYaml(reader.result, file.name);
              };
              reader.readAsText(file);
            }
            e.target.value = "";
          }}
          style={{ display: "none" }}
        />
        <button
          onClick={() => fileInputRef.current?.click()}
          style={toolbarBtnStyle}
          title="Open file"
        >
          Open
        </button>
        <button
          onClick={handleDownload}
          style={toolbarBtnStyle}
          title="Download"
        >
          Download
        </button>
        <button onClick={handleCopyYaml} style={toolbarBtnStyle} title="Copy">
          Copy
        </button>

        {/* View mode toggle */}
        <div
          style={{
            marginLeft: "auto",
            display: "flex",
            border: "1px solid #555",
            borderRadius: 3,
            overflow: "hidden",
          }}
        >
          {VIEW_MODES.map((m) => (
            <button
              key={m.id}
              onClick={() => setViewMode(m.id)}
              style={{
                ...toolbarBtnStyle,
                backgroundColor: viewMode === m.id ? "#094771" : "transparent",
                color: viewMode === m.id ? "#ccc" : "#888",
                borderRadius: 0,
              }}
            >
              {m.label}
            </button>
          ))}
        </div>

        {/* Settings */}
        <details style={{ position: "relative" }}>
          <summary
            style={{
              cursor: "pointer",
              color: "#888",
              fontSize: 12,
              listStyle: "none",
              padding: "4px 8px",
            }}
          >
            ⚙
          </summary>
          <div
            style={{
              position: "absolute",
              right: 0,
              top: "calc(100% + 4px)",
              backgroundColor: "#252526",
              border: "1px solid #454545",
              borderRadius: 4,
              padding: 12,
              zIndex: 100,
              minWidth: 200,
              boxShadow: "0 4px 12px rgba(0,0,0,0.5)",
            }}
          >
            <div
              style={{
                fontSize: 12,
                fontWeight: 600,
                marginBottom: 8,
                color: "#ccc",
              }}
            >
              Settings
            </div>
            <div style={{ fontSize: 11, color: "#aaa", marginBottom: 4 }}>
              Tree
            </div>
            <label
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                fontSize: 11,
                color: "#ccc",
                marginBottom: 4,
                cursor: "pointer",
              }}
            >
              <input
                type="checkbox"
                checked={treeShowValues}
                onChange={(e) => setTreeShowValues(e.target.checked)}
              />
              Values
            </label>
            <label
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                fontSize: 11,
                color: "#ccc",
                marginBottom: 8,
                cursor: "pointer",
              }}
            >
              <input
                type="checkbox"
                checked={treeShowCounts}
                onChange={(e) => setTreeShowCounts(e.target.checked)}
              />
              Property counts
            </label>
            <div style={{ fontSize: 11, color: "#aaa", marginBottom: 4 }}>
              Editor
            </div>
            <label
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                fontSize: 11,
                color: "#ccc",
                marginBottom: 4,
                cursor: "pointer",
              }}
            >
              <input
                type="checkbox"
                checked={editorShowDescriptions}
                onChange={(e) => setEditorShowDescriptions(e.target.checked)}
              />
              Descriptions
            </label>
            <label
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                fontSize: 11,
                color: "#ccc",
                cursor: "pointer",
              }}
            >
              <input
                type="checkbox"
                checked={editorShowCounts}
                onChange={(e) => setEditorShowCounts(e.target.checked)}
              />
              Property counts
            </label>
          </div>
        </details>
      </div>

      {/* Editor */}
      <div style={{ flex: 1, minHeight: 0 }}>
        {viewMode === "raw" ? (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              height: "100%",
              backgroundColor: "#1e1e1e",
            }}
          >
            {rawError && (
              <div
                style={{
                  padding: "4px 12px",
                  fontSize: 12,
                  backgroundColor: "#4a1e1e",
                  color: "#f44747",
                  borderBottom: "1px solid #333",
                  flexShrink: 0,
                }}
              >
                {rawError}
              </div>
            )}
            <textarea
              value={rawText}
              onChange={(e) => handleRawChange(e.target.value)}
              spellCheck={false}
              style={{
                flex: 1,
                width: "100%",
                backgroundColor: "transparent",
                color: "#ccc",
                fontFamily: "monospace",
                fontSize: 13,
                padding: 16,
                resize: "none",
                outline: "none",
                border: "none",
                lineHeight: 1.6,
              }}
            />
          </div>
        ) : viewMode === "diff" ? (
          <DiffView originalYaml={originalYaml} currentYaml={yamlValue} />
        ) : (
          <YamlEditor
            value={yamlValue}
            onChange={setYamlValue}
            schema={schema}
            treeShowValues={treeShowValues}
            treeShowCounts={treeShowCounts}
            editorShowDescriptions={editorShowDescriptions}
            editorShowCounts={editorShowCounts}
            sidebarOpen={sidebarOpen}
            style={
              {
                "--vy-bg": "#1e1e1e",
                "--vy-bg-panel": "#252526",
                "--vy-bg-hover": "#2a2d2e",
                "--vy-bg-selected": "#2a5a1e",
                "--vy-bg-selected-muted": "#2a2d2e",
                "--vy-text": "#cccccc",
                "--vy-text-muted": "#888888",
                "--vy-text-dim": "#666666",
                "--vy-border": "#333333",
                "--vy-input-bg": "#3c3c3c",
                "--vy-input-border": "#555555",
                "--vy-accent": "#007acc",
                "--vy-accent-muted": "#094771",
                "--vy-font":
                  "'Cascadia Code', 'Fira Code', 'JetBrains Mono', monospace",
              } as React.CSSProperties
            }
          />
        )}
      </div>
    </div>
  );
}
