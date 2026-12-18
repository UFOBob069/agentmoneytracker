import type { Model } from "@/lib/agentTools";
type Guide = {
  model: Model;
  slug: string;
  title: string;
  description: string;
  hint: string;
  example: string;
  question: string;
  answer: string;
  source?: [string, string];
};
export const guides: Guide[] = [
  {
    model: "exp",
    slug: "exp-realty-commission-split-cap",
    title: "eXp Realty commission split & cap calculator",
    description:
      "See how much of your next eXp commission goes toward your cap and how much stays with you when a sale crosses it.",
    hint: "Use your cap and company dollar paid in the same anniversary year. Include review, risk management and any capped transaction fee due on this sale in other fees.",
    example:
      "A $400,000 sale at 2.5% produces $10,000 in gross commission. With a 20% broker share, you’d normally pay $2,000. If you’ve paid $14,900 toward a $16,000 cap, only $1,100 goes toward the split. You keep an extra $900 before other fees and taxes.",
    question: "Will I keep the entire commission after I cap?",
    answer:
      "Set the amount already paid equal to your cap to remove the split. Check your settlement statement for transaction fees that still apply. Enter those separately so you can compare a capped closing with your last one.",
    source: [
      "eXp’s overview of capped transaction fees",
      "https://join.exprealty.com/wp-content/uploads/2024/08/eXp-Realty-US-ICON-Program-Overview.pdf#page=8",
    ],
  },
  {
    model: "kw",
    slug: "keller-williams-commission-split-royalty",
    title: "Keller Williams commission & royalty calculator",
    description:
      "Calculate your KW take-home with separate limits for Market Center company dollar and franchise royalty.",
    hint: "Find both balances in Command under My Profile and select your Market Center. Enter the amount remaining for each. Use zero for a cap you’ve reached.",
    example:
      "On $10,000 of gross commission, a 30% company split and 6% royalty would be $3,000 and $600. With $1,200 and $250 left on the two caps, the deductions fall to $1,450 combined. That leaves $8,550 before other fees and taxes.",
    question: "What if I hit one KW cap before the other?",
    answer:
      "Each percentage applies to gross commission up to its own remaining balance. A zero company dollar balance stops that deduction while the royalty can continue. Check the anniversary dates separately and use the balances that apply on closing day.",
    source: [
      "KW’s guide to finding both caps in Command",
      "https://answers.kw.com/hc/en-us/articles/29894640435091-View-Your-Cap-Status-in-Command",
    ],
  },
  {
    model: "real",
    slug: "real-brokerage-commission-cap",
    title: "Real Brokerage commission cap calculator",
    description:
      "Estimate the Real split, cap balance and post-cap transaction fee on an individual U.S. home sale.",
    hint: "For one agent on a standard sale. Enter compliance charges and any annual fee installment in other fees. The post-cap fee has its own field.",
    example:
      "With $200 left on a $12,000 cap and $10,000 in gross commission, the example applies $200 to your cap and $85 to the transaction fee. Together they meet the $285 sale fee. A separate $50 charge brings the total to $335 before taxes.",
    question: "What happens on a sale after I cap?",
    answer:
      "Once the balance is zero, the example charges the smaller of your post-cap fee or the uncapped percentage amount. Adjust the fee for your own plan. This estimate excludes special arrangements for teams, co-agents, referrals and leases.",
    source: [
      "Real’s post-cap and capping transaction rules",
      "https://support.therealbrokerage.com/hc/en-us/articles/14360001820055-What-is-the-Post-Cap-Transaction-Fee",
    ],
  },
  {
    model: "remax",
    slug: "remax-desk-fee-commission-split",
    title: "RE/MAX desk fee & commission calculator",
    description:
      "See what your RE/MAX desk fee costs per closing and compare it with a higher percentage split at your expected sales volume.",
    hint: "Use your local office agreement. Enter zero for either a split or desk fee that doesn’t apply. Change your closing count to see the effect of a slower month.",
    example:
      "A $750 monthly desk fee costs $375 per sale at two closings a month. Add a 5% broker share on a $10,000 commission and the combined cost is $875 per closing. At one closing, that cost rises to $1,250.",
    question: "When does a smaller split cover the desk fee?",
    answer:
      "Suppose the other plan charges 10% with no desk fee. Moving to 5% saves $500 on a $10,000 commission. Two sales cover a $750 monthly desk fee with $250 left over, assuming all other charges are equal.",
    source: [
      "RE/MAX’s overview of office fees and split models",
      "https://join.remax.com/about-us/",
    ],
  },
  {
    model: "tax",
    slug: "real-estate-agent-commission-tax",
    title: "Real estate agent commission tax calculator",
    description:
      "Plan what to set aside from a 1099 commission check after your broker split and closing costs. Subtract what you’ve already saved.",
    hint: "Enter a planning percentage you choose with your tax professional. The amount already set aside should be for this closing alone.",
    example:
      "A $10,000 commission less a $2,000 broker share and $150 in fees leaves $7,850. A 25% savings target is $1,962.50. If you’ve already moved $800 into savings, the remaining transfer is $1,162.50.",
    question: "Is this my quarterly estimated tax payment?",
    answer:
      "This is a per-check savings target. Your actual payment can depend on annual income, deductions, self-employment tax, withholding and previous payments. Review the IRS worksheet and any state requirements with a tax professional.",
    source: [
      "IRS estimated tax guidance and Form 1040-ES",
      "https://www.irs.gov/businesses/small-businesses-self-employed/estimated-taxes",
    ],
  },
  {
    model: "income",
    slug: "real-estate-agent-monthly-income",
    title: "Real estate agent monthly income calculator",
    description:
      "Compare your expected monthly take-home with your income goal after splits, business costs and a tax set-aside.",
    hint: "Use a typical sale price and commission for the month. Keep per-deal expenses in closing fees and enter fixed costs once for the whole month.",
    example:
      "Two $400,000 sales at 2.5% generate $20,000 of commission. A 20% split takes $4,000. Subtract $300 in closing fees and $600 in monthly overhead. After setting aside 25%, you have $11,325, or $3,325 above an $8,000 goal.",
    question: "What if one closing slips into next month?",
    answer:
      "Reduce the closing count by one and leave monthly costs unchanged. In this example a single closing leaves $5,437.50, a shortfall of $2,562.50. If no deals close, budget for the full month’s overhead plus personal spending from available cash.",
  },
  {
    model: "expenses",
    slug: "real-estate-agent-expenses",
    title: "Real estate agent expense calculator",
    description:
      "Turn annual MLS dues, E&O insurance, monthly subscriptions and listing expenses into a cost per closing.",
    hint: "Enter annual and monthly bills only once. Use the average photography, signage and staging cost for one sale. Leave those items out of other closing fees.",
    example:
      "Annual dues of $1,200 and insurance of $480 average $140 a month. Add $200 for software and marketing. At two closings per month, each covers $170 of fixed costs. Add $450 in listing costs and $150 in transaction fees for a total of $770 per deal.",
    question: "Why is my broker split separate from expenses?",
    answer:
      "Keeping the split separate shows the cost of running your business even if your split changes. The monthly allocation is a planning amount. Use actual payment dates and receipts in your expense records to avoid counting the same bill twice.",
  },
];
