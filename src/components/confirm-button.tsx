import { useState } from "react";
import { Button } from "./ui/button-clean";

/** A destructive button that asks for a second tap. */
export function ConfirmButton({
  label,
  confirmLabel = "Confirm delete",
  onConfirm,
}: {
  confirmLabel?: string;
  label: string;
  onConfirm: () => void;
}) {
  const [armed, setArmed] = useState(false);
  return (
    <Button
      onBlur={() => setArmed(false)}
      onClick={() => {
        setArmed(!armed);
        if (armed) {
          onConfirm();
        }
      }}
      size="sm"
      variant="destructive"
    >
      {armed ? confirmLabel : label}
    </Button>
  );
}
