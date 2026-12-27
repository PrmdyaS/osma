export const NAME_PATTERN = /^[A-Za-z0-9 ._-]{2,30}$/u;
export const NAME_HINT = "2-30 letters, numbers, spaces, dots, dashes";

/**
 * People sign in with a name only. Better Auth needs an email address, so one is derived from the
 * name: same name, same address, which also keeps names unique (ignoring capitals).
 */
export const loginEmail = (name: string): string => {
  const bytes = new TextEncoder().encode(name.trim().toLowerCase());
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0"));
  return `${hex.join("")}@posperam.local`;
};
