import AccountFlow from "../../components/AccountFlow";
import { cookies } from "next/headers";
import { validCode } from "@/lib/closingCircle";
export default async function Signup({ searchParams }: { searchParams: Promise<{ plan?: string; free?: string }> }) {
  const bonus = validCode((await cookies()).get("amt_circle")?.value);
  const { plan, free } = await searchParams;
  const cardFree = free === "1" || (!bonus && plan !== "monthly" && plan !== "yearly");
  return <AccountFlow key={cardFree ? "free" : plan ?? "referral"} signup partnerOffer={bonus} cardFree={cardFree} />;
}
