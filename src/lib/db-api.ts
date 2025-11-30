import supabase from './supabase';
import { getPeriodKey } from './dates';
import { CohortDetailData, Cohort, User } from '../types';

const ONE_DAY = 86400000;

 

export async function getCurrentUser() {
  try {
    // Dynamically import Clerk server helpers to avoid static client-side bundling
    const clerk = await import('@clerk/nextjs/server');
    const a = await (clerk as any).auth();
    const userId = (a as any)?.userId;
    if (!userId) return null;
    const { data, error } = await supabase.from('users').select('*').eq('id', userId).limit(1);
    if (error) throw error;
    return (data && data[0]) || null;
  } catch (e) {
    // If Clerk auth isn't available for some reason, fallback to previous behavior
    const { data, error } = await supabase.from('users').select('*').limit(1);
    if (error) throw error;
    return (data && data[0]) || null;
  }
}

export async function findUserById(id: string) {
  const { data, error } = await supabase.from('users').select('*').eq('id', id).limit(1);
  if (error) throw error;
  return (data && data[0]) || null;
}

export async function updateCurrentUser(data: Partial<User>) {
  // For now, require data.id or update first user
  if (!data.id) {
    const cur = await getCurrentUser();
    if (!cur) return null;
    data.id = (cur as any).id;
  }
  const { id, ...rest } = data as any;
  await supabase.from('users').update(rest).eq('id', id);
  const { data: updated } = await supabase.from('users').select('*').eq('id', id).single();
  return updated;
}

export async function listMyCohorts(userId: string) {
  // Batch load cohorts, members, users and checkins to avoid N+1 queries.
  const { data: memberships, error: memErr } = await supabase.from('cohort_members').select('cohort_id').eq('user_id', userId);
  if (memErr) throw memErr;
  const ids = memberships?.map((m: any) => m.cohort_id) || [];
  if (!ids || ids.length === 0) return [];

  // Fetch all cohort rows in one query
  const { data: cohortsRows, error: cohortsErr } = await supabase.from('cohorts').select('*').in('id', ids as any[]);
  if (cohortsErr) throw cohortsErr;

  // Fetch all cohort_members for these cohorts
  const { data: memberRows, error: memberRowsErr } = await supabase.from('cohort_members').select('*').in('cohort_id', ids as any[]);
  if (memberRowsErr) throw memberRowsErr;

  // Collect all user ids across these cohorts and fetch users in one query
  const allUserIds = Array.from(new Set((memberRows || []).map((r: any) => r.user_id)));
  const { data: usersRows, error: usersErr } = await supabase.from('users').select('*').in('id', allUserIds as any[]);
  if (usersErr) throw usersErr;

  // Fetch all checkins for these cohorts in one query
  const { data: checkinsRows, error: checkinsErr } = await supabase.from('checkins').select('*').in('cohort_id', ids as any[]);
  if (checkinsErr) throw checkinsErr;

  // Build maps for quick lookup
  const usersMap = new Map<string, any>();
  (usersRows || []).forEach((u: any) => usersMap.set(u.id, u));

  const memberMap = new Map<string, string[]>(); // cohortId -> [userId]
  (memberRows || []).forEach((r: any) => {
    const arr = memberMap.get(r.cohort_id) || [];
    arr.push(r.user_id);
    memberMap.set(r.cohort_id, arr);
  });

  const checkinsByCohort = new Map<string, any[]>();
  (checkinsRows || []).forEach((c: any) => {
    const arr = checkinsByCohort.get(c.cohort_id) || [];
    arr.push(c);
    checkinsByCohort.set(c.cohort_id, arr);
  });

  const cohortsOut: CohortDetailData[] = [];
  for (const cohort of (cohortsRows || [])) {
    const cohortId = cohort.id;
    const memberIds = memberMap.get(cohortId) || [];
    const members = (memberIds || []).map((uid: string) => {
      const user = usersMap.get(uid) || { id: uid };
      // Do not include DB profile fields (display_name/avatar_url). Those are sourced from Clerk.
      return { id: user.id, checkedInCurrentPeriod: false, stats: { totalCheckins: 0, streak: 0 } } as any;
    });

    const checkinsForCohort = checkinsByCohort.get(cohortId) || [];
    const nowKey = getPeriodKey(new Date(), cohort.cadence);
    members.forEach((m: any) => {
      const userCheckins = (checkinsForCohort || []).filter((c: any) => c.user_id === m.id);
      const totalCheckins = userCheckins.length;
      const checkedInCurrentPeriod = userCheckins.some((c: any) => c.period_key === nowKey);
      m.checkedInCurrentPeriod = checkedInCurrentPeriod;
      m.stats = { totalCheckins, streak: totalCheckins };
    });

    const myCheckins = (checkinsForCohort || []).filter((c: any) => c.user_id === userId);

    // elapsed/total same logic as getCohort
    const start = new Date(cohort.start_date || cohort.startDate);
    const now = new Date();
    const diffTime = Math.abs(now.getTime() - start.getTime());
    const diffDays = Math.ceil(diffTime / ONE_DAY);
    let elapsed = 1;
    let total = 1;
    const durationDays = (() => {
      const d = cohort.duration || '';
      if (d.includes('days')) return parseInt(d);
      if (d.includes('week')) return parseInt(d) * 7;
      if (d.includes('month')) return parseInt(d) * 30;
      if (d.includes('year')) return 365;
      return 7;
    })();
    if (cohort.cadence === 'daily') {
      elapsed = Math.max(1, diffDays);
      total = durationDays;
    } else {
      elapsed = Math.max(1, Math.ceil(diffDays / 7));
      total = Math.ceil(durationDays / 7);
    }

    const isCompleted = diffDays > durationDays;
    const teamStreak = 3;
    const checkedInCount = members.filter((m: any) => m.checkedInCurrentPeriod).length;
    const totalMembers = members.length;
    const percentage = totalMembers > 0 ? Math.round((checkedInCount / totalMembers) * 100) : 0;

    const details: CohortDetailData = {
      cohort: cohort as Cohort,
      members,
      myProgress: Math.min(100, Math.round(((myCheckins || []).length / elapsed) * 100)),
      elapsedPeriods: elapsed,
      totalPeriods: total,
      isMember: memberIds.includes(userId),
      teamStreak,
      isCompleted,
      currentPeriodStats: {
        checkedInCount,
        totalMembers,
        percentage,
        metGoal: percentage >= (cohort.team_goal || cohort.teamGoal || 70)
      }
    };

    cohortsOut.push(details);
  }

  return cohortsOut;
}

export async function getCohort(cohortId: string, userId: string): Promise<CohortDetailData | null> {
  const { data: cs, error: errC } = await supabase.from('cohorts').select('*').eq('id', cohortId).limit(1);
  if (errC) throw errC;
  const cohort = cs && cs[0];
  if (!cohort) return null;
  const { data: memberRows } = await supabase.from('cohort_members').select('user_id').eq('cohort_id', cohortId);
  const memberIds = (memberRows || []).map((r: any) => r.user_id);

  const { data: users } = await supabase.from('users').select('*').in('id', memberIds as any[]);

  const members = (users || []).map((user: any) => {
    const currentKey = getPeriodKey(new Date(), cohort.cadence);
    // checkins query
    // eslint-disable-next-line @typescript-eslint/ban-ts-comment
    // @ts-ignore
    const checkedInCurrentPeriod = false; // We'll compute lazily below
    return { ...user, checkedInCurrentPeriod, stats: { totalCheckins: 0, streak: 0 } };
  });

  // Fetch checkins for cohort
  const { data: checkins } = await supabase.from('checkins').select('*').eq('cohort_id', cohortId);

  // compute checkedInCurrentPeriod and stats
  const nowKey = getPeriodKey(new Date(), cohort.cadence);
  members.forEach((m: any) => {
    const userCheckins = (checkins || []).filter((c: any) => c.user_id === m.id);
    const totalCheckins = userCheckins.length;
    const checkedInCurrentPeriod = userCheckins.some((c: any) => c.period_key === nowKey);
    m.checkedInCurrentPeriod = checkedInCurrentPeriod;
    m.stats = { totalCheckins, streak: totalCheckins };
  });

  // myCheckins
  const myCheckins = (checkins || []).filter((c: any) => c.user_id === userId);

  // elapsed/total
  const start = new Date(cohort.start_date || cohort.startDate);
  const now = new Date();
  const diffTime = Math.abs(now.getTime() - start.getTime());
  const diffDays = Math.ceil(diffTime / ONE_DAY);
  let elapsed = 1;
  let total = 1;
  const durationDays = (() => {
    const d = cohort.duration || '';
    if (d.includes('days')) return parseInt(d);
    if (d.includes('week')) return parseInt(d) * 7;
    if (d.includes('month')) return parseInt(d) * 30;
    if (d.includes('year')) return 365;
    return 7;
  })();
  if (cohort.cadence === 'daily') {
    elapsed = Math.max(1, diffDays);
    total = durationDays;
  } else {
    elapsed = Math.max(1, Math.ceil(diffDays / 7));
    total = Math.ceil(durationDays / 7);
  }

  const isCompleted = diffDays > durationDays;

  const teamStreak = 3;
  const checkedInCount = members.filter((m: any) => m.checkedInCurrentPeriod).length;
  const totalMembers = members.length;
  const percentage = totalMembers > 0 ? Math.round((checkedInCount / totalMembers) * 100) : 0;

  const details: CohortDetailData = {
    cohort: cohort as Cohort,
    members,
    myProgress: Math.min(100, Math.round(((myCheckins || []).length / elapsed) * 100)),
    elapsedPeriods: elapsed,
    totalPeriods: total,
    isMember: memberIds.includes(userId),
    teamStreak,
    isCompleted,
    currentPeriodStats: {
      checkedInCount,
      totalMembers,
      percentage,
      metGoal: percentage >= (cohort.team_goal || cohort.teamGoal || 70)
    }
  };

  return details;
}

export async function createCohort({ title, duration, cadence, requiredProofType, startDate, creatorId }: any) {
  const id = `c-${Date.now()}`;
  const startIso = new Date(startDate).toISOString();
  // Generate a short, shareable join code (6 alphanumeric uppercase chars).
  const generateJoinCode = () => {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    const pick = (n: number) => {
      let out = '';
      for (let i = 0; i < n; i++) out += chars[Math.floor(Math.random() * chars.length)];
      return out;
    };
    // Return a grouped code like AAA-BBB (3 chars, dash, 3 chars)
    return `${pick(3)}-${pick(3)}`;
  };

  // Try to insert with a unique join_code, retrying when collisions are detected.
  let join_code = '';
  const maxAttempts = 8;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    join_code = generateJoinCode().toUpperCase();
    // Quick existence check to avoid violating DB uniqueness constraint in low-concurrency cases.
    const { data: existing, error: checkErr } = await supabase.from('cohorts').select('id').eq('join_code', join_code).limit(1);
    if (checkErr) {
      // ignore check errors and attempt insert
    }
    if (existing && existing.length) {
      // collision, try again
      continue;
    }

    const { error: insertErr } = await supabase.from('cohorts').insert([{ id, title, duration, cadence, start_date: startIso, creator_id: creatorId, required_proof_type: requiredProofType || 'checkbox', team_goal: 70, join_code }]);
    if (!insertErr) {
      // success
      break;
    }

    // If DB reports a unique constraint violation on join_code, we'll retry.
    const msg = String((insertErr as any)?.message || (insertErr as any)?.error || '');
    if (msg.toLowerCase().includes('join_code') || msg.toLowerCase().includes('unique')) {
      continue;
    }

    // Other error: throw
    throw insertErr;
  }

  // Ensure cohort_members insertion happens after cohort created
  await supabase.from('cohort_members').insert([{ cohort_id: id, user_id: creatorId }]);
  const { data } = await supabase.from('cohorts').select('*').eq('id', id).single();
  return data;
}

export async function submitCheckin({ cohortId, userId, proofType, proofValue, note }: any) {
  const { data: cohortRes } = await supabase.from('cohorts').select('*').eq('id', cohortId).single();
  if (!cohortRes) return;

  // Ensure the user is a member of the cohort before allowing a checkin.
  const { data: membership } = await supabase.from('cohort_members').select('*').eq('cohort_id', cohortId).eq('user_id', userId).limit(1);
  if (!membership || (Array.isArray(membership) && membership.length === 0)) {
    throw new Error('Not a cohort member');
  }
  const periodKey = getPeriodKey(new Date(), cohortRes.cadence);
  // dedupe: if an entry already exists for this user/cohort/period, return created: false
  const { data: exists } = await supabase.from('checkins').select('*').eq('cohort_id', cohortId).eq('user_id', userId).eq('period_key', periodKey).limit(1);
  if (exists && exists.length) return { created: false };
  const id = `chk-${Date.now()}`;
  await supabase.from('checkins').insert([{ id, cohort_id: cohortId, user_id: userId, timestamp: new Date().toISOString(), proof_type: proofType, proof_value: proofValue, note, period_key: periodKey }]);
  return { created: true };
}

export async function getHasCheckedInToday(cohortId: string, userId: string) {
  const { data: cohortRes } = await supabase.from('cohorts').select('*').eq('id', cohortId).single();
  if (!cohortRes) return false;
  const periodKey = getPeriodKey(new Date(), cohortRes.cadence);
  const { data } = await supabase.from('checkins').select('*').eq('cohort_id', cohortId).eq('user_id', userId).eq('period_key', periodKey).limit(1);
  return !!(data && data.length);
}

export async function getActivityFeed(cohortId: string, filterDate?: Date) {
  let query = supabase.from('checkins').select('*, users(*)').eq('cohort_id', cohortId);
  const { data: cohortRes } = await supabase.from('cohorts').select('*').eq('id', cohortId).single();
  if (filterDate && cohortRes) {
    const key = getPeriodKey(filterDate, cohortRes.cadence);
    query = supabase.from('checkins').select('*, users(*)').eq('cohort_id', cohortId).eq('period_key', key);
  }
  const { data } = await query;
  if (!data) return [];
  // map user info and normalize DB snake_case -> camelCase for client
  return data.map((item: any) => ({
    ...item,
    // normalize proof fields
    proofType: item.proof_type ?? item.proofType ?? null,
    proofValue: item.proof_value ?? item.proofValue ?? null,
    // normalize user display fields
    userId: item.users?.id ?? item.user_id ?? item.userId ?? null,
    // Do not expose DB-backed display_name/avatar_url — clients should fetch public Clerk profile when needed.
    userName: item.users?.displayName ?? 'Unknown',
    avatarUrl: item.users?.avatarUrl ?? ''
  }));
}

export async function getCohortRange(cohortId: string) {
  const { data: cs, error } = await supabase.from('cohorts').select('*').eq('id', cohortId).limit(1);
  if (error) throw error;
  const cohort = cs && cs[0];
  if (!cohort) return { periods: [] };

  const start = new Date(cohort.start_date || cohort.startDate);
  const durationDays = (() => {
    const d = cohort.duration || '';
    if (d.includes('days')) return parseInt(d);
    if (d.includes('week')) return parseInt(d) * 7;
    if (d.includes('month')) return parseInt(d) * 30;
    if (d.includes('year')) return 365;
    return 7;
  })();

  const periods: Date[] = [];
  if (cohort.cadence === 'daily') {
    for (let i = 0; i < durationDays; i++) {
      const d = new Date(start);
      d.setDate(d.getDate() + i);
      periods.push(d);
    }
  } else {
    const weeks = Math.ceil(durationDays / 7);
    for (let i = 0; i < weeks; i++) {
      const d = new Date(start);
      d.setDate(d.getDate() + i * 7);
      periods.push(d);
    }
  }

  return { periods };
}

export async function getMembersCheckedCounts(cohortId: string, dates: Date[]) {
  // Determine cohort cadence
  const { data: cs, error: errC } = await supabase.from('cohorts').select('*').eq('id', cohortId).limit(1);
  if (errC) throw errC;
  const cohort = cs && cs[0];
  if (!cohort) return [];

  const periodKeys = dates.map(d => getPeriodKey(d, cohort.cadence));

  const { data: checkins } = await supabase.from('checkins').select('period_key, user_id').eq('cohort_id', cohortId).in('period_key', periodKeys as any[]);

  const countsMap = new Map<string, Set<string>>();
  (checkins || []).forEach((c: any) => {
    const set = countsMap.get(c.period_key) || new Set<string>();
    set.add(c.user_id);
    countsMap.set(c.period_key, set);
  });

  // total members for cohort
  const { data: members } = await supabase.from('cohort_members').select('user_id').eq('cohort_id', cohortId);
  const total = (members || []).length;

  return periodKeys.map(pk => ({ periodKey: pk, count: (countsMap.get(pk) || new Set()).size, total }));
}
