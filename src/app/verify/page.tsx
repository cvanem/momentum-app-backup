"use client";

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useClerk } from '@clerk/nextjs';

export default function VerifyPage() {
  const router = useRouter();
  // Avoid `useSearchParams` to prevent CSR-suspense prerender issues;
  // we'll read the URL search params client-side when needed.
  const clerk = useClerk();

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        // Let Clerk process the redirect callback / email-link verification.
        // The Clerk client will inspect the URL/search params as needed.
        if (clerk && typeof clerk.handleRedirectCallback === 'function') {
          // Call with an empty params object to satisfy the newer SDK signature
          await clerk.handleRedirectCallback({} as any);
        } else if (clerk && typeof clerk.handleEmailLinkVerification === 'function') {
          // Fallback for older SDKs: call with an empty params object
          await clerk.handleEmailLinkVerification({} as any);
        }
      } catch (err) {
        // ignore — we'll still attempt to route the user
        // console.error('Clerk redirect handling failed', err);
      } finally {
        if (!mounted) return;
        // If Clerk left a target path in the query, prefer it, otherwise go to dashboard
        let redirectTo = '/dashboard';
        try {
          if (typeof window !== 'undefined') {
            const params = new URLSearchParams(window.location.search);
            const val = params.get('redirect_url');
            if (val) redirectTo = val;
          }
        } catch (e) {
          // ignore
        }
        router.replace(redirectTo);
      }
    })();
    return () => { mounted = false; };
  }, [clerk, router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
      <div className="text-slate-600">Signing you in…</div>
    </div>
  );
}
