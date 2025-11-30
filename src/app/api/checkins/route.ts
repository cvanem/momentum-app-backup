import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { submitCheckin } from '../../../lib/db-api';

export async function POST(req: Request) {
  try {
    const a = await auth();
    const userId = (a as any)?.userId;
    if (!userId) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });

    const body = await req.json();
    const { cohortId, proofType, proofValue, note } = body || {};
    if (!cohortId) return NextResponse.json({ error: 'Missing cohortId' }, { status: 400 });

    try {
      const res = await submitCheckin({ cohortId, userId, proofType, proofValue, note });
      // If submitCheckin indicates a duplicate, inform the client
      if (res && (res as any).created === false) {
        return NextResponse.json({ error: 'Already checked in for this period' }, { status: 409 });
      }
      return NextResponse.json({ ok: true }, { status: 201 });
    } catch (e: any) {
      // If the user is not a member, return 403
      const msg = String(e?.message || e || '');
      if (msg.includes('Not a cohort member')) {
        return NextResponse.json({ error: 'User is not a member of this cohort' }, { status: 403 });
      }
      throw e;
    }
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
