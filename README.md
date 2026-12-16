This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Agent CRM

Sign in with the verified Closing Circle operator account. Open **Agent CRM** from the avatar menu or visit `/admin`. Save a contact, choose **Closing Circle** or **Stripe promo**, then prepare and review the invitation. Only the final **Confirm send** action submits an email. Each contact can receive one invitation of each type. Personal opening lines go in the email. Notes stay in the CRM.

- **Closing Circle** reuses the existing personal link if the email was enrolled previously. The recipient can share right away using the prefilled email button. They claim the link by signing up at `/partners#join` with the same verified email.
- **Stripe promo** creates a real code in the configured Stripe account when you click **Create Stripe code**. It gives 20%, 30% or 50% off one payment, expires after 30 days and can be redeemed once by whoever has the code. The signup link carries it to Checkout. A code redemption does not guarantee payment after a trial.
- **Check claim** and **Check redemption** refresh the contact from Firebase and Stripe on demand. Sent means Resend accepted the request. Check the message ID in Resend for delivery. If a send is unconfirmed, check Resend before retrying the identical preview within 23 hours.

### Server configuration

Use the existing Firebase Admin credentials and `CIRCLE_OPERATOR_EMAIL`. Verify the production Firestore rules deny all client access to `privatePrograms/{document=**}`, including the new `privatePrograms/closingCircle/contacts` collection. The server uses the Admin SDK. No public client rules are needed.

| Server variable | Purpose |
| --- | --- |
| `RESEND_API_KEY` | Sending key for the verified domain |
| `RESEND_FROM` | Sender on that domain, for example `David at Agent Money Tracker <david@agentmoneytracker.com>` |
| `OUTREACH_POSTAL_ADDRESS` | Business mailing address shown in invitation footers |
| `RESEND_REPLY_TO` | Optional reply address, defaults to `support@agentmoneytracker.com` |
| `STRIPE_SECRET_KEY`, `STRIPE_PRODUCT_ID` | Existing Stripe account and subscription product shared by both plan prices |

Keep credentials server-side. Set the variables before deploying. Use a separate Firebase project and Stripe test key for QA. The invitation links point to the public production domain. Until mail is configured, admins can still prepare and copy links. Confirm permission before sending. Unsubscribing blocks future CRM invitations for the email without changing a subscription or referral.

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
