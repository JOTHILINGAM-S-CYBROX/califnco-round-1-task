'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import ToastStack, { AdminToastItem } from '@/components/Toast';
import {
  Eye,
  EyeOff,
  AlertCircle,
  PackageCheck,
  Building2,
  Wrench,
  Loader2,
} from 'lucide-react';

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberSession, setRememberSession] = useState(true);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authStage, setAuthStage] = useState<'signing-in' | 'redirecting'>('signing-in');
  const [error, setError] = useState('');
  const [toasts, setToasts] = useState<AdminToastItem[]>([]);

  useEffect(() => {
    router.prefetch('/dashboard');
  }, [router]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showErrorToast = useCallback((message: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts([{ id, type: 'error', title: 'Sign-In Failed', message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSigningIn) return;

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError('Invalid credentials.');
      showErrorToast('Invalid credentials.');
      return;
    }

    setIsSigningIn(true);
    setAuthStage('signing-in');
    setError('');
    let didRedirect = false;

    try {
      const cred = await signInWithEmailAndPassword(auth, trimmedEmail, password);
      cred.user
        .getIdToken()
        .then((idToken) =>
          fetch('/api/notify-login', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${idToken}`,
            },
            keepalive: true,
          })
        )
        .catch(() => {});
      setAuthStage('redirecting');
      didRedirect = true;
      router.replace('/dashboard');
    } catch (err: any) {
      const code = String(err?.code || '');
      const message = code.includes('too-many-requests')
        ? 'Too many failed attempts. Please wait a few minutes and try again.'
        : 'Invalid credentials.';
      setError(message);
      showErrorToast(message);
    } finally {
      if (!didRedirect) {
        setIsSigningIn(false);
        setAuthStage('signing-in');
      }
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F5F0] text-[#1F2724] grid grid-cols-1 lg:grid-cols-12">
      <ToastStack toasts={toasts} onDismiss={dismissToast} />
      {/* Left Column: Focused Authentication Panel */}
      <div className="lg:col-span-5 flex flex-col justify-between px-6 py-8 sm:px-12 lg:px-14 xl:px-16 bg-[#EAEDE6] border-b lg:border-b-0 lg:border-r border-[#DCDFD6]">
        {/* Top Compact Brand Lockup */}
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-white border border-[#DCDFD6] flex items-center justify-center overflow-hidden p-0.5 shadow-card shrink-0">
              <img
                src="/logo.png"
                alt="Califnco logo"
                className="w-full h-full object-contain"
              />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[15px] font-bold tracking-tight text-[#1F2724]">
                Califnco
              </span>
              <span className="text-[#C8CEC3]">/</span>
              <span className="text-[13px] font-medium text-[#5E6B65]">
                Operations
              </span>
            </div>
          </div>
        </header>

        {/* Center Form Container */}
        <main className="w-full max-w-[360px] mx-auto my-12 lg:my-0">
          <div className="mb-7">
            <h1 className="text-2xl font-bold tracking-tight text-[#1F2724]">
              Sign in to admin
            </h1>
            <p className="mt-1.5 text-sm text-[#5E6B65] leading-relaxed">
              Manage orders, dealer approvals, and service dispatch.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-5 flex items-start gap-2.5 rounded-lg border border-[#E8C8C8] bg-[#F7E8E8] px-3.5 py-2.5 text-[13px] text-[#9B4242]"
            >
              <AlertCircle className="w-4 h-4 text-[#9B4242] shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4" noValidate>
            <div>
              <label
                htmlFor="admin-email"
                className="block text-[13px] font-semibold text-[#1F2724] mb-1.5"
              >
                Work email
              </label>
              <input
                id="admin-email"
                type="email"
                autoComplete="email"
                disabled={isSigningIn}
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (error) setError('');
                }}
                placeholder="admin@califnco.com"
                className="w-full h-10 px-3 text-sm bg-[#F4F5F0] border border-[#D4D9CE] rounded-xl text-[#1F2724] placeholder:text-[#7C8882] transition-colors focus:outline-none focus:bg-white focus:border-[#668B83] focus:ring-2 focus:ring-[#668B83]/20 disabled:opacity-60 disabled:cursor-not-allowed"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="admin-password"
                  className="block text-[13px] font-semibold text-[#1F2724]"
                >
                  Password
                </label>
              </div>
              <div className="relative">
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  disabled={isSigningIn}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="Enter your password"
                  className="w-full h-10 pl-3 pr-10 text-sm bg-[#F4F5F0] border border-[#D4D9CE] rounded-xl text-[#1F2724] placeholder:text-[#7C8882] transition-colors focus:outline-none focus:bg-white focus:border-[#668B83] focus:ring-2 focus:ring-[#668B83]/20 disabled:opacity-60 disabled:cursor-not-allowed"
                />
                <button
                  type="button"
                  disabled={isSigningIn}
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-0 px-3 flex items-center text-[#7C8882] hover:text-[#1F2724] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between pt-0.5">
              <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  disabled={isSigningIn}
                  checked={rememberSession}
                  onChange={(e) => setRememberSession(e.target.checked)}
                  className="w-3.5 h-3.5 rounded border-[#D4D9CE] text-[#668B83] focus:ring-[#668B83]/20 cursor-pointer disabled:opacity-50"
                />
                <span className="text-[13px] text-[#5E6B65]">
                  Keep me signed in
                </span>
              </label>
            </div>

            <button
              type="submit"
              disabled={isSigningIn}
              className="w-full h-10 mt-1 inline-flex items-center justify-center gap-2 bg-[#668B83] hover:bg-[#53746D] text-white text-sm font-semibold rounded-xl transition-colors focus:outline-none focus:ring-2 focus:ring-[#668B83] focus:ring-offset-2 disabled:opacity-80 disabled:cursor-not-allowed cursor-pointer"
            >
              {isSigningIn ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-white" />
                  <span>
                    {authStage === 'redirecting' ? 'Loading dashboard...' : 'Signing in...'}
                  </span>
                </>
              ) : (
                <span>Sign in</span>
              )}
            </button>
          </form>
        </main>

        {/* Quiet Utility Footer */}
        <footer className="flex items-center justify-between text-xs text-[#7C8882]">
          <span>&copy; 2026 Califnco Water Systems</span>
          <span>Admin Console</span>
        </footer>
      </div>

      {/* Right Column: Clean Editorial Context Canvas */}
      <aside className="hidden lg:flex lg:col-span-7 flex-col justify-between p-12 xl:p-16 bg-[#F4F5F0]">
        <div className="flex justify-end">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#EAEDE6] border border-[#DCDFD6] text-xs font-semibold text-[#55625D] shadow-card">
            <span>Califnco Operations Portal</span>
          </div>
        </div>

        <div className="max-w-lg mx-auto w-full">
          <div className="mb-6">
            <p className="text-xs font-bold uppercase tracking-wider text-[#668B83] mb-2">
              Califnco Operations Portal
            </p>
            <h2 className="text-2xl font-bold tracking-tight text-[#1F2724] leading-snug">
              Centralized control for retail fulfillment, wholesale partners, and field service.
            </h2>
          </div>

          <div className="bg-[#EAEDE6] rounded-2xl border border-[#DCDFD6] shadow-card divide-y divide-[#DCDFD6] overflow-hidden">
            <div className="p-4 sm:p-5 flex items-start gap-3.5">
              <div className="w-9 h-9 rounded-lg bg-[#E3ECE9] border border-[#C5D8D2] flex items-center justify-center text-[#53746D] shrink-0 mt-0.5">
                <PackageCheck className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#1F2724]">
                    Live Order Fulfillment
                  </h3>
                  <span className="text-[11px] font-medium text-[#5E6B65]">
                    Real-time stream
                  </span>
                </div>
                <p className="text-[13px] text-[#5E6B65] mt-0.5 leading-relaxed">
                  Track incoming checkout orders and transition shipments from Placed to Delivered.
                </p>
              </div>
            </div>

            <div className="p-4 sm:p-5 flex items-start gap-3.5">
              <div className="w-9 h-9 rounded-lg bg-[#F5EFE0] border border-[#E4D6B6] flex items-center justify-center text-[#8C7440] shrink-0 mt-0.5">
                <Building2 className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#1F2724]">
                    Wholesale Dealer Verification
                  </h3>
                  <span className="text-[11px] font-semibold text-[#8C7440] bg-[#F5EFE0] px-2 py-0.5 rounded border border-[#E4D6B6]">
                    Approval gate
                  </span>
                </div>
                <p className="text-[13px] text-[#5E6B65] mt-0.5 leading-relaxed">
                  Review dealer registrations and unlock wholesale bulk pricing in the mobile app instantly.
                </p>
              </div>
            </div>

            <div className="p-4 sm:p-5 flex items-start gap-3.5">
              <div className="w-9 h-9 rounded-lg bg-[#E3ECE9] border border-[#C5D8D2] flex items-center justify-center text-[#53746D] shrink-0 mt-0.5">
                <Wrench className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#1F2724]">
                    Field Service Desk
                  </h3>
                  <span className="text-[11px] font-medium text-[#5E6B65]">
                    Technician queue
                  </span>
                </div>
                <p className="text-[13px] text-[#5E6B65] mt-0.5 leading-relaxed">
                  Assign service engineers to filter replacements, installations, and RO maintenance visits.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-[#7C8882]">
          <span>Purifiers, Dispensers, Pumps, Filters &amp; Spares</span>
          <span>Order &amp; Service Operations</span>
        </div>
      </aside>
    </div>
  );
}
