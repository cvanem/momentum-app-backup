"use client";

import React, { useEffect } from 'react';
import { SignIn, useUser } from '@clerk/nextjs';
import { useRouter } from 'next/navigation';

export default function SignInPage() {
  const { isSignedIn } = useUser();
  const router = useRouter();

  useEffect(() => {
    if (!isSignedIn) return;
    try {
      const params = new URLSearchParams(window.location.search);
      let redirectTo = params.get('redirectTo') || '';
      if (!redirectTo) {
        // Fallback: attempt to read from the hash (e.g. when Clerk uses hash routing)
        const hash = window.location.hash || '';
        if (hash) {
          try {
            const hashParams = new URLSearchParams(hash.replace(/^#/, '?'));
            redirectTo = hashParams.get('redirectTo') || '';
          } catch (e) {
            // ignore
          }
        }
      }
      if (!redirectTo) {
        // Final fallback: check localStorage (set by /sign-in/prepare)
        try { redirectTo = localStorage.getItem('postSignInRedirect') || ''; } catch (e) { redirectTo = ''; }
      }
      if (!redirectTo) redirectTo = '/';
      // Clear stored redirect after using it
      try { localStorage.removeItem('postSignInRedirect'); } catch (e) {}
      try { router.replace(redirectTo); } catch (e) { window.location.replace(redirectTo); }
    } catch (e) {
      try { router.replace('/'); } catch (e2) { window.location.replace('/'); }
    }
  }, [isSignedIn, router]);

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Use hash-based routing so Clerk does not require a root catch-all route. */}
        <SignIn routing="hash" />
      </div>
    </div>
  );
}
