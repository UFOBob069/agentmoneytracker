function cents(value: number) {
  return Math.round(value * 100) / 100;
}
export function percentageClosing({
  price,
  percent,
  split,
  cap,
  royalty = 0,
  royaltyCap = 0,
  fees,
  reserve,
}: {
  price: number;
  percent: number;
  split: number;
  cap: number;
  royalty?: number;
  royaltyCap?: number;
  fees: number;
  reserve: number;
}) {
  const gross = cents((price * percent) / 100);
  const brokerage = cents(
    Math.min(cents((gross * split) / 100), Math.max(0, cap)),
  );
  const royaltyUsed = cents(
    Math.min(cents((gross * royalty) / 100), Math.max(0, royaltyCap)),
  );
  const before = cents(gross - brokerage - royaltyUsed - fees);
  const taxes = cents((Math.max(0, before) * reserve) / 100);
  return {
    gross,
    brokerage,
    royaltyUsed,
    before,
    taxes,
    takeHome: cents(before - taxes),
  };
}
