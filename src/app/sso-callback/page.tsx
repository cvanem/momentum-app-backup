"use client";

import { useEffect } from 'react';

export default function SsoCallbackRedirect() {
  useEffect(() => {
    // Preserve any query params Clerk may have appended and forward to /sign-in
    const qs = window.location.search || '';
    // Use replace so the callback URL isn't kept in history
    window.location.replace('/sign-in' + qs);
  }, []);

  // Minimal UI while redirecting
  return <div className="min-h-screen flex items-center justify-center">Redirecting…</div>;
}
