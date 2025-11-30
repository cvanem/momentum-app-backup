"use client";

import { useEffect, useRef } from "react";
import { useUser } from "@clerk/nextjs";

// Watches the Clerk `user` object and triggers a full-page reload when the
// user's full name or avatar image changes after the initial mount. Only
// performs the check when a user is logged in.
export default function useClerkProfileReload() {
  const { user } = useUser();
  const initialSnapshot = useRef<{ fullName?: string | null; imageUrl?: string | null } | null>(null);

  // Capture initial snapshot when the user becomes available
  useEffect(() => {
    if (!initialSnapshot.current && user) {
      initialSnapshot.current = {
        fullName: (user as any)?.fullName ?? null,
        imageUrl: (user as any)?.image_url ?? (user as any)?.imageUrl ?? null,
      };
    }
  }, [user]);

  // When the Clerk user object changes after mount, compare with the
  // initial snapshot and reload if name or avatar changed.
  useEffect(() => {
    if (!initialSnapshot.current) return;
    if (!user) return; // only reload when a user is logged in

    const prevName = initialSnapshot.current.fullName ?? null;
    const prevImage = initialSnapshot.current.imageUrl ?? null;
    const newName = (user as any)?.fullName ?? null;
    const newImage = (user as any)?.image_url ?? (user as any)?.imageUrl ?? null;

    if (newName !== prevName || newImage !== prevImage) {
      try {
        window.location.reload();
      } catch (e) {
        try {
          window.location.replace('/');
        } catch (e) {
          window.location.href = '/';
        }
      }
    }
  }, [user]);
}
