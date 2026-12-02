import AccountFlow from "../../components/AccountFlow";
import { cookies } from "next/headers";
import { validCode } from "@/lib/closingCircle";
export default async function Signup() {
  const bonus = validCode((await cookies()).get("amt_circle")?.value);
  return <AccountFlow signup partnerOffer={bonus} />;
}
