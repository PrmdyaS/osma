import type { ChannelPrices, Ingredient, RecipeLine } from "@/domain/types";
import { CHANNEL_LABEL, CHANNELS } from "@/domain/types";
import { Button } from "./ui/button-clean";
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

export function RecipeEditor({
  recipe,
  ingredients,
  onChange,
  label,
}: {
  ingredients: Ingredient[];
  label: string;
  onChange: (recipe: RecipeLine[]) => void;
  recipe: RecipeLine[];
}) {
  const update = (index: number, patch: Partial<RecipeLine>) =>
    onChange(
      recipe.map((line, i) => (i === index ? { ...line, ...patch } : line))
    );
  return (
    <div className="stack">
      {recipe.map((line, index) => (
        <div className="row end" key={index}>
          <label className="field">
            {label} ingredient {index + 1}
            <select
              onChange={(event) =>
                update(index, { ingredientId: event.target.value })
              }
              value={line.ingredientId}
            >
              {ingredients.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} ({item.unit})
                </option>
              ))}
            </select>
          </label>
          <TextField
            label={`${label} quantity ${index + 1}`}
            min={0}
            onChange={(event) =>
              update(index, { quantity: Number(event.target.value) })
            }
            required
            step="any"
            type="number"
            value={line.quantity || ""}
          />
          <Button
            onClick={() => onChange(recipe.filter((_, i) => i !== index))}
            variant="ghost"
          >
            Remove
          </Button>
        </div>
      ))}
      <div>
        <Button
          disabled={ingredients.length === 0}
          onClick={() =>
            onChange([
              ...recipe,
              { ingredientId: ingredients[0]?.id ?? "", quantity: 0 },
            ])
          }
          variant="secondary"
        >
          Add {label} ingredient
        </Button>
      </div>
      {ingredients.length === 0 && (
        <p className="muted">
          Add ingredients on the Stock page first to build a recipe.
        </p>
      )}
    </div>
  );
}
