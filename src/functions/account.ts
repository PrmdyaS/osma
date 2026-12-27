import { env } from "cloudflare:workers";
import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";
import { z } from "zod";
import { getAuth } from "@/server/auth";
import { currentUser, requireOwner } from "./guard";

const credentials = {
  name: z.string().trim().min(1).max(60),
  email: z.email(),
  password: z.string().min(8).max(100),
};

const hasUsers = async () =>
  Boolean(
    await env.DB.prepare('SELECT 1 AS found FROM "user" LIMIT 1').first()
  );

export const getMe = createServerFn({ method: "GET" }).handler(() =>
  currentUser()
);
export const needsSetup = createServerFn({ method: "GET" }).handler(
  async () => !(await hasUsers())
);

/** The setup token stops a stranger from claiming the Owner account on a public URL. */
export const setupOwner = createServerFn({ method: "POST" })
  .validator(z.object({ ...credentials, token: z.string() }))
  .handler(async ({ data }) => {
    if (await hasUsers()) {
      throw new Error("The Owner account already exists");
    }
    if (!env.SETUP_TOKEN || data.token !== env.SETUP_TOKEN) {
      throw new Error("Wrong setup token");
    }
    const { token: _, ...body } = data;
    await getAuth().api.createUser({ body: { ...body, role: "admin" } });
  });

export interface Cashier {
  active: boolean;
  email: string;
  id: string;
  name: string;
}

export const listCashiers = createServerFn({ method: "GET" }).handler(
  async (): Promise<Cashier[]> => {
    await requireOwner();
    const { results } = await env.DB.prepare(
      `SELECT id, name, email, COALESCE(banned, 0) AS banned FROM "user" WHERE role = 'user' ORDER BY name`
    ).all<Omit<Cashier, "active"> & { banned: number }>();
    return results.map(({ banned, ...user }) => ({ ...user, active: !banned }));
  }
);

export const createCashier = createServerFn({ method: "POST" })
  .validator(z.object(credentials))
  .handler(async ({ data }) => {
    await requireOwner();
    await getAuth().api.createUser({ body: { ...data, role: "user" } });
  });

export const setCashierActive = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string(), active: z.boolean() }))
  .handler(async ({ data }) => {
    await requireOwner();
    const { api } = getAuth();
    const request = { body: { userId: data.id }, headers: getRequestHeaders() };
    await (data.active ? api.unbanUser(request) : api.banUser(request));
  });

export const resetCashierPassword = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string(), password: credentials.password }))
  .handler(async ({ data }) => {
    await requireOwner();
    await getAuth().api.setUserPassword({
      body: { userId: data.id, newPassword: data.password },
      headers: getRequestHeaders(),
    });
  });
