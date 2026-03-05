import type { YamlValue, YamlSchema, YamlSchemaProperty } from "./types";

const schemaCache = new Map<string, YamlSchema>();

/**
 * Well-known YAML filenames and their JSON Schema URLs.
 */
const KNOWN_SCHEMAS: Record<string, string> = {
  ".github/workflows/*.yml":
    "https://json.schemastore.org/github-workflow.json",
  ".github/workflows/*.yaml":
    "https://json.schemastore.org/github-workflow.json",
  ".github/actions/*/action.yml":
    "https://json.schemastore.org/github-action.json",
  ".github/actions/*/action.yaml":
    "https://json.schemastore.org/github-action.json",
  "docker-compose.yml":
    "https://json.schemastore.org/docker-compose.json",
  "docker-compose.yaml":
    "https://json.schemastore.org/docker-compose.json",
  ".gitlab-ci.yml":
    "https://json.schemastore.org/gitlab-ci.json",
  "mkdocs.yml":
    "https://json.schemastore.org/mkdocs-1.0.json",
  ".pre-commit-config.yaml":
    "https://json.schemastore.org/pre-commit-config.json",
  "pubspec.yaml":
    "https://json.schemastore.org/pubspec.json",
  ".eslintrc.yml":
    "https://json.schemastore.org/eslintrc.json",
  ".eslintrc.yaml":
    "https://json.schemastore.org/eslintrc.json",
  "ansible-playbook.yml":
    "https://json.schemastore.org/ansible-playbook.json",
  ".travis.yml":
    "https://json.schemastore.org/travis.json",
  "appveyor.yml":
    "https://json.schemastore.org/appveyor.json",
  ".clang-format":
    "https://json.schemastore.org/clang-format.json",
  "cloudbuild.yaml":
    "https://json.schemastore.org/cloudbuild.json",
  "serverless.yml":
    "https://json.schemastore.org/serverlessframework.json",
  "serverless.yaml":
    "https://json.schemastore.org/serverlessframework.json",
  "pnpm-workspace.yaml":
    "https://json.schemastore.org/pnpm-workspace.json",
};

function matchFilename(filename: string): string | null {
  // Direct match
  if (KNOWN_SCHEMAS[filename]) return KNOWN_SCHEMAS[filename];

  // Try basename
  const basename = filename.split("/").pop() ?? filename;
  if (KNOWN_SCHEMAS[basename]) return KNOWN_SCHEMAS[basename];

  // Glob patterns for workflows etc.
  for (const [pattern, url] of Object.entries(KNOWN_SCHEMAS)) {
    if (pattern.includes("*")) {
      const regex = new RegExp(
        "^" + pattern.replace(/\*/g, "[^/]+").replace(/\//g, "\\/") + "$",
      );
      if (regex.test(filename) || regex.test(basename)) return url;
    }
  }

  return null;
}

export async function resolveSchema(
  value: YamlValue,
  filename: string,
): Promise<YamlSchema | null> {
  // Check if value has a $schema key
  if (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    "$schema" in value &&
    typeof value.$schema === "string"
  ) {
    return fetchSchema(value.$schema);
  }

  const schemaUrl = matchFilename(filename);
  if (schemaUrl) return fetchSchema(schemaUrl);

  return null;
}

async function fetchSchema(url: string): Promise<YamlSchema | null> {
  if (schemaCache.has(url)) return schemaCache.get(url)!;

  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    const schema = (await response.json()) as YamlSchema;
    schemaCache.set(url, schema);
    return schema;
  } catch {
    return null;
  }
}

export function clearSchemaCache(): void {
  schemaCache.clear();
}

export function getPropertySchema(
  schema: YamlSchema,
  path: string,
  rootSchema?: YamlSchemaProperty,
): YamlSchemaProperty | undefined {
  const root = rootSchema ?? schema;
  const segments = path.split("/").filter(Boolean);
  let current: YamlSchemaProperty | undefined = root;

  for (const segment of segments) {
    if (!current) return undefined;

    const resolved = resolveRef(current, root);
    if (!resolved) return undefined;

    // Object properties
    if (resolved.properties?.[segment]) {
      current = resolved.properties[segment];
      continue;
    }

    // Pattern properties
    if (resolved.patternProperties) {
      for (const [pattern, schema] of Object.entries(
        resolved.patternProperties,
      )) {
        if (new RegExp(pattern).test(segment)) {
          current = schema;
          break;
        }
      }
      if (current !== resolved) continue;
    }

    // Additional properties
    if (typeof resolved.additionalProperties === "object") {
      current = resolved.additionalProperties;
      continue;
    }

    // Array items
    if (resolved.items) {
      if (Array.isArray(resolved.items)) {
        const idx = parseInt(segment, 10);
        current = resolved.items[idx] ?? undefined;
      } else {
        current = resolved.items;
      }
      continue;
    }

    return undefined;
  }

  return current ? resolveRef(current, root) : undefined;
}

export function resolveRef(
  schema: YamlSchemaProperty,
  rootSchema: YamlSchemaProperty,
): YamlSchemaProperty | undefined {
  if (!schema.$ref) return schema;

  const ref = schema.$ref;
  if (!ref.startsWith("#/")) return undefined;

  const segments = ref.slice(2).split("/");
  let current: unknown = rootSchema;

  for (const seg of segments) {
    if (current === null || typeof current !== "object") return undefined;
    current = (current as Record<string, unknown>)[seg];
  }

  if (current === null || typeof current !== "object") return undefined;
  return current as YamlSchemaProperty;
}
