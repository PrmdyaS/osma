import { env } from "cloudflare:workers";
import type { BetterAuthOptions } from "better-auth";
import { betterAuth } from "better-auth";
import { tanstackStartCookies } from "better-auth/tanstack-start";
import { authOptions } from "./auth-options";

export const getAuth = () =>
  betterAuth({
    ...authOptions,
    database: env.DB as unknown as BetterAuthOptions["database"],
    secret: env.BETTER_AUTH_SECRET,
    plugins: [...authOptions.plugins, tanstackStartCookies()],
  });
