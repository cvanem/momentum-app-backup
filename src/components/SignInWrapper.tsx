"use client";

import React, { useEffect } from 'react';
import { SignIn, useUser } from '@clerk/nextjs';
import { useRouter } from 'next/navigation';

export default function SignInWrapper() {
  const { isSignedIn } = useUser();
  const router = useRouter();

  useEffect(() => {
    if (!isSignedIn) return;
    try {
      const params = new URLSearchParams(window.location.search);
      let redirectTo = params.get('redirectTo') || '';
      if (!redirectTo) {
        const hash = window.location.hash || '';
        if (hash) {
          try {
            const hashParams = new URLSearchParams(hash.replace(/^#/, '?'));
            redirectTo = hashParams.get('redirectTo') || '';
          } catch (e) {}
        }
      }
      if (!redirectTo) {
        try { redirectTo = localStorage.getItem('postSignInRedirect') || ''; } catch (e) { redirectTo = ''; }
      }
      if (!redirectTo) redirectTo = '/';
      try { localStorage.removeItem('postSignInRedirect'); } catch (e) {}
      router.replace(redirectTo);
    } catch (e) {
      router.replace('/');
    }
  }, [isSignedIn, router]);

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md">
                <SignIn routing="hash" />
      </div>
    </div>
  );
}
