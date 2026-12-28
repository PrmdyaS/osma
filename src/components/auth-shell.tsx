import type { ReactNode } from "react";
import { CupArt } from "./cup-art";
import { ThemeToggle } from "./theme-toggle";

/** Sign in and first-time setup share this: the brand on one side, the form on the other. */
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <main className="auth">
      <section className="auth-brand">
        <div className="auth-name">
          <img alt="" src="/osma-mark.png" />
          OSMA
        </div>
        <p className="auth-line">Small cups, golden blooms.</p>
        <div className="auth-cups">
          <CupArt colour="#e7c28c" />
          <CupArt colour="#f6ac3d" />
          <CupArt colour="#b9774a" />
        </div>
      </section>
      <ThemeToggle className="auth-theme" />
      <div className="auth-form">{children}</div>
    </main>
  );
}
