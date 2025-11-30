import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { listMyCohorts } from '../../../lib/db-api';

export async function GET(req: Request) {
  try {
    const a = await auth();
    const userId = (a as any)?.userId;
    if (!userId) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });

    const cohorts = await listMyCohorts(userId);
    return NextResponse.json({ cohorts }, { status: 200 });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
