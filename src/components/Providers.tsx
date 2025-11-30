"use client";

import React, { useEffect } from "react";
import { ClerkProvider, useUser } from "@clerk/nextjs";
import { usePathname, useRouter } from "next/navigation";
import useClerkProfileReload from "../lib/useClerkProfileReload";

type Props = {
  children: React.ReactNode;
};

export default function Providers({ children }: Props) {
  const router = useRouter();

  // Provide Clerk with Next.js navigation integration so magic-link redirects
  // (e.g. /verify?...) are handled correctly by the app router.
  return (
    <ClerkProvider>
      <ClerkProfileReload />
      <PostSignInRedirectHandler />
      {children}
    </ClerkProvider>
  );
}

function ClerkProfileReload() {
  // This component mounts under `ClerkProvider` so `useUser` inside the
  // hook can access the Clerk user. The hook will only reload when a user
  // is present and the profile fields change.
  useClerkProfileReload();
  return null;
}

function PostSignInRedirectHandler() {
  // When Clerk completes sign-in it may perform a full page navigation
  // (for example, an SSO callback) which can land the user on `/` even
  // when they originally requested a different page. We persist the
  // desired return path in localStorage (`postSignInRedirect`) in
  // `/sign-in/prepare`. This component checks for that key and, if the
  // user is signed-in, navigates to it and clears the key.
  const { isSignedIn } = useUser();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!isSignedIn) return;
    try {
      const stored = localStorage.getItem('postSignInRedirect');
      if (!stored) return;
      // Only swallow the redirect if we're not already on the target.
      if (pathname === stored) {
        try { localStorage.removeItem('postSignInRedirect'); } catch (e) {}
        return;
      }

      // To avoid double-redirects (Providers + the sign-in page both attempting
      // to navigate), only apply the stored post-sign-in redirect when the
      // app landed at the root path. If Clerk landed the user on `/sign-in`
      // or a callback route, the sign-in page's own handler will perform the
      // navigation instead.
      if (pathname !== '/') return;

      // Prevent repeating this redirect on the next render cycle if the
      // server redirects the user back to `/` for onboarding. We mark that
      // we've attempted the post-sign-in redirect using sessionStorage so
      // the handler will only try once per sign-in session.
      const attempted = sessionStorage.getItem('postSignInRedirectAttempted');
      if (attempted) return;
      try { sessionStorage.setItem('postSignInRedirectAttempted', '1'); } catch (e) {}

      // Perform the navigation but do NOT remove the stored redirect here —
      // the onboarding UI (CompleteProfileClient) will consume and clear it
      // after the user finishes onboarding.
      try { router.replace(stored); } catch (e) { window.location.replace(stored); }
    } catch (e) {
      // ignore errors reading localStorage
    }
  }, [isSignedIn, pathname, router]);

  return null;
}
