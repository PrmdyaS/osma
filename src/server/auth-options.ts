import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import type { BetterAuthOptions } from "better-auth";
import { admin } from "better-auth/plugins/admin";

const derive = (password: string, salt: string): Promise<Buffer> =>
  new Promise((resolve, reject) => {
    scrypt(
      password.normalize("NFKC"),
      salt,
      64,
      { N: 16_384, r: 8, p: 1 },
      (error, key) => (error ? reject(error) : resolve(key))
    );
  });

/** Native scrypt: the pure JavaScript default costs far more Worker CPU time. */
export const passwordHasher = {
  hash: async (value: string) => {
    const salt = randomBytes(16).toString("hex");
    return `${salt}:${(await derive(value, salt)).toString("hex")}`;
  },
  verify: async ({
    hash,
    password: value,
  }: {
    hash: string;
    password: string;
  }) => {
    const [salt, key] = hash.split(":");
    return (
      Boolean(salt && key) &&
      timingSafeEqual(
        Buffer.from(key as string, "hex"),
        await derive(value, salt as string)
      )
    );
  },
};

/** The admin role is the Owner; the user role is a Cashier. Accounts are only created server-side. */
export const authOptions = {
  emailAndPassword: {
    enabled: true,
    disableSignUp: true,
    minPasswordLength: 8,
    password: passwordHasher,
  },
  rateLimit: { enabled: true, storage: "database" },
  plugins: [admin()],
} satisfies BetterAuthOptions;
