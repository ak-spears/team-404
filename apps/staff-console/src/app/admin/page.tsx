import { redirect } from 'next/navigation';
import Link from 'next/link';
import { BASE_PATH } from '../../lib/base-path';
import { getStaffSession, hasAdminSession } from '../../lib/session';

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const session = await getStaffSession();
  if (!session) redirect('/login?next=/admin');

  if (!(await hasAdminSession())) {
    const { error } = await searchParams;
    return (
      <section className="admin-confirmation">
        <p className="admin-eyebrow">Crimson Copies · Administration</p>
        <h1>Admin sign in</h1>
        <p>Enter your administrator credentials to continue.</p>
        <form action={`${BASE_PATH}/api/admin/login`} method="post">
          <label htmlFor="admin-username">Username</label>
          <input
            id="admin-username"
            name="username"
            type="text"
            autoComplete="username"
            required
          />
          <label htmlFor="admin-password">Password</label>
          <input
            id="admin-password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
          />
          {error === 'invalid' && (
            <p className="admin-login-error" role="alert">
              Incorrect username or password.
            </p>
          )}
          <button type="submit">Sign in</button>
        </form>
        <p className="admin-demo-note" role="note">
          Admin credentials are configured on the server.
        </p>
      </section>
    );
  }

  return (
    <>
      <header className="admin-masthead">
        <p className="admin-eyebrow">Crimson Copies · Administration</p>
        <h1>Admin Home</h1>
        <p>Choose an area to manage the print shop.</p>
      </header>
      <p className="admin-demo-note" role="note">Admin session expires after four hours.</p>
      <nav className="admin-dashboard" aria-label="Admin tools">
        <Link className="admin-dashboard-option" href="/admin/assignments">
          <span className="admin-option-number">01</span>
          <span className="admin-option-title">Order Assignments</span>
          <span className="admin-option-description">
            Assign incoming orders to staff and review current workloads.
          </span>
          <span className="admin-option-action">
            Open assignments <span aria-hidden="true">→</span>
          </span>
        </Link>
        <Link className="admin-dashboard-option" href="/admin/analytics">
          <span className="admin-option-number">02</span>
          <span className="admin-option-title">Shop Insights</span>
          <span className="admin-option-description">
            Review weekly order volume, recorded sales, and popular services.
          </span>
          <span className="admin-option-action">
            View insights <span aria-hidden="true">→</span>
          </span>
        </Link>
        <Link className="admin-dashboard-option" href="/admin/staff">
          <span className="admin-option-number">03</span>
          <span className="admin-option-title">Staff Access</span>
          <span className="admin-option-description">
            Register UA emails for access through Google sign-in.
          </span>
          <span className="admin-option-action">
            Manage staff <span aria-hidden="true">→</span>
          </span>
        </Link>
        <Link className="admin-dashboard-option" href="/availability">
          <span className="admin-option-number">04</span>
          <span className="admin-option-title">Service Availability</span>
          <span className="admin-option-description">
            Mark services in or out of stock, with a note customers see.
          </span>
          <span className="admin-option-action">
            Manage availability <span aria-hidden="true">→</span>
          </span>
        </Link>
      </nav>
    </>
  );
}
