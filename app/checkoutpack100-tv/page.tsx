import { redirect } from "next/navigation";
import { CHECKOUT_TV_CARROS } from "@/lib/constants";

export default function CheckoutPack100TvPage() {
  redirect(CHECKOUT_TV_CARROS);
}
