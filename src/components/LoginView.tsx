import { BrandLogo } from './BrandLogo.tsx';
import { useState, type FormEvent } from 'react';
import { useAuth } from '../context/AuthContext.tsx';
import { DashboardView } from './DashboardView.tsx';
import { PolicyLinks } from './PolicyPages.tsx';

declare const __HOSTED_PORTAL__: boolean;

const DEMO_ACCOUNTS = [
  { role: 'employee', label: 'Employee', email: 'employee@demo-portal.com', password: 'Password123!', name: 'Demo Employee' },
  { role: 'hr', label: 'HR', email: 'hr@demo-portal.com', password: 'Password123!', name: 'Demo HR Specialist' },
  { role: 'admin', label: 'Admin', email: 'admin@demo-portal.com', password: 'Password123!', name: 'Demo Administrator' },
] as const;

export function LoginView() {
  const { login, loginWithEmail, signUpWithEmail } = useAuth();
  const [preview, setPreview] = useState(false);
  const [register, setRegister] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function authenticate(action: () => Promise<void>) {
    setSubmitting(true);
    setError('');
    try {
      await action();
    } catch (failure: unknown) {
      const msg = failure instanceof Error ? failure.message : 'Sign-in failed. Please try again.';
      if (msg.includes('auth/unauthorized-domain')) {
        setError('Google Sign-In is unavailable for this domain. Use your portal email and password or contact your administrator.');
      } else {
        setError(msg);
      }
    } finally {
      setSubmitting(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const email = String(fields.get('email') ?? '').trim();
    const password = String(fields.get('password') ?? '');
    const name = String(fields.get('name') ?? '').trim();
    const role = String(fields.get('role') ?? 'employee');
    if (register && !name) {
      setError('Enter your name.');
      return;
    }
    void authenticate(() => register
      ? signUpWithEmail(email, password, name, role)
      : loginWithEmail(email, password));
  }

  function instantLogin(account: (typeof DEMO_ACCOUNTS)[number]) {
    void authenticate(async () => {
      try {
        await loginWithEmail(account.email, account.password);
      } catch {
        await signUpWithEmail(account.email, account.password, account.name, account.role);
      }
    });
  }

  if (preview) {
    return (
      <main className="mx-auto max-w-6xl px-5 py-8 sm:px-8">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <p className="text-sm text-slate-700">Dashboard preview · Fictional records</p>
          <button autoFocus onClick={() => setPreview(false)} className="text-sm font-bold text-indigo-700 underline underline-offset-4">Back to sign in</button>
        </div>
        <DashboardView token={null} role={null} preview />
        <footer className="mt-8 border-t border-slate-200 pt-4"><PolicyLinks /></footer>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center p-4 sm:p-8">
      <div className="workspace-login">
        <section className="workspace-intro">
          <BrandLogo />
          <div className="space-y-4">
            <h1 className="workspace-title">HR Master Portal</h1>
            <p className="max-w-xs text-sm leading-relaxed text-[#dbe8df]">Access employee records, attendance, leave, payroll, and recruiting.</p>
          </div>
          <button
            type="button"
            onClick={() => setPreview(true)}
            className="w-fit border-b border-indigo-400 pb-1 text-sm font-bold hover:border-white"
          >
            Preview the dashboard
          </button>
        </section>

        <section className="workspace-form" aria-labelledby="auth-heading">
          <h2 id="auth-heading" className="font-serif text-3xl">{register ? 'Create an account' : 'Sign in'}</h2>
          <form onSubmit={submit} className="mt-6 space-y-4 text-sm">
            {register && (
              <>
                <label className="block space-y-1.5">
                  <span className="font-bold">Full name</span>
                  <input name="name" autoComplete="name" required className="workspace-input" />
                </label>
                <label className="block space-y-1.5">
                  <span className="font-bold">Role</span>
                  <select name="role" defaultValue="employee" className="workspace-input">
                    <option value="employee">Employee</option>
                    <option value="hr">HR Specialist</option>
                    <option value="admin">Administrator</option>
                  </select>
                </label>
              </>
            )}
            <label className="block space-y-1.5">
              <span className="font-bold">Work email</span>
              <input name="email" type="email" autoComplete="email" required className="workspace-input" />
            </label>
            <label className="block space-y-1.5">
              <span className="font-bold">Password</span>
              <input name="password" type="password" autoComplete={register ? 'new-password' : 'current-password'} required minLength={register ? 6 : undefined} className="workspace-input" />
            </label>
            {error && <p role="alert" className="border border-red-200 bg-red-50 p-3 text-xs text-red-800">{error}</p>}
            <button disabled={submitting} className="w-full rounded-sm bg-indigo-700 px-4 py-2.5 font-bold text-white hover:bg-indigo-800 disabled:opacity-60 cursor-pointer">
              {submitting ? 'Please wait…' : register ? 'Create account' : 'Sign in'}
            </button>
          </form>

          <button type="button" onClick={() => void authenticate(login)} disabled={submitting} className="mt-3 w-full rounded-sm border border-slate-200 px-4 py-2.5 text-sm font-bold hover:bg-slate-50 disabled:opacity-60 cursor-pointer">
            Continue with Google
          </button>

          {!__HOSTED_PORTAL__ && (<>
          <div className="mt-5 border-t border-slate-200 pt-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Instant Demo Access</p>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.role}
                  type="button"
                  disabled={submitting}
                  onClick={() => instantLogin(acc)}
                  className="rounded-sm border border-slate-200 bg-slate-50 px-2 py-2 text-xs font-bold text-slate-900 hover:border-indigo-500 hover:bg-indigo-50 disabled:opacity-60 cursor-pointer"
                  id={`btn-instant-${acc.role}`}
                >
                  {acc.label}
                </button>
              ))}
            </div>
            <p className="mt-2 text-[11px] text-slate-500 leading-relaxed">
              Demo password: <code className="font-mono font-bold">Password123!</code> ·{' '}
              <code className="font-mono">employee@</code> / <code className="font-mono">hr@</code> / <code className="font-mono">admin@demo-portal.com</code>
            </p>
          </div>

          <button
            type="button"
            onClick={() => { setRegister(!register); setError(''); }}
            disabled={submitting}
            className="mt-4 text-sm text-indigo-700 underline underline-offset-4 cursor-pointer"
          >
            {register ? 'Back to sign in' : 'Create an account'}
          </button>
          </>)}
          <footer className="mt-6 border-t border-slate-200 pt-4 text-slate-700"><PolicyLinks /></footer>
        </section>
      </div>
    </main>
  );
}
