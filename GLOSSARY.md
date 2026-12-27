# POSPERAM

Cashier and bookkeeping for OSMA, an artisan milk tea outlet.

## Language

**Owner**:
The person with full control over the menu, promos, finances and cashier accounts.
_Avoid_: Admin

**Cashier**:
The staff member who enters Sales at the booth, and can reprint or Void that day's Sales.
_Avoid_: User, customer

**Sale**:
One paid customer transaction.
_Avoid_: Purchase

**Product**:
A drink on the menu.
_Avoid_: Item, variant

**Cup Size**:
Medium or Large, chosen for each drink in a Sale.

**Add-on**:
An extra, such as Grass Jelly, Cream Cheese or Konjac Jelly, added to a drink for an extra price.
_Avoid_: Topping, variant

**COGS**:
The flat amount the Owner says one cup of a Product in a given Cup Size, or one Add-on, costs to make.
_Avoid_: Ingredient cost, modal

**Promo**:
An offer the Owner defines, either Buy X Get Y or a Discount; at most one applies to a Sale.

**Discount**:
A Promo that takes a percentage or a Rupiah amount off a whole Sale.

**Channel**:
Where a Sale comes from: the Booth, GoFood, GrabFood or ShopeeFood.

**Void**:
Cancelling a wrongly entered Sale; it stays on record, with who did it and why, and leaves every total. A Cashier can only Void that day's Sales.
_Avoid_: Delete

**Expense**:
A cost the Owner records, either OPEX or CAPEX. Drink ingredients are not Expenses; COGS covers them.

**OPEX**:
A day-to-day running cost, such as rent or salary.

**CAPEX**:
Buying equipment or another lasting asset.

**Gross Profit**:
Revenue minus COGS.

**Net Profit**:
Gross Profit minus Expenses, shown for the current month. Delivery commission is not taken off.

**Cash Entry**:
Money in or out that is neither a Sale nor an Expense, such as an ingredient purchase, capital or a loan.
_Avoid_: Transaction
