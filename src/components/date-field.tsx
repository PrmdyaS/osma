import { useEffect, useState } from "react";
import { TextField } from "@/components/ui/text-field-clean";

/**
 * A date or month box that reports only finished values. While a year is being typed the browser
 * sends 0002, 0020 and 0202 first, and reloading on those would overwrite what is being typed.
 */
export function DateField({
  label,
  onPick,
  type,
  value,
}: {
  label: string;
  onPick: (value: string) => void;
  type: "date" | "month";
  value: string;
}) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);

  return (
    <TextField
      label={label}
      onChange={(event) => {
        const next = event.target.value;
        setDraft(next);
        if (next >= "2000") {
          onPick(next);
        }
      }}
      type={type}
      value={draft}
    />
  );
}
