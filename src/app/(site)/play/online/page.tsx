import { redirect } from "next/navigation";
import { ONLINE_HREF } from "@/domain/modes/catalog";

/** Online lives on New game now, with Online picked. */
export default function OnlinePage() {
  redirect(ONLINE_HREF);
}
