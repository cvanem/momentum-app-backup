import { auth } from '@clerk/nextjs/server';
import { findUserById } from '../lib/db-api';
import React from 'react';

export default async function Page({ searchParams }: { searchParams?: any }) {
  const sp = await searchParams;
  const a = await auth();
  const userId = (a as any)?.userId;
  // Inject a minimal inline script that will run before React hydration.
  // This allows the browser to read `localStorage.postSignInRedirect` and
  // navigate immediately to the preserved path (if present) so the user
  // doesn't briefly see the home page before being redirected.
  const redirectPreScript = (
    <script
      dangerouslySetInnerHTML={{ __html: `(() => {
        try {
          const s = localStorage.getItem('postSignInRedirect');
          if (!s) return;
          if (location.pathname !== '/') return;
          const attempted = sessionStorage.getItem('postSignInRedirectAttempted');
          if (attempted) return;
          try { sessionStorage.setItem('postSignInRedirectAttempted','1'); } catch (e) {}
          location.replace(s);
        } catch (e) {}
      })();` }}
    />
  );

  if (!userId) {
    // User not signed in — show sign-in form inline on the home page.
    const SignInWrapper = (await import('../components/SignInWrapper')).default;
    return <>{redirectPreScript}<SignInWrapper /></>;
  }

  // If signed in, check whether the user has completed onboarding (DB row).
  // If not, render the onboarding UI inline (previous behavior).
  try {
    const existing = await findUserById(userId);
    if (!existing) {
      const CompleteProfileClient = (await import('../components/CompleteProfileClient')).default;
      const redirectTo = sp?.redirectTo ? decodeURIComponent(String(sp.redirectTo)) : undefined;
      return <>{redirectPreScript}<CompleteProfileClient clerkId={userId} redirectTo={redirectTo} /></>;
    }
  } catch (err) {
    // On DB error, fall back to showing the landing experience so users
    // aren't blocked from using the app.
    console.error('Error checking onboarding status:', err);
  }

  const LandingClient = (await import('../components/LandingClient')).default;
  return <>{redirectPreScript}<LandingClient /></>;
}
