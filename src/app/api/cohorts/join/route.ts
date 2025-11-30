import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import supabase from '../../../../lib/supabase';

export async function POST(req: Request) {
  try {
    const a = await auth();
    const userId = (a as any)?.userId;
    if (!userId) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });

    const body = await req.json();
    let code = (body && body.code) || '';
    code = String(code || '').trim().toUpperCase();
    if (!code) return NextResponse.json({ error: 'Missing code' }, { status: 400 });

    // validate cohort exists by join_code
    const { data: cohortRows, error: cohortErr } = await supabase.from('cohorts').select('*').eq('join_code', code).limit(1);
    if (cohortErr) return NextResponse.json({ error: String(cohortErr) }, { status: 500 });
    if (!cohortRows || cohortRows.length === 0) return NextResponse.json({ error: 'Cohort not found' }, { status: 404 });
    const cohort = cohortRows[0];
    const cohortId = cohort.id;

    // check membership
    const { data: memberRows, error: memberErr } = await supabase.from('cohort_members').select('*').eq('cohort_id', cohortId).eq('user_id', userId).limit(1);
    if (memberErr) return NextResponse.json({ error: String(memberErr) }, { status: 500 });
    if (memberRows && memberRows.length > 0) return NextResponse.json({ error: 'Already a member' }, { status: 409 });

    // insert membership
    const { data: insertData, error: insertErr } = await supabase.from('cohort_members').insert([{ cohort_id: cohortId, user_id: userId }]);
    if (insertErr) {
      const msg = String(insertErr.message || insertErr);
      // detect Postgres unique-violation
      const isUniqueViolation = (insertErr.code && String(insertErr.code) === '23505') || /duplicate key|unique constraint/i.test(msg);
      if (isUniqueViolation) {
        return NextResponse.json({ error: 'Already a member' }, { status: 409 });
      }
      return NextResponse.json({ error: msg }, { status: 500 });
    }

    return NextResponse.json({ ok: true, member: insertData && insertData[0] ? insertData[0] : null, cohortId }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
