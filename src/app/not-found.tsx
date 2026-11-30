import Link from "next/link";

export default function NotFound() {
  return (
    <main className="tool-panel">
      <h1>Page not found</h1>
      <p>Check the link or return to the homepage.</p>
      <Link className="action" href="/">
        Go to homepage
      </Link>
    </main>
  );
}
