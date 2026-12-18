import Link from "next/link";
import { notFound } from "next/navigation";
import { guides } from "../guides";
import Tool from "../Tool";
import Directory from "../Directory";
import s from "../tools.module.css";

export const dynamicParams = false;
export function generateStaticParams() {
  return guides.map(({ slug }) => ({ slug }));
}
type Props = { params: Promise<{ slug: string }> };
async function guideFor({ params }: Props) {
  const { slug } = await params;
  return guides.find((g) => g.slug === slug) ?? notFound();
}
export async function generateMetadata(props: Props) {
  const { title, description, slug } = await guideFor(props);
  const url = "/calculators/" + slug;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      type: "website",
      siteName: "Agent Money Tracker",
    },
  };
}
export default async function Calculator(props: Props) {
  const g = await guideFor(props);
  return (
    <main className={s.page}>
      <header>
        <Link className={s.crumb} href="/commission-calculator#tools">
          ← All calculators
        </Link>
        <h1>{g.title}</h1>
        <p>{g.description}</p>
      </header>
      <Tool key={g.model} model={g.model} hint={g.hint} />
      <p className={s.disclaimer}>
        Independent planning estimate. Rates and fees are editable examples.
        Enter your own agreement manually. No brokerage connection or
        endorsement. This tool does not calculate tax liability or provide tax
        advice.
      </p>
      <div className={s.guide}>
        <section>
          <h2>How the example works</h2>
          <p>{g.example}</p>
        </section>
        <section>
          <h2>{g.question}</h2>
          <p>{g.answer}</p>
          {g.source && (
            <a href={g.source[1]} target="_blank" rel="noopener noreferrer">
              {g.source[0]} ↗
            </a>
          )}
          {g.model === "expenses" && (
            <Link href="/agent-expense-worksheet">
              Open the expense worksheet →
            </Link>
          )}
        </section>
      </div>
      <h2>More calculators for real estate agents</h2>
      <Directory exclude={g.slug} />
    </main>
  );
}
