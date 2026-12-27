import {
  createFileRoute,
  Link,
  Outlet,
  redirect,
  useRouter,
} from "@tanstack/react-router";
import { createAuthClient } from "better-auth/react";
import { getMe, needsSetup } from "@/functions/account";
import { getCatalog } from "@/functions/store";

const authClient = createAuthClient();

const LINKS = [
  { to: "/", label: "Cashier", owner: false },
  { to: "/sales", label: "Sales", owner: false },
  { to: "/stock", label: "Stock", owner: false },
  { to: "/dashboard", label: "Dashboard", owner: true },
  { to: "/expenses", label: "Expenses", owner: true },
  { to: "/menu", label: "Menu", owner: true },
  { to: "/promos", label: "Promos", owner: true },
  { to: "/team", label: "Team", owner: true },
] as const;

export const Route = createFileRoute("/_app")({
  beforeLoad: async () => {
    const me = await getMe();
    if (!me) {
      throw redirect({ to: (await needsSetup()) ? "/setup" : "/login" });
    }
    return { me };
  },
  loader: async ({ context }) => ({
    me: context.me,
    catalog: await getCatalog(),
  }),
  component: Shell,
});

function Shell() {
  const { me, catalog } = Route.useLoaderData();
  const router = useRouter();
  const low = catalog.ingredients.filter(
    (item) => item.stock <= item.lowThreshold
  ).length;

  const signOut = async () => {
    await authClient.signOut();
    await router.navigate({ to: "/login" });
  };

  return (
    <div className="shell">
      <nav aria-label="Main" className="nav">
        <div className="brand">
          <img alt="" src="/osma-mark.png" />
          <span>POSPERAM</span>
        </div>
        {LINKS.filter((link) => me.role === "owner" || !link.owner).map(
          (link) => (
            <Link activeOptions={{ exact: true }} key={link.to} to={link.to}>
              {link.label}
              {link.to === "/stock" && low > 0 && (
                <span className="pill" title={`${low} low on stock`}>
                  {low}
                </span>
              )}
            </Link>
          )
        )}
        <div className="spacer" />
        <button onClick={signOut} type="button">
          Sign out ({me.name})
        </button>
      </nav>
      <main className="page">
        <Outlet />
      </main>
    </div>
  );
}
