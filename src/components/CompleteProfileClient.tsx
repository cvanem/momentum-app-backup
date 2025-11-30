"use client";
import React, { useEffect, useRef, useState } from 'react';
import { useClerk, useUser, UserButton } from '@clerk/nextjs';
import { Button } from './ui';

export default function CompleteProfileClient({ clerkId, redirectTo }: { clerkId: string, redirectTo?: string }) {
  const [name, setName] = useState('');
  // Clerk will host and manage avatar uploads; we don't store avatar data locally
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const clerk = useClerk();
  const { user } = useUser();

  // Track initial user snapshot so we only reload after a real change (kept for safety)
  const initialSnapshot = useRef<{ fullName?: string | null; imageUrl?: string | null } | null>(null);

  useEffect(() => {
    if (!initialSnapshot.current && user) {
      initialSnapshot.current = { fullName: (user as any)?.fullName ?? null, imageUrl: (user as any)?.image_url ?? (user as any)?.imageUrl ?? null };
    }
  }, [user]);

  // Auto-fill the input with the Clerk user's first name when available
  useEffect(() => {
    if (!name && (user as any)?.firstName) {
      setName((user as any).firstName);
    }
  }, [user, name]);


  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim()) return setError('Please enter a display name');
    setIsSubmitting(true);
    try {
      // Call server-side endpoint to update Clerk user profile directly.
      const res = await fetch('/api/clerk/update-profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: clerkId, fullName: name.trim() })
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.error || `Update failed: ${res.status}`);
      }

      // Reload / redirect so server-rendered UI and cached images update.
      try {
        // If the onboarding flow provided an original redirect target, navigate there.
        // Otherwise fall back to the value saved in localStorage by
        // `/sign-in/prepare` so we still return users to their original path.
        let dest = redirectTo || '';
        try {
          if (!dest && typeof window !== 'undefined') {
            dest = window.localStorage?.getItem('postSignInRedirect') || '';
          }
        } catch (e) {
          // ignore localStorage errors
        }
        if (!dest) dest = '/';

        // Clear the stored redirect markers that guided this flow.
        try { window.localStorage?.removeItem('postSignInRedirect'); } catch (e) {}
        try { window.sessionStorage?.removeItem('postSignInRedirectAttempted'); } catch (e) {}

        window.location.replace(dest);
      } catch (e) {
        try { window.location.href = redirectTo || '/'; } catch (err) { window.location.href = '/'; }
      }
    } catch (err: any) {
      setError(err.message || String(err));
    } finally {
      setIsSubmitting(false);
    }
  };


  if (success) return (
    <div className="max-w-md mx-auto p-8 bg-white rounded shadow text-center">
      <h2 className="text-lg font-semibold mb-4">Thanks — profile saved</h2>
      <p className="text-sm text-slate-600 mb-4">A profile editor should be open — upload an avatar if you like, then continue.</p>
      <div className="flex gap-3 justify-center">
        <button className="bg-slate-900 text-white px-4 py-2 rounded" onClick={() => window.location.reload()}>Continue</button>
        <button className="bg-white border px-4 py-2 rounded" onClick={() => {
          try {
            // @ts-ignore
            if (clerk && typeof clerk.openUserProfile === 'function') clerk.openUserProfile();
          } catch (e) {}
        }}>Open profile editor</button>
      </div>
    </div>
  );


  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <form onSubmit={handleSubmit} className="w-full bg-white rounded shadow p-6">
          <div className="flex items-center justify-end mb-3 gap-4">
            { (user as any)?.firstName && <div className="text-sm font-medium text-slate-600 hidden md:inline">{(user as any).firstName}</div> }
            <div className='relative flex items-center'>
              <div className='transform scale-125 rounded-full overflow-hidden'>
                <UserButton />
              </div>
            </div>
          </div>

          <h2 className="text-xl font-semibold mb-4">What should we call you?</h2>
          <div className="mb-4">
            <label className="block text-sm font-medium mb-1">Display name</label>
            <input value={name} onChange={e => setName(e.target.value)} className="w-full border rounded px-3 py-2" />
          </div>
          {/* Avatar uploads are handled using Clerk's profile editor; open after saving */}
          {error && <div className="text-sm text-red-600 mb-2">{error}</div>}
          <div className="flex items-center justify-end gap-3">
            <Button isLoading={isSubmitting} type="submit">{isSubmitting ? 'Saving...' : 'Save'}</Button>
          </div>
        </form>
      </div>
    </div>
  );
}
