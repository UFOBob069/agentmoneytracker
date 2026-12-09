"use client";

import { useEffect, useRef, useState } from "react";
import { Play, RotateCcw } from "lucide-react";
import { track } from "../lib/offer";
import Link from "next/link";
import styles from "./DashboardDemo.module.css";

const chapters = [
  { start: 0, time: "0:00", title: "Enter the deal" },
  { start: 6, time: "0:06", title: "Apply the split" },
  { start: 15, time: "0:15", title: "Track an expense" },
];

export default function DashboardDemo({ calculatorHref = "#calculator" }: { calculatorHref?: string }) {
  const player = useRef<HTMLVideoElement>(null);
  const touched = useRef(false);
  const queuedSeek = useRef<number | null>(null);
  const [started, setStarted] = useState(false);
  const [ended, setEnded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [chapter, setChapter] = useState(0);

  useEffect(() => {
    const video = player.current;
    if (!video || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) {
          if (!video.paused) video.pause();
          return;
        }
        if (
          entry.intersectionRatio < 0.65 ||
          touched.current ||
          window.matchMedia("(prefers-reduced-motion: reduce)").matches
        )
          return;
        touched.current = true;
        void video.play().catch(() => {
          /* The play button remains available. */
        });
      },
      { threshold: [0, 0.65] },
    );
    observer.observe(video);
    return () => observer.disconnect();
  }, []);

  function playFrom(seconds: number) {
    const video = player.current;
    if (!video) return;
    track("demo_interaction", { chapter_start: seconds });
    touched.current = true;
    if (video.readyState >= 1) video.currentTime = seconds;
    else queuedSeek.current = seconds;
    void video.play().catch(() => {
      if (video.error) setFailed(true);
    });
  }

  return (
    <section aria-labelledby="demo-title" className={styles.section}>
      <div className={styles.intro}>
        <div>
          <p className="eyebrow">Product walkthrough · 23 seconds</p>
          <h2 data-funnel-section="demo" id="demo-title">Follow a $400,000 closing.</h2>
        </div>
        <p>
          See a commission turn into take-home pay, then watch what one MLS bill
          does to the balance.
        </p>
      </div>
      <div className={styles.player}>
        <video
          ref={player}
          muted
          playsInline
          controls={started && !ended}
          preload="none"
          aria-label="Follow a sample closing from sale price to net income"
          poster="/walkthrough/closing-poster.webp"
          onLoadedMetadata={() => {
            if (player.current && queuedSeek.current !== null) {
              player.current.currentTime = queuedSeek.current;
              queuedSeek.current = null;
            }
          }}
          onPlay={() => {
            touched.current = true;
            setStarted(true);
            setEnded(false);
          }}
          onTimeUpdate={(e) => {
            const t = e.currentTarget.currentTime;
            setChapter(
              t >= chapters[2].start ? 2 : t >= chapters[1].start ? 1 : 0,
            );
          }}
          onEnded={() => setEnded(true)}
          onError={() => setFailed(true)}
        >
          <source src="/walkthrough/closing.mp4" type="video/mp4" />
          <track
            kind="captions"
            src="/walkthrough/closing.vtt"
            srcLang="en"
            label="English"
          />
        </video>
        {(!started || ended) && !failed && (
          <button className={styles.play} onClick={() => playFrom(0)}>
            {ended ? (
              <RotateCcw size={19} aria-hidden="true" />
            ) : (
              <Play size={19} fill="currentColor" aria-hidden="true" />
            )}
            {ended ? "Replay walkthrough" : "Play walkthrough"}
          </button>
        )}
      </div>
      {!failed && (
        <div className={styles.chapters} aria-label="Walkthrough chapters">
          {chapters.map((item, i) => (
            <button
              key={item.start}
              type="button"
              onClick={() => playFrom(item.start)}
              aria-current={started && chapter === i ? "step" : undefined}
            >
              <span>{item.time}</span>
              {item.title}
            </button>
          ))}
        </div>
      )}
      {failed && (
        <p role="status">
          Video playback is unavailable. Read the walkthrough below or{" "}
          <Link href={calculatorHref}>try the calculator</Link>.
        </p>
      )}
      <details className={styles.transcript}>
        <summary>Read the walkthrough</summary>
        <ol>
          <li>
            A $400,000 sale at a negotiated 3% commission earns $12,000 in gross
            commission.
          </li>
          <li>
            A 20% brokerage share takes $2,400. Subtract a $300 fee and reserve
            25% of the remaining $9,300 for taxes. Estimated take-home is
            $6,975.
          </li>
          <li>
            Record $85 in MLS dues. The dashboard shows $6,890 after that cash
            expense.
          </li>
        </ol>
      </details>
    </section>
  );
}
