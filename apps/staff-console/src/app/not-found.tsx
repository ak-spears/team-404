import Link from 'next/link';

/** Any unknown /staff/* URL. <Link> is basePath-aware, so "/" is the staff queue at /staff. */
export default function NotFound() {
  return (
    <>
      <h1>Page not found</h1>
      <p className="muted">That staff page doesn&apos;t exist, or the link is out of date.</p>
      <p>
        <Link href="/">Back to the order queue</Link>
      </p>
    </>
  );
}
