# visual-yaml

The visual YAML editor. Schema-aware, embeddable, extensible.

Inspired by [visual-json](https://github.com/vercel-labs/visual-json).

## Packages

<table>
  <thead>
    <tr>
      <th>Package</th>
      <th>Description</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><a href="packages/@visual-yaml/core"><code>@visual-yaml/core</code></a></td>
      <td>Headless tree model, operations, and schema types</td>
    </tr>
    <tr>
      <td><a href="packages/@visual-yaml/react"><code>@visual-yaml/react</code></a></td>
      <td>React UI components (TreeView, FormView, DiffView, and more)</td>
    </tr>
    <tr>
      <td><a href="packages/@visual-yaml/vue"><code>@visual-yaml/vue</code></a></td>
      <td>Vue UI components (coming soon)</td>
    </tr>
  </tbody>
</table>

## Features

- Full YAML support — comments, anchors & aliases, scalar styles, collection styles
- Tree + Form split-panel editor with resizable sidebar
- Drag-and-drop reordering
- Search across keys, values, and comments
- Structural diff view
- Undo / redo history
- JSON Schema validation and auto-detection (GitHub Actions, Docker Compose, GitLab CI, Kubernetes, and more)
- Dark mode out of the box

## Development

```bash
pnpm install
pnpm build
pnpm dev
```

## License

Apache-2.0
