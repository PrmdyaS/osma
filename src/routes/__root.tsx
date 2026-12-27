import {
  createRootRoute,
  HeadContent,
  Outlet,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, useState } from "react";
import styles from "../styles.css?url";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "POSPERAM · OSMA" },
      { name: "robots", content: "noindex" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: "https://api.fontshare.com/v2/css?f[]=satoshi@400,500,700&display=swap",
      },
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
    <html lang="en">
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
