import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Plus } from "lucide-react";
import Link from "next/link";

const wholeDollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const withCents = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export function dollars(value: number) {
  if (!Number.isFinite(value)) return "—";
  const format = Math.round(value * 100) % 100 === 0 ? wholeDollars : withCents;
  return format.format(value);
}

export function WorkspaceHeading({
  title,
  description,
  action,
  children,
}: {
  title: string;
  description: string;
  action?: { href: string; label: string };
  children?: ReactNode;
}) {
  const ActionLink = action?.href.startsWith("#") ? "a" : Link;
  return (
    <header className="workspace-heading">
      <div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {(action || children) && (
        <div className="workspace-actions">
          {action && (
            <ActionLink className="action small" href={action.href}>
              <Plus size={18} strokeWidth={2.5} aria-hidden="true" />
              {action.label}
            </ActionLink>
          )}
          {children}
        </div>
      )}
    </header>
  );
}

export function Metric({
  icon: Icon,
  label,
  detail,
  featured,
  children,
}: {
  icon: LucideIcon;
  label: string;
  detail: string;
  featured?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="workspace-metric" data-featured={featured}>
      <dt>
        <Icon aria-hidden="true" size={18} />
        {label}
      </dt>
      <dd className="metric-value">{children}</dd>
      <dd className="metric-detail">{detail}</dd>
    </div>
  );
}

export function WorkspaceReadError() {
  return (
    <main className="tool-panel" role="alert">
      <h1>Couldn’t load your workspace</h1>
      <p>Check your connection and try again.</p>
      <button className="action" onClick={() => window.location.reload()}>
        Try again
      </button>
    </main>
  );
}
