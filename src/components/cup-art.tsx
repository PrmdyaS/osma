const FLAVOURS: [RegExp, string][] = [
  [/matcha|green/iu, "#a9c47f"],
  [/taro|ube/iu, "#bba3dc"],
  [/straw|rose|berry|lychee|peach/iu, "#f2a1a6"],
  [/choco|cocoa|brown|coffee|caramel/iu, "#b9774a"],
  [/osmanthus|honey|mango/iu, "#f6ac3d"],
  [/jasmine|oolong/iu, "#e7c28c"],
];
const DEFAULTS = ["#dcae80", "#e7c28c", "#f6ac3d", "#c99a74"];

/** The tea colour is picked from the drink's name, so a drink always looks the same. */
export const flavourOf = (name: string): string => {
  const match = FLAVOURS.find(([pattern]) => pattern.test(name));
  if (match) {
    return match[1];
  }
  let sum = 0;
  for (const char of name) {
    sum += char.codePointAt(0) ?? 0;
  }
  return DEFAULTS[sum % DEFAULTS.length] as string;
};

/** A sealed cup of milk tea with pearls and the osmanthus blossom. Decorative only. */
export function CupArt({ colour }: { colour: string }) {
  return (
    <svg aria-hidden="true" className="cup" viewBox="0 0 80 100">
      <path className="cup-straw" d="M47 3l-6 26" />
      <path
        d="M16 26h48l-6 62a8 8 0 0 1-8 7H30a8 8 0 0 1-8-7z"
        fill="#fffdf9"
      />
      <path
        d="M19 40c8-5 15 4 23 0s13-3 19 0l-4 45a7 7 0 0 1-7 6H30a7 7 0 0 1-7-6z"
        fill={colour}
      />
      <g fill="#1e2d3d">
        <circle cx="31" cy="84" r="4" />
        <circle cx="41" cy="85" r="4" />
        <circle cx="51" cy="83" r="4" />
        <circle cx="36" cy="76" r="4" />
        <circle cx="47" cy="75" r="4" />
      </g>
      <g fill="#fff" transform="translate(40 57)">
        <ellipse cy="-5.5" rx="4" ry="5.5" />
        <ellipse cy="5.5" rx="4" ry="5.5" />
        <ellipse cx="-5.5" rx="5.5" ry="4" />
        <ellipse cx="5.5" rx="5.5" ry="4" />
        <circle fill="#f38821" r="2.6" />
      </g>
      <path
        className="cup-line"
        d="M16 26h48l-6 62a8 8 0 0 1-8 7H30a8 8 0 0 1-8-7z"
      />
      <rect className="cup-lid" height="8" rx="4" width="56" x="12" y="21" />
    </svg>
  );
}
