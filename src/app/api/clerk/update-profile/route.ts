import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import supabase from '../../../../lib/supabase';

export async function POST(req: Request) {
  try {
    // Ensure the request is authenticated and the caller matches the user being updated
    const a = await auth();
    const currentUserId = (a as any)?.userId;
    if (!currentUserId) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });

    const body = await req.json();
    const id = body?.id;
    const fullName = body?.fullName;
    if (!id) return NextResponse.json({ error: 'Missing id' }, { status: 400 });
    if (!fullName) return NextResponse.json({ error: 'Missing fullName' }, { status: 400 });

    if (id !== currentUserId) {
      return NextResponse.json({ error: 'Forbidden: id does not match authenticated user' }, { status: 403 });
    }

    const clerkSecret = process.env.CLERK_SECRET_KEY;
    if (!clerkSecret) return NextResponse.json({ error: 'Clerk secret not configured' }, { status: 500 });

    // Split the provided fullName into a best-effort first/last name for Clerk
    const parts = String(fullName).trim().split(/\s+/);
    const first_name = parts.slice(0, parts.length === 1 ? 1 : parts.length - 1).join(' ');
    const last_name = parts.length > 1 ? parts.slice(-1).join(' ') : undefined;

    const url = `https://api.clerk.com/v1/users/${encodeURIComponent(id)}`;
    const payload: any = { first_name };
    if (last_name) payload.last_name = last_name;

    const res = await fetch(url, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${clerkSecret}`,
        'Content-Type': 'application/json',
        Accept: 'application/json'
      },
      body: JSON.stringify(payload)
    });

    if (!res.ok) {
      const text = await res.text();
      return NextResponse.json({ error: `Clerk update failed: ${res.status}`, body: text }, { status: 502 });
    }

    const j = await res.json();

    const out = {
      id: j.id,
      firstName: j.first_name ?? j.firstName ?? null,
      lastName: j.last_name ?? j.lastName ?? null,
      fullName: j.full_name ?? j.fullName ?? j.first_name ?? null,
      imageUrl: j.profile_image_url ?? j.image_url ?? j.imageUrl ?? null
    };
    // Ensure we have a DB row for this user (used for cohort membership and onboarding gating)
    try {
      const { data: existing } = await supabase.from('users').select('id').eq('id', id).limit(1);
      if (!existing || existing.length === 0) {
        await supabase.from('users').insert([{ id }]);
      }
    } catch (e) {
      // Non-fatal: proceed even if DB insert fails
      console.error('Failed to ensure DB user row:', e);
    }

    return NextResponse.json(out, { status: 200 });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
