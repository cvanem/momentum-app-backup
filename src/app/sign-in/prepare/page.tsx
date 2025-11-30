"use client";

import { useEffect } from 'react';

export default function SignInPrepare() {
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const redirectTo = params.get('redirectTo');
      if (redirectTo) {
        try { localStorage.setItem('postSignInRedirect', redirectTo); } catch (e) {}
      }
    } catch (e) {
      // ignore
    }
    // Forward to the actual sign-in page which mounts Clerk's <SignIn />
    try { window.location.replace('/sign-in'); } catch (e) { window.location.href = '/sign-in'; }
  }, []);

  return <div className="min-h-screen flex items-center justify-center">Preparing sign-in…</div>;
}
