import Image from "next/image";
import type { ReactNode } from "react";
import styles from "./StoryCover.module.css";

export default function StoryCover({ image, eyebrow, title, children }: {
  image: string;
  eyebrow: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className={styles.cover} aria-labelledby="story-title">
      <Image src={image} alt="" fill priority sizes="(max-width: 1160px) 100vw, 1160px" />
      <div className={styles.copy}>
        <p className={styles.eyebrow}>{eyebrow}</p>
        <h1 id="story-title">{title}</h1>
        {children}
      </div>
    </section>
  );
}
