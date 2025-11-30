"use client";

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useClerk, useUser, UserButton } from '@clerk/nextjs';
import { Button, Card, CardContent, CardHeader, CardTitle } from '../components/ui';

const LandingClient: React.FC<{ initialDisplayName?: string | null }> = ({ initialDisplayName = null }) => {
  const router = useRouter();
  const clerk = useClerk();
  const { user: clerkUser } = useUser();
  // Prefer Clerk-provided name (no DB fallback)
  const [displayName, setDisplayName] = useState<string | null>(null);

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const open = params.get('openProfile');
      if (open === '1' || open === 'true') {
        // Open Clerk profile editor if available
        try {
          // @ts-ignore
          if (clerk && typeof clerk.openUserProfile === 'function') {
            clerk.openUserProfile();
          }
        } catch (e) {}
        // remove query param so it doesn't reopen on reload
        try { window.history.replaceState({}, '', window.location.pathname); } catch (e) {}
      }
    } catch (e) {
      // ignore
    }
  }, [clerk]);

  useEffect(() => {
    // Always prefer Clerk client values for display name.
    setDisplayName(clerkUser?.fullName ?? clerkUser?.firstName ?? null);
  }, [clerkUser]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
      <Card className="w-full max-w-lg shadow-lg">
        <CardHeader className="text-center space-y-1 pb-4">
          {/* Top row: user's first name + Clerk user button on its own line above the title */}
          <div className="w-full flex items-center justify-end gap-4">
            {clerkUser?.firstName && <div className="text-sm font-medium text-slate-600 hidden md:inline">{clerkUser.firstName}</div>}
            <div className='relative flex items-center'>
              <div className='transform scale-125 rounded-full overflow-hidden'>
                <UserButton />
              </div>
            </div>
          </div>

          <CardTitle className="text-4xl font-bold tracking-tight text-slate-900">Momentum</CardTitle>
          <p className="text-slate-500">Build consistency through connection.</p>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="grid gap-3 pt-4">
            <Button 
              size="lg" 
              className="w-full" 
              onClick={() => router.push('/cohorts/new')}
            >
              Create New Cohort
            </Button>
            <Button
              size="lg"
              className="w-full"
              onClick={() => router.push('/cohorts/join')}
            >
              Join Existing Cohort
            </Button>
            <Button 
              variant="outline" 
              size="lg" 
              className="w-full" 
              onClick={() => router.push('/dashboard')}
            >
              Go to Dashboard
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default LandingClient;
