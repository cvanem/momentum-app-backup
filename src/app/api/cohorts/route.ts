import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { createCohort, listMyCohorts } from '../../../lib/db-api';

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

export async function POST(req: Request) {
  try {
    const a = await auth();
    const userId = (a as any)?.userId;
    if (!userId) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });

    const body = await req.json();
    const { title, duration, cadence, requiredProofType, startDate } = body || {};
    if (!title) return NextResponse.json({ error: 'Missing title' }, { status: 400 });

    const cohort = await createCohort({
      title,
      duration,
      cadence,
      requiredProofType,
      startDate,
      creatorId: userId
    });

    return NextResponse.json(cohort, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
