import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";

const KEY = "posperam-theme";

/** Runs before the page paints: the saved choice, or else the device setting. */
export const THEME_SCRIPT = `(function(){var t;try{t=localStorage.getItem("${KEY}")}catch(e){}if(t!=="light"&&t!=="dark"){t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}document.documentElement.dataset.theme=t})()`;

export function ThemeToggle({ className }: { className?: string }) {
  const [dark, setDark] = useState(false);
  useEffect(
    () => setDark(document.documentElement.dataset.theme === "dark"),
    []
  );

  const toggle = () => {
    const theme = dark ? "light" : "dark";
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem(KEY, theme);
    } catch {
      // Private windows may refuse storage; the choice then lasts until reload
    }
    setDark(!dark);
  };
  const Icon = dark ? Sun : Moon;

  return (
    <button className={className} onClick={toggle} type="button">
      <Icon aria-hidden="true" size={20} />
      <span>{dark ? "Light mode" : "Dark mode"}</span>
    </button>
  );
}
