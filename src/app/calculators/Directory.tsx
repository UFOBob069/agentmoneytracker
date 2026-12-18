import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { guides } from "./guides";
import s from "./tools.module.css";

export default function Directory({ exclude }: { exclude?: string }) {
  return (
    <nav className={s.directory} aria-label="Agent calculators">
      {guides
        .filter((g) => g.slug !== exclude)
        .map((g) => (
          <Link key={g.slug} href={"/calculators/" + g.slug}>
            <span>{g.title}</span>
            <ArrowUpRight size={19} />
          </Link>
        ))}
    </nav>
  );
}
