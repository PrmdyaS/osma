import {
  createFileRoute,
  Link,
  Outlet,
  redirect,
  useRouter,
  useRouterState,
} from "@tanstack/react-router";
import { createAuthClient } from "better-auth/react";
import {
  ArrowLeftRight,
  ChartColumn,
  CupSoda,
  LogOut,
  ReceiptText,
  Tag,
  Users,
  UtensilsCrossed,
  Wallet,
} from "lucide-react";
import { PageLoader } from "@/components/page-loader";
import { ThemeToggle } from "@/components/theme-toggle";
import { getMe, needsSetup } from "@/functions/account";
import { getCatalog } from "@/functions/store";

const authClient = createAuthClient();

const LINKS = [
  { to: "/", label: "Cashier", icon: CupSoda, owner: false },
  { to: "/sales", label: "Sales", icon: ReceiptText, owner: false },
  { to: "/dashboard", label: "Dashboard", icon: ChartColumn, owner: true },
  { to: "/cashflow", label: "Cashflow", icon: ArrowLeftRight, owner: true },
  { to: "/expenses", label: "Expenses", icon: Wallet, owner: true },
  { to: "/menu", label: "Menu", icon: UtensilsCrossed, owner: true },
  { to: "/promos", label: "Promos", icon: Tag, owner: true },
  { to: "/team", label: "Team", icon: Users, owner: true },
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
  const { me } = Route.useLoaderData();
  const router = useRouter();
  // The old page stays up while the next one loads; a reload of the same address does not count
  const moving = useRouterState({
    select: (state) =>
      state.isLoading && state.location.href !== state.resolvedLocation?.href,
  });
  const signOut = async () => {
    await authClient.signOut();
    await router.navigate({ to: "/login" });
  };

  return (
    <div className="shell">
      <nav aria-label="Main" className="nav">
        <div className="brand">
          <img alt="" src="/osma-mark.png" />
          <span>OSMA</span>
        </div>
        {LINKS.filter((link) => me.role === "owner" || !link.owner).map(
          (link) => (
            <Link activeOptions={{ exact: true }} key={link.to} to={link.to}>
              <link.icon aria-hidden="true" size={20} />
              <span>{link.label}</span>
            </Link>
          )
        )}
        <div className="spacer" />
        <ThemeToggle />
        <button onClick={signOut} type="button">
          <LogOut aria-hidden="true" size={20} />
          <span>Sign out ({me.name})</span>
        </button>
      </nav>
      <main aria-busy={moving} className="page">
        {moving && <PageLoader />}
        <Outlet />
      </main>
    </div>
  );
}
