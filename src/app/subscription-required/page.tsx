import { redirect } from "next/navigation";
import { returnPath } from "../../lib/offer";

export default async function SubscriptionRequired({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  redirect(returnPath((await searchParams).next ?? null));
}
