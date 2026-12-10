import { Suspense } from "react";
import Shop from "@/components/shop/Shop";

/** The Shop: modes, pools and style for coins (src/components/shop/Shop). */
export default function ShopPage() {
  return (
    <Suspense>
      <Shop />
    </Suspense>
  );
}
