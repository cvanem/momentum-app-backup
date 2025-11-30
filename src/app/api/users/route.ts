import { NextResponse } from 'next/server';

// Endpoint removed: profile sync is now handled by Clerk. Return 410 Gone
export async function POST() {
  return NextResponse.json({ error: 'Endpoint removed: profiles are managed by Clerk' }, { status: 410 });
}
