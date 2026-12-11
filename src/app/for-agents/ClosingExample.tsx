"use client";

import { useState } from "react";
import Image from "next/image";
import { percentageClosing } from "../../lib/commission";
import { track } from "../../lib/offer";
import styles from "./landing.module.css";

const dollars = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});
const splits = [
  { label: "70 / 30", share: 30 },
  { label: "80 / 20", share: 20 },
  { label: "At cap", share: 0 },
];

export default function ClosingExample() {
  const [share, setShare] = useState(0);
  const example = percentageClosing({
    price: 600000,
    percent: 2.5,
    split: share,
    cap: Infinity,
    fees: 400,
    reserve: 25,
  });
  return (
    <aside
      id="closing-example"
      className={styles.frame}
      aria-labelledby="example-title"
    >
      <div className={styles.receipt}>
        <div className={styles.receiptHead}>
          <div>
            <p className={styles.kicker}>Example closing</p>
            <h2 id="example-title">Your closing statement</h2>
          </div>
          <Image
            src="/park-avenue.webp"
            alt=""
            width={124}
            height={83}
            className={styles.house}
          />
        </div>
        <p className={styles.caption}>
          $600,000 sale · 2.5% negotiated commission
        </p>
        <fieldset className={styles.split}>
          <legend>
            Try a split <span>(agent / brokerage)</span>
          </legend>
          <div>
            {splits.map((s) => (
              <button
                key={s.share}
                type="button"
                aria-pressed={share === s.share}
                onClick={() => {
                  if (share !== s.share) track("calculator_interaction", { placement: "closing_example" });
                  setShare(s.share);
                }}
              >
                {s.label}
              </button>
            ))}
          </div>
        </fieldset>
        <dl className={styles.lines}>
          <div>
            <dt>Gross commission</dt>
            <dd>{dollars.format(example.gross)}</dd>
          </div>
          <div>
            <dt>Brokerage share</dt>
            <dd>
              {example.brokerage > 0 && "−"}
              {dollars.format(example.brokerage)}
            </dd>
          </div>
          <div>
            <dt>Transaction fee</dt>
            <dd>−$400</dd>
          </div>
          <div>
            <dt>Set aside for taxes · 25%</dt>
            <dd>−{dollars.format(example.taxes)}</dd>
          </div>
        </dl>
        <p className={styles.net} aria-live="polite" aria-atomic="true">
          Estimated take-home{" "}
          <strong>{dollars.format(example.takeHome)}</strong>
        </p>
      </div>
    </aside>
  );
}
