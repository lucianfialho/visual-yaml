import type { Metadata } from "next";
import "./globals.css";

const SITE_URL = "https://visual-yaml.dev";
const TITLE = "visual-yaml | The Visual YAML Editor";
const DESCRIPTION =
  "The visual YAML editor. Schema-aware, embeddable, extensible. Tree view, form view, diff view, and more.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: TITLE,
    template: "%s | visual-yaml",
  },
  description: DESCRIPTION,
  keywords: [
    "yaml editor",
    "visual yaml",
    "yaml viewer",
    "yaml formatter",
    "yaml validator",
    "yaml schema",
    "yaml diff",
    "yaml tree view",
    "yaml form editor",
    "react yaml editor",
    "github actions yaml",
    "docker compose editor",
    "kubernetes yaml editor",
  ],
  authors: [{ name: "Lucian Fialho" }],
  openGraph: {
    type: "website",
    locale: "en_US",
    url: SITE_URL,
    siteName: "visual-yaml",
    title: TITLE,
    description: DESCRIPTION,
    images: [
      {
        url: "/og",
        width: 1200,
        height: 630,
        alt: "visual-yaml - The Visual YAML Editor",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: ["/og"],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark h-full">
      <body className="h-full">{children}</body>
    </html>
  );
}
