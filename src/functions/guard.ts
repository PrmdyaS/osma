import { getRequestHeaders } from "@tanstack/react-start/server";
import { getAuth } from "@/server/auth";

export interface Me {
  email: string;
  id: string;
  name: string;
  role: "owner" | "cashier";
}

export const currentUser = async (): Promise<Me | null> => {
  const session = await getAuth().api.getSession({
    headers: getRequestHeaders(),
  });
  if (!session || session.user.banned) {
    return null;
  }
  const { id, name, email, role } = session.user;
  return { id, name, email, role: role === "admin" ? "owner" : "cashier" };
};

export const requireUser = async (): Promise<Me> => {
  const me = await currentUser();
  if (!me) {
    throw new Error("Please sign in again");
  }
  return me;
};

export const requireOwner = async (): Promise<Me> => {
  const me = await requireUser();
  if (me.role !== "owner") {
    throw new Error("Only the Owner can do this");
  }
  return me;
};
