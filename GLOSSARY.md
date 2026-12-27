# POSPERAM

Cashier and bookkeeping for OSMA, an artisan milk tea outlet.

## Language

**Owner**:
The person with full control over the menu, stock, promos, finances and cashier accounts.
_Avoid_: Admin

**Cashier**:
The staff member who enters Sales at the booth.
_Avoid_: User, customer

**Sale**:
One paid customer transaction.
_Avoid_: Purchase, pembelian (ambiguous with buying stock)

**Product**:
A drink on the menu.
_Avoid_: Item, variant

**Cup Size**:
Medium or Large, chosen for each drink in a Sale.

**Add-on**:
An extra, such as Grass Jelly, Cream Cheese or Konjac Jelly, added to a drink for an extra price.
_Avoid_: Topping, variant

**Ingredient**:
A stocked material used to make drinks, including cups.

**Recipe**:
The Ingredients and quantities one drink or Add-on consumes.

**Promo**:
A Buy X Get Y offer the Owner defines; at most one applies to a Sale.

**Channel**:
Where a Sale comes from: the Booth, GoFood, GrabFood or ShopeeFood.

**Void**:
The Owner cancelling a wrongly entered Sale; it stays on record and its stock returns.
_Avoid_: Delete

**Restock**:
Buying Ingredients. It adds stock and is not an Expense.
_Avoid_: Purchase

**Expense**:
A running cost such as rent or salary.
