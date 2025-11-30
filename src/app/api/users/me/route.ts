import { NextResponse } from 'next/server';

// Endpoint removed: profile sync is no longer performed server-side.
export async function GET() {
  return NextResponse.json({ error: 'Endpoint removed: profile sync disabled' }, { status: 410 });
}
