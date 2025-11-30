"use client";

import { useEffect } from 'react';

export default function SignInSsoCallback() {
  useEffect(() => {
    const qs = window.location.search || '';
    window.location.replace('/sign-in' + qs);
  }, []);

  return <div className="min-h-screen flex items-center justify-center">Redirecting…</div>;
}
