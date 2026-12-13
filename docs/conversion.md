# Measuring first purchases

Use the first positive paid invoice as the purchase. A completed checkout starts a 30-day trial. Count unique new visitors who reach a first payment within 45 days of their first eligible visit. Group by the week of the first visit and compare only visitors who have had all 45 days to convert. Report counts alongside rates, especially when a few sales can move the result substantially.

The homepage, pricing signup, calculator, agent guide and expense worksheet emit `funnel_visit` with a random browser identifier. The calculator emits `calculator_save`, account creation emits `sign_up`, and the handoff to hosted Stripe Checkout emits `begin_checkout`. Stripe subscription metadata stores the same identifier. A browser that blocks storage or analytics, changes devices or clears its data may not match. Track the unmatched share separately when interpreting results. Payment methods, names, email addresses and financial entries are excluded from these analytics events.

## Run the reports

From the repository root, run `node scripts/purchase-baseline.cjs` with read-only Stripe access to the configured monthly and annual prices. It reports repeat payments and the share of mature subscriptions that reached a first positive invoice within 45 days. That denominator starts after checkout.

For visitor conversion, export first visits from the GA4 event export. Substitute your Analytics project and dataset in this BigQuery query. Export the result as JSON, keep it outside Git and run `node scripts/visitor-conversion.cjs first-visits.json`. The script reads Stripe invoices for the configured prices, includes only live positive payments, and outputs visitor cohorts without individual identifiers.

```sql
WITH visits AS (
  SELECT event_timestamp,
    (SELECT value.string_value FROM UNNEST(event_params) WHERE key = 'visitor_id') AS visitor_id
  FROM `PROJECT.DATASET.events_*`
  WHERE event_name = 'funnel_visit'
)
SELECT visitor_id, FORMAT_TIMESTAMP('%FT%TZ', TIMESTAMP_MICROS(MIN(event_timestamp)), 'UTC') AS first_seen
FROM visits WHERE visitor_id IS NOT NULL GROUP BY visitor_id
```

Capture the first instrumented cohort as the reference when an equivalent historical visitor baseline is unavailable. It can measure later iterations. To attribute lift to this redesign itself, run a concurrent old/new comparison or use a comparable pre-release cohort collected with the same definition. Compare traffic source, device, and plan mix. Track refunds, cancellations and second positive invoice alongside first payment.

## Trial activation and billing

The first successful save of a deal, expense or mileage entry requests verification from the app server. It writes the earliest observed entry for that user to `productActivation`. The Stripe webhook writes positive paid invoices to `billingInvoices` by invoice ID. Both paid invoice event names can arrive for the same invoice. Count distinct invoice IDs. Historical legacy records can lack attribution.

Production Firestore rules should permit users to read their own subscription and reserve writes to subscription status, checkout state, activation and billing invoice collections for the server. Check the deployed rules before rollout. Keep the current Firebase project, existing Stripe price IDs and webhook signing secret for this release. The production endpoint must receive checkout completion, subscription lifecycle updates and a paid-invoice event.

## Customer interviews

The dashboard feedback link invites voluntary replies. For interviews, sample paying customers and people who canceled separately. Ask them to walk through their last closing, show how they planned for the next bills, and describe the point when they chose to pay or leave. Ask for permission before attributing a quote. Prioritize problems seen in both the funnel and customer accounts.

## Google Ads

The campaign's primary goal is a confirmed 30-day trial. Its secondary purchase action measures the first positive USD invoice for an acquisition. The legacy welcome-page visit is observation only. Eligibility starts with a new production checkout for a customer with no subscription history. The signed Stripe webhook records the outcomes on the authenticated subscriber's billing record. Zero-dollar invoices, later renewals and test events do not create additional conversions.

The production Google tag sends these receipts when the subscriber opens the site in their checkout browser. It sends the amount, currency and a stable transaction ID. A subscriber who never returns after Stripe bills them can be absent from Google Ads. Use the Stripe cohort report above for complete payment counts. Google Ads attribution also requires an eligible ad interaction.

## Where paid landing-page visitors drop out

In GA4 Explore, create a funnel using indirectly followed steps. Start with `funnel_visit` on the destination path, then `trial_cta_click`, `signup_attempt`, `begin_checkout`, and `trial_started`. Use an open funnel for ads that land directly on signup and for returning signed-in visitors. Break down by device category and session manual ad content. Set a distinct `utm_content` on each creative alongside its source, medium and campaign. Visits without creative tags cannot reliably be assigned to an individual ad. Compare users reaching each step, rather than adding event counts.

Use a free-form exploration with Event name and Total users to check other paths. `landing_section_view` records a section heading at least half visible once per page visit. Historical `demo_interaction` events refer to the retired video. The homepage and For Agents calculator now report `placement` as `home` and `agents`, respectively. `calculator_interaction` and `calculator_save` distinguish trying the tool from attempting to save. `sign_up` counts successful new account creation. Compare `checkout_request` with `begin_checkout` to find failures creating a Stripe session. `signup_error`, `checkout_error`, and `checkout_cancel_return` identify failed attempts or a return from the Stripe cancel link. A visitor who closes the tab can leave without a cancel event.

Register event-scoped custom dimensions for `section_name`, `placement`, and `reason` to break down section visibility, CTA position, and signup errors. The events carry controlled labels. Form values and error messages are excluded. GA4 trial and purchase events use fresh Stripe-confirmed receipts observed by the browser. Use Stripe for a full billing count, including customers who never return after payment.
