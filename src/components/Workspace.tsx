import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

export function WorkspaceHeading({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <header className="workspace-heading">
      <div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {children}
    </header>
  );
}

export function Metric({
  icon: Icon,
  label,
  detail,
  children,
}: {
  icon: LucideIcon;
  label: string;
  detail: string;
  children: ReactNode;
}) {
  return (
    <div className="workspace-metric">
      <dt>
        <Icon aria-hidden="true" size={18} />
        {label}
      </dt>
      <dd>{children}</dd>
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
