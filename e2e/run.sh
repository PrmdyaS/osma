#!/usr/bin/env bash
# End-to-end run with agent-browser against a local dev server and an EMPTY local database.
#   rm -rf .wrangler/state && bun run db:migrate:local && bun run dev   (in another terminal)
#   bun run test:e2e
BASE="${BASE_URL:-http://localhost:3000}"
SESSION="${AGENT_BROWSER_SESSION:-osma-e2e}"
TOKEN="${SETUP_TOKEN:-local-setup}"
SHOTS="${SHOTS:-e2e/screenshots}"
export AGENT_BROWSER_DEFAULT_TIMEOUT=10000
failed=0
mkdir -p "$SHOTS"

ab() { timeout 60 agent-browser --session "$SESSION" "$@"; }
q() { ab "$@" >/dev/null 2>&1 || { echo "  step failed: $*"; failed=1; }; }
settle() { sleep "${1:-1}"; }
go() { q open "$BASE$1"; q wait '[data-ready]'; settle; }
fill() { q find label "$1" fill "$2"; }
tap() { q find label "$1" click; }
btn() { q find role button click --name "$1" --exact; settle; }
# A button whose name includes more than the given text, e.g. a drink tile
press() { q find role button click --name "$1"; settle 0.5; }
pick() {
  local ref
  ref=$(ab snapshot -i | grep -F "combobox \"$1" | grep -o 'ref=e[0-9]*' | head -1 | cut -d= -f2)
  q select "@$ref" "$2" --by label
}
check() { if [ "$2" = "$3" ]; then echo "PASS  $1"; else echo "FAIL  $1: expected '$3', got '$2'"; failed=1; fi; }
see() { if ab wait --text "$2" >/dev/null 2>&1; then echo "PASS  $1"; else echo "FAIL  $1: '$2' not on page"; failed=1; fi; }
stat_of() { ab get text "[data-testid=\"$1\"] .big" 2>/dev/null; }
login() { fill "Name" "$1"; fill "Password" "$2"; btn "Sign in"; }
# Clicks the nth button of the table row that contains the text
in_row() { q eval "[...document.querySelectorAll('tbody tr')].find(r => r.innerText.includes('$1')).querySelectorAll('button')[$2].click()"; settle 0.5; }
nav() { ab eval "[...document.querySelectorAll('nav a')].map(a => a.textContent).join()" | tr -d '"'; }

q set viewport 1180 820

echo "# Owner setup and sign in with a name"
go /setup
fill "Your name" "Owner Osma"; fill "Password" owner-pass-123; fill "Setup token" "$TOKEN"
btn "Create account"; see "owner account created" "Sign in to OSMA"
check "no email field" "$(ab eval "document.querySelectorAll('input[type=email]').length")" "0"
login "owner osma" owner-pass-123; see "owner signed in" "Current order"
check "owner menu" "$(nav)" "Cashier,Sales,Dashboard,Cashflow,Expenses,Menu,Promos,Team"

echo "# Products, add-on and both promo types"
go /menu
btn "Add product"
fill "Name" "Jasmine Milk Tea"; fill "Series" "Jasmine Series"
fill "Medium Booth price" 18000; fill "Medium GoFood price" 22000; fill "Medium COGS" 7000
btn "Save product"; see "product saved with margin" "Margin Rp 11,000"
btn "Add add-on"
fill "Name" "Grass Jelly"; fill "Add-on Booth price" 3000; fill "Add-on COGS" 1000
btn "Save add-on"; see "add-on saved" "Margin Rp 2,000"
btn "Add product"
fill "Name" "Throwaway"; fill "Series" "Jasmine Series"; fill "Medium Booth price" 1000; fill "Medium COGS" 0
btn "Save product"; see "second product saved" "Throwaway"
in_row "Throwaway" 1; in_row "Throwaway" 1; settle
check "product deleted" "$(ab eval "document.body.innerText.includes('Throwaway')")" "false"
go /promos
btn "Add promo"; fill "Name" "Buy 2 Get 1"; pick "Promo type" "Buy X Get Y"; q find role checkbox check --name "Jasmine Milk Tea" --exact; btn "Save promo"; see "bxgy saved" "Buy 2, get 1 Jasmine Milk Tea"
btn "Add promo"; fill "Name" "Ten off"; fill "Discount value" 10; btn "Save promo"; see "discount saved" "10% off the whole order"

echo "# Commission, cashier account, rename"
go /team
fill "GoFood %" 20; btn "Save commission"
fill "Cashier name" "Sari"; fill "Cashier password" cashier-pass-123
btn "Add cashier"; see "cashier created" "Disable"
in_row "Sari" 0; fill "Name" "Sari Dewi"; btn "Save account"; see "cashier renamed" "Sari Dewi"

echo "# Cashier: one page only, sells with a promo"
press "Sign out"; see "owner signed out" "Sign in to OSMA"
login "Sari Dewi" cashier-pass-123; see "cashier signed in with new name" "Current order"
check "cashier menu" "$(nav)" "Cashier,Sales"
for page in dashboard cashflow expenses menu promos team; do
  go "/$page"; check "cashier cannot open /$page" "$(ab get url)" "$BASE/"
done
press "Jasmine Milk Tea M"; btn "Add to order"; q find role button click --name "One more Jasmine Milk Tea"
press "Jasmine Milk Tea M Rp"; tap "Grass Jelly"; btn "Add to order"
check "total before promo" "$(ab get text '[data-testid=total]')" "Rp 57,000"
tap "Buy 2 Get 1"; settle
check "total with free drink" "$(ab get text '[data-testid=total]')" "Rp 39,000"
fill "Cash received" 50000; see "change shown" "Rp 11,000"
q screenshot "$SHOTS/cashier.png"
btn "Complete sale"; see "summary shown" "Confirm order"
check "summary lists the drinks" "$(ab eval "document.querySelector('[data-testid=summary]').innerText.includes('2 x Jasmine Milk Tea (M)')")" "true"
q screenshot "$SHOTS/confirm.png"
btn "Back"; check "back keeps the order" "$(ab get text '[data-testid=total]')" "Rp 39,000"
btn "Complete sale"; btn "Confirm sale"; see "sale completed" "Sale completed"; see "timestamp to the second" "WIB"
btn "New order"; see "last receipt kept" "Last receipt"

echo "# GoFood sale with the discount promo"
btn "GoFood"; press "Jasmine Milk Tea M Rp"; btn "Add to order"
tap "Ten off"; settle
check "GoFood price minus 10%" "$(ab get text '[data-testid=total]')" "Rp 19,800"
btn "Complete sale"; btn "Confirm sale"; see "delivery sale completed" "Sale completed"; btn "New order"

echo "# Cashier reprints and voids from Sales"
btn "Booth"; press "Jasmine Milk Tea M Rp"; btn "Add to order"; btn "QRIS"; btn "Complete sale"; btn "Confirm sale"; see "third sale" "Sale completed"; btn "New order"
go /sales; see "cashier sees today's sales" "Today's sales"
check "no export for cashier" "$(ab eval "document.body.innerText.includes('Export CSV')")" "false"
q eval "window.print = () => { window.printed = true }"
in_row "qris" 0; check "cashier can reprint" "$(ab eval 'window.printed === true')" "true"
in_row "qris" 1; fill "Reason" "Customer cancelled"; btn "Void sale"; see "cashier void recorded" "Void: Customer cancelled · Sari Dewi"

echo "# Owner: expense, dashboard, date range, void"
press "Sign out"; see "cashier signed out" "Sign in to OSMA"
login "Owner Osma" owner-pass-123; see "owner back" "Current order"
go /expenses; pick "Category" "OPEX"; fill "Amount" 5000; fill "Note" "Ice"; btn "Add expense"; see "expense listed" "Rp 5,000"
check "only OPEX and CAPEX" "$(ab eval "[...document.querySelectorAll('select[name=category] option')].map(o => o.textContent).join()" | tr -d '"')" "OPEX,CAPEX"
headline() { ab eval "[...document.querySelectorAll('.headline .muted')].map(e => e.textContent).join()" | tr -d '"'; }
go /dashboard
check "opens on Daily" "$(headline)" "Revenue,Gross Profit"
check "daily picker is a date" "$(ab eval "document.querySelectorAll('input[type=date]').length")" "1"
check "old range buttons are gone" "$(ab eval "/Last 7 days|Last 30 days|This month/.test(document.body.innerText)")" "false"
check "revenue" "$(stat_of Revenue)" "Rp 58,800"
check "COGS" "$(stat_of COGS)" "Rp 29,000"
check "delivery commission" "$(stat_of 'Commission Delivery App')" "Rp 3,960"
check "promo spend" "$(stat_of 'Promo Spend')" "Rp 20,200"
check "gross profit" "$(stat_of 'Gross Profit')" "Rp 29,800"
settle 2; check "charts drawn" "$(ab eval "document.querySelectorAll('.recharts-rectangle').length > 0")" "true"
q screenshot "$SHOTS/dashboard.png"
q find role radio click --name "Weekly"; settle 2; check "weekly is gross" "$(headline)" "Revenue,Gross Profit"
check "weekly revenue" "$(stat_of Revenue)" "Rp 58,800"
q find role radio click --name "Monthly"; settle 2; check "monthly is net" "$(headline)" "Revenue,Net Profit"
check "net profit" "$(stat_of 'Net Profit')" "Rp 24,800"
check "monthly picker is a month" "$(ab eval "document.querySelectorAll('input[type=month]').length")" "1"
q screenshot "$SHOTS/dashboard-monthly.png"
q find role radio click --name "Custom"; settle 2
check "custom has two dates" "$(ab eval "document.querySelectorAll('input[type=date]').length")" "2"
check "custom is gross" "$(headline)" "Revenue,Gross Profit"
check "custom keeps the month on screen" "$(stat_of Revenue)" "Rp 58,800"
# Types month, day and year key by key, as a person does
type_date() { q eval "document.querySelectorAll('input[type=date]')[$1].focus()"; for k in $(echo "$2" | grep -o .); do q press "$k"; sleep 0.3; done; settle 2; }
# Start near the dates to be typed: a range longer than two years is shortened
go "/dashboard?view=custom&from=2020-03-01&to=2020-03-31"
type_date 0 01012020; type_date 1 01312020
check "typed dates stay as typed" "$(ab eval "[...document.querySelectorAll('input[type=date]')].map(i => i.value).join()" | tr -d '"')" "2020-01-01,2020-01-31"
check "typed range is empty" "$(stat_of Revenue)" "Rp 0"
q screenshot "$SHOTS/dashboard-custom.png"
go "/dashboard?view=monthly&date=2020-01-15"
check "other dates are empty" "$(stat_of Revenue)" "Rp 0"

echo "# Loading animation on a slow page change"
go /
q eval "const real = window.fetch; window.fetch = (...args) => new Promise((done) => setTimeout(done, 1500)).then(() => real(...args)); document.querySelector('nav a[href=\"/sales\"]').click()"
settle 0.6; check "loader while waiting" "$(ab eval "document.querySelectorAll('.loader').length")" "1"
q screenshot "$SHOTS/loader.png"
settle 6; check "loader gone after" "$(ab eval "document.querySelectorAll('.loader').length")" "0"

echo "# Cashflow"
go /cashflow
entry() { pick "Type" "$1"; fill "Amount" "$2"; btn "Add entry"; }
entry "Starting balance (money in)" 500000; entry "Ingredient purchase (money out)" 20000
check "money in" "$(stat_of 'Money in')" "Rp 554,840"
check "money out" "$(stat_of 'Money out')" "Rp 25,000"
check "closing balance" "$(stat_of 'Closing balance')" "Rp 529,840"
q screenshot "$SHOTS/cashflow.png" --full

go /sales
in_row "GoFood" 1; fill "Reason" "Wrong order"; btn "Void sale"; see "void recorded" "Void: Wrong order"
go /dashboard; check "revenue after void" "$(stat_of Revenue)" "Rp 39,000"
check "profit after void" "$(stat_of 'Gross Profit')" "Rp 17,000"

echo "# Owner changes own password"
go /team; btn "My account"; fill "Current password" owner-pass-123; fill "New password" owner-pass-456; btn "Save account"
press "Sign out"; see "signed out again" "Sign in to OSMA"
login "Owner Osma" owner-pass-456; see "new password works" "Current order"

echo "# Phone layout"
q set viewport 390 844
for page in "" sales dashboard cashflow menu team; do
  go "/$page"; check "no sideways scroll on /$page" "$(ab eval 'document.documentElement.scrollWidth <= window.innerWidth')" "true"
  q screenshot "$SHOTS/phone-${page:-cashier}.png"
done
check "no page errors" "$(ab errors)" ""

q close
[ $failed = 0 ] && echo "E2E PASSED" || echo "E2E FAILED"
exit $failed
