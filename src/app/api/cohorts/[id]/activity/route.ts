import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { getActivityFeed } from '../../../../../lib/db-api';
import supabase from '../../../../../lib/supabase';

export async function GET(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const a = await auth();
    const userId = (a as any)?.userId;
    if (!userId) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });

    // Next's route context may provide params as a Promise in some runtimes.
    const resolvedParams = context?.params ? await context.params : undefined;
    let id = resolvedParams?.id;
    if (!id) {
      // fallback: try to extract id from the pathname (handle cases where params isn't populated)
      try {
        const m = new URL(req.url).pathname.match(/\/api\/cohorts\/([^\/]+)\/activity/);
        if (m && m[1]) id = decodeURIComponent(m[1]);
      } catch (e) {
        // ignore
      }
    }
    if (!id) {
      return NextResponse.json({ error: 'Missing id' }, { status: 400 });
    }

    // Optional filterDate query param
    const url = new URL(req.url);
    const fd = url.searchParams.get('date');
    let filterDate: Date | undefined = undefined;
    if (fd) {
      const d = new Date(fd);
      if (!isNaN(d.getTime())) filterDate = d;
    }

    // Verify requester is a member of the cohort before returning activity
    const { data: memberRows, error: memberErr } = await supabase.from('cohort_members').select('user_id').eq('cohort_id', id).eq('user_id', userId).limit(1);
    if (memberErr) throw memberErr;
    if (!memberRows || memberRows.length === 0) return NextResponse.json({ error: 'Not authorized' }, { status: 403 });

    const feed = await getActivityFeed(id, filterDate);
    return NextResponse.json({ feed }, { status: 200 });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
