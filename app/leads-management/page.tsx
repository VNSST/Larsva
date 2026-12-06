import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { LEADS_COOKIE, isValidSession } from '@/lib/leadsAuth';
import LoginForm from './LoginForm';
import { logout } from './actions';

// Private page: not linked anywhere, not in the sitemap, and kept out of search results.
export const metadata: Metadata = {
  title: 'Leads management',
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
};

export default async function LeadsManagementPage() {
  const signedIn = isValidSession((await cookies()).get(LEADS_COOKIE)?.value);

  if (!signedIn) {
    return (
      <section className="section-dark flex min-h-screen items-center pb-20 pt-[120px]">
        <div className="container-site">
          <div className="card mx-auto max-w-[420px] p-6 md:p-8">
            <p className="eyebrow">Private</p>
            <h1 className="mt-3 text-2xl font-bold">Leads management</h1>
            <p className="mb-6 mt-2 text-[var(--color-ink-2)]">Enter the password to continue.</p>
            <LoginForm />
          </div>
        </div>
      </section>
    );
  }

  return (
    <>
      <section className="page-hero">
        <div className="container-site flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="eyebrow">Private</p>
            <h1 className="h-display mt-4">
              Leads <span className="text-gradient">management</span>
            </h1>
          </div>
          <form action={logout}>
            <button type="submit" className="btn btn-outline btn-sm">Sign out</button>
          </form>
        </div>
      </section>
      <section className="section">
        <div className="container-site">
          <div className="card-muted p-8 text-center text-[var(--color-ink-2)]">Content coming soon.</div>
        </div>
      </section>
    </>
  );
}
