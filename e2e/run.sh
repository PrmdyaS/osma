#!/usr/bin/env bash
# End-to-end run with agent-browser against a local dev server and an EMPTY local database.
#   rm -rf .wrangler/state && bun run db:migrate:local && bun run dev   (in another terminal)
#   bun run test:e2e
BASE="${BASE_URL:-http://localhost:3000}"
SESSION="${AGENT_BROWSER_SESSION:-posperam-e2e}"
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
row_of() { ab eval "[...document.querySelectorAll('tbody tr')].find(r => r.cells[0].innerText.startsWith('$1'))?.cells[1].innerText" 2>/dev/null | tr -d '"'; }

q set viewport 1180 820

echo "# Owner setup and sign in"
go /setup
fill "Your name" "Owner Osma"; fill "Email" owner@osma.test; fill "Password" owner-pass-123; fill "Setup token" "$TOKEN"
btn "Create account"; see "owner account created" "Sign in to POSPERAM"
fill "Email" owner@osma.test; fill "Password" owner-pass-123; btn "Sign in"; see "owner signed in" "Current order"

echo "# Ingredients and restock"
ingredient() {
  btn "Add ingredient"; fill "Name" "$1"; fill "Unit" "$2"; fill "Alert when at or below" "$3"; btn "Save"
}
restock() {
  q eval "[...document.querySelectorAll('tbody tr')].find(r => r.cells[0].innerText.startsWith('$1')).querySelector('button').click()"
  settle 0.5; fill "Quantity bought" "$2"; fill "Total price paid" "$3"; btn "Save"
}
go /stock
ingredient "Cup M" pcs 20; ingredient "Milk Tea Base" ml 1000; ingredient "Grass Jelly" g 100
restock "Cup M" 100 100000; restock "Milk Tea Base" 10000 100000; restock "Grass Jelly" 1000 50000
check "cups restocked" "$(row_of 'Cup M')" "100 pcs"

echo "# Owner adds a product, an add-on and a promo"
go /menu
btn "Add product"
fill "Name" "Jasmine Milk Tea"; fill "Series" "Jasmine Series"
fill "Medium Booth price" 18000; fill "Medium GoFood price" 22000
btn "Add Medium ingredient"; pick "Medium ingredient 1" "Cup M (pcs)"; fill "Medium quantity 1" 1
btn "Add Medium ingredient"; pick "Medium ingredient 2" "Milk Tea Base (ml)"; fill "Medium quantity 2" 150
btn "Save product"; see "product saved" "Jasmine Series"
btn "Add add-on"
fill "Name" "Grass Jelly"; fill "Add-on Booth price" 3000
btn "Add Add-on ingredient"; pick "Add-on ingredient 1" "Grass Jelly (g)"; fill "Add-on quantity 1" 30
btn "Save add-on"
go /promos
btn "Add promo"; fill "Name" "Buy 2 Get 1"; q find role checkbox check --name "Jasmine Milk Tea" --exact; btn "Save promo"; see "promo saved" "Buy 2, get 1 Jasmine Milk Tea"

echo "# Commission and cashier account"
go /team
fill "GoFood %" 20; btn "Save commission"
fill "Cashier name" "Sari"; fill "Cashier email" sari@osma.test; fill "Cashier password" cashier-pass-123
btn "Add cashier"; see "cashier created" "sari@osma.test"

echo "# Cashier sells 3 drinks with the promo"
press "Sign out"; see "owner signed out" "Sign in to POSPERAM"
fill "Email" sari@osma.test; fill "Password" cashier-pass-123; btn "Sign in"; see "cashier signed in" "Current order"
check "cashier has no owner pages" "$(ab eval "[...document.querySelectorAll('nav a')].map(a => a.firstChild.textContent).join()" | tr -d '"')" "Cashier,Sales,Stock"
go /dashboard; check "dashboard redirects cashier" "$(ab get url)" "$BASE/"
press "Jasmine Milk Tea M"; btn "Add to order"; q find role button click --name "One more Jasmine Milk Tea"
press "Jasmine Milk Tea M Rp"; tap "Grass Jelly"; btn "Add to order"
check "total before promo" "$(ab get text '[data-testid=total]')" "Rp 57,000"
tap "Buy 2 Get 1"; settle
check "total with promo" "$(ab get text '[data-testid=total]')" "Rp 39,000"
fill "Cash received" 50000; see "change shown" "Rp 11,000"
q screenshot "$SHOTS/cashier.png"
btn "Complete sale"; see "sale completed" "Sale completed"; see "timestamp to the second" "WIB"
q screenshot "$SHOTS/receipt.png"
btn "New order"

echo "# GoFood sale"
btn "GoFood"; press "Jasmine Milk Tea M Rp"; btn "Add to order"
check "GoFood price" "$(ab get text '[data-testid=total]')" "Rp 22,000"
btn "Complete sale"; see "delivery sale completed" "Sale completed"; btn "New order"

echo "# Owner: expense, dashboard, void"
press "Sign out"; see "cashier signed out" "Sign in to POSPERAM"
fill "Email" owner@osma.test; fill "Password" owner-pass-123; btn "Sign in"; see "owner back" "Current order"
go /expenses; fill "Amount" 5000; fill "Note" "Ice"; btn "Add expense"; see "expense listed" "Rp 5,000"
go /dashboard
check "revenue" "$(stat_of Revenue)" "Rp 61,000"
check "ingredient cost" "$(stat_of 'Ingredient cost')" "Rp 11,500"
check "commission" "$(stat_of Commission)" "Rp 4,400"
check "net profit" "$(stat_of 'Net profit')" "Rp 40,100"
settle 2; check "charts drawn" "$(ab eval "document.querySelectorAll('.recharts-rectangle').length > 0")" "true"
q screenshot "$SHOTS/dashboard.png" --full
q find role radio click --name "Weekly"; settle 2; check "weekly revenue" "$(stat_of Revenue)" "Rp 61,000"
q find role radio click --name "Monthly"; settle 2; check "monthly revenue" "$(stat_of Revenue)" "Rp 61,000"
go /sales
q eval "[...document.querySelectorAll('tbody tr')].find(r => r.innerText.includes('GoFood')).querySelectorAll('button')[1].click()"
settle; fill "Reason" "Wrong order"; btn "Void sale"; see "void recorded" "Void: Wrong order"
go /dashboard; check "revenue after void" "$(stat_of Revenue)" "Rp 39,000"
check "profit after void" "$(stat_of 'Net profit')" "Rp 25,000"
go /stock
check "cup stock" "$(row_of 'Cup M')" "97 pcs"
check "tea stock" "$(row_of 'Milk Tea Base')" "9,550 ml"
check "jelly stock" "$(row_of 'Grass Jelly')" "970 g"

echo "# Phone layout"
q set viewport 390 844; go /
check "no sideways scroll on phone" "$(ab eval 'document.documentElement.scrollWidth <= window.innerWidth')" "true"
q screenshot "$SHOTS/phone.png"
check "no page errors" "$(ab errors)" ""

q close
[ $failed = 0 ] && echo "E2E PASSED" || echo "E2E FAILED"
exit $failed
