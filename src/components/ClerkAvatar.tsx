"use client";

import React, { useEffect, useState } from 'react';
import { Avatar } from './ui';

type PublicUser = {
  id: string;
  firstName?: string | null;
  lastName?: string | null;
  fullName?: string | null;
  imageUrl?: string | null;
};

export default function ClerkAvatar({ clerkUserId, fallback, className }: { clerkUserId?: string; fallback: string; className?: string }) {
  const [user, setUser] = useState<PublicUser | null>(null);

  useEffect(() => {
    let mounted = true;
    if (!clerkUserId) return;
    (async () => {
      try {
        const res = await fetch(`/api/clerk/public-user/${encodeURIComponent(clerkUserId)}`, { cache: 'no-store' });
        if (!mounted) return;
        if (!res.ok) return;
        const j = await res.json();
        if (!mounted) return;
        setUser(j);
      } catch (e) {
        // ignore
      }
    })();
    return () => { mounted = false; };
  }, [clerkUserId]);

  const src = user?.imageUrl ?? undefined;
  const fb = fallback ?? (user?.fullName ? user.fullName[0] : 'U');

  return <Avatar src={src} fallback={fb} className={className} />;
}
