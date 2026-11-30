import type Stripe from "stripe";
// Older subscriptions may carry the Firebase UID on the subscription only.
export async function ownsBillingCustomer(
  client: Stripe,
  customerId: string,
  uid: string,
) {
  const customer = await client.customers.retrieve(customerId);
  if (customer.deleted) return false;
  if (customer.metadata.userId) return customer.metadata.userId === uid;
  for await (const sub of client.subscriptions.list({
    customer: customerId,
    status: "all",
    limit: 100,
  })) {
    if (sub.metadata.userId === uid) return true;
  }
  return false;
}
