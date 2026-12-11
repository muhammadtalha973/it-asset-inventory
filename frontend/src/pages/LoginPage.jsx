import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getErrorMessage } from '../api/client';
import Icon from '../components/Icon';

const FEATURES = [
  { icon: 'assets', title: 'Every device in one place', text: 'Laptops, desktops, printers, UPS and network gear.' },
  { icon: 'wrench', title: 'Repairs and warranties', text: 'Track open repairs, costs and warranties about to expire.' },
  { icon: 'file', title: 'Works with Excel', text: 'Import your existing sheets and export any report.' },
];

export default function LoginPage() {
  const { login, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ username: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const redirectTo = location.state?.from?.pathname || '/';
  if (isAuthenticated) return <Navigate to={redirectTo} replace />;

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await login(form.username.trim(), form.password);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, 'Login failed.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-2">
      {/* Brand panel (hidden on small screens) */}
      <aside className="relative hidden overflow-hidden bg-gradient-to-br from-slate-900 via-slate-900 to-brand-900 p-12 text-white lg:flex lg:flex-col">
        {/* Soft decorative circles */}
        <div className="absolute -top-24 -right-24 h-96 w-96 rounded-full bg-brand-500/20 blur-3xl" aria-hidden="true" />
        <div className="absolute -bottom-32 -left-16 h-96 w-96 rounded-full bg-brand-400/10 blur-3xl" aria-hidden="true" />

        <div className="relative flex items-center gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-brand-400 to-brand-700 shadow-lg shadow-black/30">
            <Icon name="assets" className="h-6 w-6" />
          </div>
          <div className="leading-tight">
            <p className="font-semibold">IT Asset Inventory</p>
            <p className="text-sm text-slate-400">IT Directorate</p>
          </div>
        </div>

        <div className="relative my-auto max-w-md">
          <h2 className="text-4xl leading-tight font-semibold tracking-tight">
            Know where every device is, <span className="text-brand-400">and what state it's in.</span>
          </h2>
          <ul className="mt-10 space-y-6">
            {FEATURES.map((f) => (
              <li key={f.title} className="flex gap-4">
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/10 ring-1 ring-white/15">
                  <Icon name={f.icon} className="h-5 w-5 text-brand-400" />
                </div>
                <div>
                  <p className="font-medium">{f.title}</p>
                  <p className="text-sm text-slate-400">{f.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-slate-500">React · Node.js · Express · MongoDB</p>
      </aside>

      {/* Sign-in form */}
      <main className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm animate-fade-up">
          <div className="mb-8 lg:hidden">
            <div className="grid h-12 w-12 place-items-center rounded-xl bg-gradient-to-br from-brand-400 to-brand-700 text-white shadow-lg shadow-brand-900/30">
              <Icon name="assets" className="h-6 w-6" />
            </div>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Welcome back</h1>
          <p className="mt-1.5 text-sm text-slate-500">Sign in with your administrator account.</p>

          <form onSubmit={onSubmit} className="mt-8 space-y-5" noValidate>
            {error && (
              <div role="alert" className="flex gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                <Icon name="alert" className="h-5 w-5 shrink-0" />
                {error}
              </div>
            )}
            <div>
              <label htmlFor="username" className="label">Username</label>
              <input
                id="username"
                name="username"
                className="input py-2.5"
                autoComplete="username"
                value={form.username}
                onChange={onChange}
                required
                autoFocus
              />
            </div>
            <div>
              <label htmlFor="password" className="label">Password</label>
              <div className="relative">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  className="input py-2.5 pr-11"
                  autoComplete="current-password"
                  value={form.password}
                  onChange={onChange}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute inset-y-0 right-0 grid w-11 place-items-center text-slate-400 hover:text-slate-700"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  <Icon name="eye" className="h-[18px] w-[18px]" />
                </button>
              </div>
            </div>
            <button type="submit" className="btn-primary w-full py-2.5" disabled={busy || !form.username || !form.password}>
              {busy ? 'Signing in...' : 'Sign in'}
              {!busy && <Icon name="arrowRight" className="h-4 w-4" />}
            </button>
          </form>

          <p className="mt-10 flex items-center gap-2 text-xs text-slate-400">
            <Icon name="shield" className="h-4 w-4" /> Your session is protected with a signed token (JWT).
          </p>
        </div>
      </main>
    </div>
  );
}
