import { postAsUser } from "./getAccessToken";

/** Buy a pool with coins (the server checks it's for sale to this player, and the price). */
export function buyPool(id: string) {
  return postAsUser("/api/purchase", { kind: "pool", id });
}
