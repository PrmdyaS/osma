import {
  createRootRoute,
  HeadContent,
  Outlet,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, useState } from "react";
import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/plus-jakarta-sans";
import { THEME_SCRIPT } from "@/components/theme-toggle";
import styles from "../styles.css?url";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "POSPERAM · OSMA" },
      { name: "robots", content: "noindex" },
    ],
    scripts: [{ children: THEME_SCRIPT }],
    links: [
      { rel: "stylesheet", href: styles },
      { rel: "icon", href: "/osma-mark.png" },
    ],
  }),
  component: Root,
  errorComponent: ({ error }) => (
    <Document>
      <p className="center error">
        {error instanceof Error ? error.message : "Something went wrong"}
      </p>
    </Document>
  ),
  notFoundComponent: () => <p className="center">Page not found</p>,
});

function Document({ children }: { children: React.ReactNode }) {
  return (
    // The theme script sets data-theme before React takes over
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function Root() {
  // Lets tests (and fast fingers) wait until the page is interactive
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  return (
    <Document>
      <div data-ready={ready || undefined}>
        <Outlet />
      </div>
    </Document>
  );
}
