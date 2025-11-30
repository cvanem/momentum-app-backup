import { NextResponse } from 'next/server';

export async function GET() {
  // Clerk issues requests to paths like
  // /SignIn_clerk_catchall_check_<timestamp> to verify a catch-all route exists.
  // Reply 200 to satisfy that check.
  return NextResponse.json({ ok: true });
}
