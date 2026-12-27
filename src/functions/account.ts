import { env } from "cloudflare:workers";
import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";
import { z } from "zod";
import { loginEmail, NAME_HINT, NAME_PATTERN } from "@/domain/login";
import { getAuth } from "@/server/auth";
import { currentUser, requireOwner } from "./guard";

const credentials = {
  name: z.string().trim().regex(NAME_PATTERN, `Name must be ${NAME_HINT}`),
  password: z.string().min(8).max(100),
};

const assertNameFree = async (name: string, ownId = "") => {
  const taken = await env.DB.prepare(
    'SELECT 1 AS found FROM "user" WHERE email = ? AND id != ?'
  )
    .bind(loginEmail(name), ownId)
    .first();
  if (taken) {
    throw new Error("That name is already taken");
  }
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
    const { name, password } = data;
    await getAuth().api.createUser({
      body: { name, password, email: loginEmail(name), role: "admin" },
    });
  });

export interface Cashier {
  active: boolean;
  id: string;
  name: string;
}

export const listCashiers = createServerFn({ method: "GET" }).handler(
  async (): Promise<Cashier[]> => {
    await requireOwner();
    const { results } = await env.DB.prepare(
      `SELECT id, name, COALESCE(banned, 0) AS banned FROM "user" WHERE role = 'user' ORDER BY name`
    ).all<Omit<Cashier, "active"> & { banned: number }>();
    return results.map(({ banned, ...user }) => ({ ...user, active: !banned }));
  }
);

export const createCashier = createServerFn({ method: "POST" })
  .validator(z.object(credentials))
  .handler(async ({ data }) => {
    await requireOwner();
    await assertNameFree(data.name);
    await getAuth().api.createUser({
      body: { ...data, email: loginEmail(data.name), role: "user" },
    });
  });

/** The Owner renames a Cashier or themself. The new name is what they sign in with. */
export const renameAccount = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string(), name: credentials.name }))
  .handler(async ({ data }) => {
    const me = await requireOwner();
    await assertNameFree(data.name, data.id);
    await env.DB.prepare(
      `UPDATE "user" SET name = ?, email = ?, updatedAt = ? WHERE id = ? AND (role = 'user' OR id = ?)`
    )
      .bind(
        data.name,
        loginEmail(data.name),
        new Date().toISOString(),
        data.id,
        me.id
      )
      .run();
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
