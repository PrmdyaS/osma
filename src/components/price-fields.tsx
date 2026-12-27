import type { ChannelPrices } from "@/domain/types";
import { CHANNEL_LABEL, CHANNELS } from "@/domain/types";
import { TextField } from "./ui/text-field-clean";

export function PriceFields({
  value,
  onChange,
  label,
}: {
  label: string;
  onChange: (value: ChannelPrices) => void;
  value: ChannelPrices;
}) {
  return (
    <div className="grid">
      {CHANNELS.map((channel) => (
        <TextField
          inputMode="numeric"
          key={channel}
          label={`${label} ${CHANNEL_LABEL[channel]} price`}
          min={0}
          onChange={(event) => {
            const next =
              event.target.value === ""
                ? undefined
                : Math.round(Number(event.target.value));
            onChange({
              ...value,
              [channel]: channel === "booth" ? (next ?? 0) : next,
            });
          }}
          placeholder={channel === "booth" ? "" : "Same as booth"}
          prefix="Rp"
          required={channel === "booth"}
          type="number"
          value={
            channel === "booth" ? value.booth || "" : (value[channel] ?? "")
          }
        />
      ))}
    </div>
  );
}

/** The flat cost of making one cup. NaN means "not typed yet", so that Rp 0 can still be entered. */
export function CogsField({
  value,
  onChange,
  label,
}: {
  label: string;
  onChange: (value: number) => void;
  value: number;
}) {
  return (
    <TextField
      hint="What one costs you to make"
      inputMode="numeric"
      label={`${label} COGS`}
      min={0}
      onChange={(event) =>
        onChange(
          event.target.value === ""
            ? Number.NaN
            : Math.round(Number(event.target.value))
        )
      }
      prefix="Rp"
      required
      type="number"
      value={Number.isNaN(value) ? "" : value}
    />
  );
}
