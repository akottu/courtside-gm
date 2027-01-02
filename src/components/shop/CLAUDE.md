# src/components/shop/: the Shop

The Shop (`/shop`) and the places that point to it: everything coins buy. The server decides prices and what's for sale (`server/shop.ts`, `/api/purchase`). Follows `src/components/CLAUDE.md` (props in, events out, data from hooks, looks from `kit/`).

| File | Holds |
|---|---|
| `Shop.tsx` | The Shop: its Style, Pools and Modes tabs (the tab is in the address, `?tab=`) |
| `PoolShop.tsx` | The Pools tab: for sale now, cheapest first, then the ones still to earn, by group |
| `PoolShopRow.tsx` | One pool there: its size, who's in it, and its price or what puts it on sale |
| `PoolBuySheet.tsx` | Buying a pool right where you hit it (New game's pool picker) |
| `PoolPlayersPeek.tsx` | A pool's players, loaded on the first look |
| `ShopLink.tsx` | A line pointing to the Shop's tab for what's on this screen |
| `ShopNudge.tsx` | One line under a game's results when the player's coins cover something locked |
