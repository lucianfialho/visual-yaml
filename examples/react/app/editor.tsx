"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import type { YamlValue, YamlSchema } from "@visual-yaml/core";
import { resolveSchema } from "@visual-yaml/core";
import { YamlEditor, DiffView } from "@visual-yaml/react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  FolderOpen,
  ClipboardPaste,
  Download,
  Copy,
  Settings,
  PanelLeftClose,
  PanelLeft,
  X,
} from "lucide-react";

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

export function Editor({
  defaultSidebarOpen,
}: {
  defaultSidebarOpen: boolean;
}) {
  const [activeSample, setActiveSample] = useState(samples[0].filename);
  const [yamlValue, setYamlValue] = useState<YamlValue>(samples[0].data);
  const [viewMode, setViewMode] = useState<ViewMode>("tree");
  const [schema, setSchema] = useState<YamlSchema | null>(null);
  const [filename, setFilename] = useState(samples[0].filename);
  const [originalYaml, setOriginalYaml] = useState<YamlValue>(samples[0].data);
  const [isDragOver, setIsDragOver] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(defaultSidebarOpen);
  const [treeShowValues, setTreeShowValues] = useState(false);
  const [treeShowCounts, setTreeShowCounts] = useState(false);
  const [editorShowDescriptions, setEditorShowDescriptions] = useState(false);
  const [editorShowCounts, setEditorShowCounts] = useState(false);
  const [rawText, setRawText] = useState(
    JSON.stringify(samples[0].data, null, 2),
  );
  const [rawError, setRawError] = useState<string | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [pasteDialogOpen, setPasteDialogOpen] = useState(false);
  const [pasteText, setPasteText] = useState("");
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

  const handleSampleChange = useCallback((fname: string) => {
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
  }, []);

  const handlePaste = useCallback(async () => {
    try {
      const text = await navigator.clipboard.readText();
      loadYaml(text, "pasted.yaml");
    } catch {
      setPasteText("");
      setPasteDialogOpen(true);
    }
  }, [loadYaml]);

  const handlePasteSubmit = useCallback(() => {
    if (pasteText.trim()) {
      loadYaml(pasteText, "pasted.yaml");
    }
    setPasteDialogOpen(false);
    setPasteText("");
  }, [pasteText, loadYaml]);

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
    } catch {
      // clipboard API may not be available
    }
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
    function handleDragOver(e: DragEvent) {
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
    el.addEventListener("dragover", handleDragOver);
    el.addEventListener("dragleave", handleDragLeave);
    el.addEventListener("drop", handleDrop);
    return () => {
      el.removeEventListener("dragover", handleDragOver);
      el.removeEventListener("dragleave", handleDragLeave);
      el.removeEventListener("drop", handleDrop);
    };
  }, [loadYaml]);

  return (
    <div ref={dropRef} className="flex flex-col h-screen relative">
      {isDragOver && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 pointer-events-none">
          <div className="border-2 border-dashed border-primary rounded-lg p-8">
            <span className="text-foreground text-lg font-mono">
              Drop YAML file here
            </span>
          </div>
        </div>
      )}

      {parseError && (
        <div className="flex items-center justify-between px-3 py-1.5 text-xs bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-400 border-b border-border shrink-0">
          <span>{parseError}</span>
          <button onClick={() => setParseError(null)}>
            <X className="h-3 w-3" />
          </button>
        </div>
      )}

      {/* Toolbar */}
      <div className="flex items-center gap-2 px-4 h-11 border-b border-border bg-background shrink-0">
        <Button
          variant="ghost"
          size="icon"
          className="hidden md:inline-flex h-7 w-7"
          onClick={() => setSidebarOpen((v) => !v)}
          title={sidebarOpen ? "Hide sidebar" : "Show sidebar"}
        >
          {sidebarOpen ? (
            <PanelLeftClose className="h-3.5 w-3.5" />
          ) : (
            <PanelLeft className="h-3.5 w-3.5" />
          )}
        </Button>
        <Select value={activeSample} onValueChange={handleSampleChange}>
          <SelectTrigger size="sm" className="text-xs">
            <span data-slot="select-value">
              {samples.find((s) => s.filename === activeSample)?.name ??
                samples[0].name}
            </span>
          </SelectTrigger>
          <SelectContent position="popper">
            {samples.map((s) => (
              <SelectItem key={s.filename} value={s.filename}>
                {s.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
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
          className="hidden"
        />
        <div className="hidden md:flex items-center gap-2">
          <div className="w-px h-5 bg-border" />
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={() => fileInputRef.current?.click()}
            title="Open file"
          >
            <FolderOpen className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={handlePaste}
            title="Paste YAML"
          >
            <ClipboardPaste className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={handleDownload}
            title="Download"
          >
            <Download className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={handleCopyYaml}
            title="Copy YAML"
          >
            <Copy className="h-3.5 w-3.5" />
          </Button>
        </div>
        <ToggleGroup
          type="single"
          value={viewMode}
          onValueChange={(v) => {
            if (v) setViewMode(v as ViewMode);
          }}
          variant="outline"
          size="sm"
          className="ml-auto"
        >
          {VIEW_MODES.map((m) => (
            <ToggleGroupItem key={m.id} value={m.id} className="text-xs px-3">
              {m.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <Dialog>
          <DialogTrigger asChild>
            <Button variant="ghost" size="icon" className="h-7 w-7">
              <Settings className="h-3.5 w-3.5" />
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-sm">
            <DialogHeader>
              <DialogTitle>Settings</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <h4 className="text-sm font-medium mb-2">Tree</h4>
                <div className="space-y-2 pl-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="tree-values">Values</Label>
                    <Switch
                      id="tree-values"
                      checked={treeShowValues}
                      onCheckedChange={setTreeShowValues}
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <Label htmlFor="tree-counts">Property counts</Label>
                    <Switch
                      id="tree-counts"
                      checked={treeShowCounts}
                      onCheckedChange={setTreeShowCounts}
                    />
                  </div>
                </div>
              </div>
              <div>
                <h4 className="text-sm font-medium mb-2">Editor</h4>
                <div className="space-y-2 pl-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="editor-descriptions">Descriptions</Label>
                    <Switch
                      id="editor-descriptions"
                      checked={editorShowDescriptions}
                      onCheckedChange={setEditorShowDescriptions}
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <Label htmlFor="editor-counts">Property counts</Label>
                    <Switch
                      id="editor-counts"
                      checked={editorShowCounts}
                      onCheckedChange={setEditorShowCounts}
                    />
                  </div>
                </div>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Editor */}
      <div className="flex-1 min-h-0">
        {viewMode === "raw" ? (
          <div className="flex flex-col h-full bg-background">
            {rawError && (
              <div className="px-3 py-1.5 text-xs bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-400 border-b border-border shrink-0">
                {rawError}
              </div>
            )}
            <textarea
              value={rawText}
              onChange={(e) => handleRawChange(e.target.value)}
              spellCheck={false}
              className="flex-1 w-full bg-transparent text-foreground font-mono text-sm p-4 resize-none outline-none border-none leading-relaxed"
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
                "--vy-bg": "var(--background)",
                "--vy-bg-panel": "var(--background)",
                "--vy-bg-hover": "var(--accent)",
                "--vy-bg-selected": "var(--primary)",
                "--vy-bg-selected-muted": "var(--accent)",
                "--vy-text-selected": "var(--primary-foreground)",
                "--vy-border": "var(--border)",
                "--vy-border-subtle": "var(--border)",
                "--vy-text": "var(--foreground)",
                "--vy-text-muted": "var(--muted-foreground)",
                "--vy-text-dim": "var(--muted-foreground)",
                "--vy-text-dimmer": "var(--muted-foreground)",
                "--vy-input-bg": "var(--input)",
                "--vy-input-border": "var(--border)",
                "--vy-accent": "var(--primary)",
                "--vy-accent-muted": "var(--accent)",
                "--vy-font": "var(--font-mono)",
              } as React.CSSProperties
            }
          />
        )}
      </div>

      <Dialog open={pasteDialogOpen} onOpenChange={setPasteDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Paste YAML</DialogTitle>
          </DialogHeader>
          <textarea
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            placeholder="Paste your YAML here..."
            spellCheck={false}
            className="min-h-[200px] w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm font-mono resize-none outline-none"
          />
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="ghost">Cancel</Button>
            </DialogClose>
            <Button onClick={handlePasteSubmit}>Load</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
