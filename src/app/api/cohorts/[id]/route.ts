import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { getCohort } from '../../../../lib/db-api';

export async function GET(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const a = await auth();
    const userId = (a as any)?.userId;
    if (!userId) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });

    // Some runtimes or middleware configurations may provide `params` as
    // a Promise — await it to extract the id. Fall back to parsing the id
    // from the request URL if needed.
    const resolvedParams = context?.params ? await context.params : undefined;
    let id = resolvedParams?.id;
    if (!id) {
      try {
        const u = new URL(req.url);
        const parts = u.pathname.split('/').filter(Boolean);
        // Expecting ['api','cohorts','<id>']
        const idx = parts.indexOf('cohorts');
        if (idx >= 0 && parts.length > idx + 1) id = parts[idx + 1];
      } catch (e) {
        // ignore
      }
    }

    if (!id) return NextResponse.json({ error: 'Missing id' }, { status: 400 });

    const details = await getCohort(id, userId);
    if (!details) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    // Enforce membership: do not return member-sensitive data to non-members
    if (!details.isMember) {
      return NextResponse.json({ error: 'Not authorized' }, { status: 403 });
    }

    // Determine whether the current user has checked in for the current period from the details
    const myMember = (details.members || []).find((m: any) => m.id === userId || m.user_id === userId || m.userId === userId);
    const hasChecked = !!myMember?.checkedInCurrentPeriod;

    return NextResponse.json({ details, hasChecked }, { status: 200 });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
