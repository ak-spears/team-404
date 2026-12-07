import Link from 'next/link';

/** Any unknown URL, and every notFound() call (e.g. an order id that doesn't exist). */
export default function NotFound() {
  return (
    <>
      <h1>Page not found</h1>
      <p className="muted">We couldn&apos;t find that page. The link may be mistyped or out of date.</p>
      <p>
        <Link href="/">Back to the home page</Link>
      </p>
    </>
  );
}
