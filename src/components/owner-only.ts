import { redirect } from "@tanstack/react-router";
import type { Me } from "@/functions/guard";

/** Cashiers only get the Cashier page. The server functions check the role again. */
export const ownerOnly = ({ context }: { context: { me: Me } }) => {
  if (context.me.role !== "owner") {
    throw redirect({ to: "/" });
  }
};
