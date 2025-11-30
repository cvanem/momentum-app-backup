// Server/Client DB wrapper: on server, use `db-api` directly; on client,
// call the app API routes via fetch. This file no longer references the
// dev mock store.
import { getLocalDateString as localDateString } from './dates';

let api: any = null;
if (typeof window === 'undefined') {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    api = require('./db-api');
  } catch (e) {
    // leave null; calls will surface errors when used
  }
}

export const getLocalDateString = (d?: Date) => localDateString(d);

export const getCurrentUser = async () => {
  if (api && typeof api.getCurrentUser === 'function') return await api.getCurrentUser();
  // Client-side: no longer rely on DB-backed /api/users/me. Return null so
  // client components use Clerk client hooks (`useUser`) directly instead.
  return null;
};

export const updateCurrentUser = async (data: any) => {
  if (api && typeof api.updateCurrentUser === 'function') return await api.updateCurrentUser(data);
  // Client-side update endpoint removed; no-op and return null. Profile editing
  // should be performed via Clerk's profile editor instead.
  return null;
};

export const listMyCohorts = async (userId?: string) => {
  if (api && typeof api.listMyCohorts === 'function') return await api.listMyCohorts(userId);
  // Client fetch: server will resolve cohorts for the authenticated user
  const res = await fetch('/api/dashboard');
  if (!res.ok) return [];
  return await res.json();
};

export const getCohort = async (cohortId: string, userId?: string) => {
  if (api && typeof api.getCohort === 'function') return await api.getCohort(cohortId, userId);
  // Client fetch: server route determines current user via auth; userId is not used client-side
  const res = await fetch(`/api/cohorts/${encodeURIComponent(cohortId)}`);
  if (!res.ok) return null;
  return await res.json();
};

export const createCohort = async (data: any) => {
  if (api && typeof api.createCohort === 'function') return await api.createCohort(data);
  const res = await fetch('/api/cohorts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
  return await res.json();
};

export const submitCheckin = async (payload: any) => {
  if (api && typeof api.submitCheckin === 'function') return await api.submitCheckin(payload);
  const res = await fetch('/api/checkins', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
  const text = await res.text();
  try { return JSON.parse(text); } catch { return { status: res.status, text }; }
};

export const getHasCheckedInToday = async (cohortId: string, userId?: string) => {
  if (api && typeof api.getHasCheckedInToday === 'function') return await api.getHasCheckedInToday(cohortId, userId);
  const details = await getCohort(cohortId);
  if (!details || !details.members) return false;
  // If userId not provided, try current user
  let uid = userId;
  if (!uid) {
    const u = await getCurrentUser();
    uid = u?.id;
  }
  const member = (details.members || []).find((m: any) => m.id === uid || m.user_id === uid);
  return !!member?.checkedInCurrentPeriod;
};

export const getActivityFeed = async (cohortId: string, filterDate?: Date) => {
  if (api && typeof api.getActivityFeed === 'function') return await api.getActivityFeed(cohortId, filterDate);
  const q = filterDate ? `?date=${encodeURIComponent(filterDate.toISOString())}` : '';
  const res = await fetch(`/api/cohorts/${encodeURIComponent(cohortId)}/activity${q}`);
  if (!res.ok) return [];
  return await res.json();
};

export const getCohortRange = async (cohortId: string) => {
  if (api && typeof api.getCohortRange === 'function') return await api.getCohortRange(cohortId);
  // Fallback: fetch cohort and compute periods client-side
  const details = await getCohort(cohortId);
  if (!details) return { periods: [] };
  const start = new Date(details.cohort.start_date || details.cohort.startDate);
  const duration = details.cohort.duration || '7 days';
  const durationDays = (() => {
    const d = duration || '';
    if (d.includes('days')) return parseInt(d);
    if (d.includes('week')) return parseInt(d) * 7;
    if (d.includes('month')) return parseInt(d) * 30;
    if (d.includes('year')) return 365;
    return 7;
  })();
  const periods: Date[] = [];
  if (details.cohort.cadence === 'daily') {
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
};

export const getMembersCheckedCountOn = async (date: Date, cohortId: string) => {
  if (api && typeof api.getMembersCheckedCounts === 'function') {
    const res = await api.getMembersCheckedCounts(cohortId, [date]);
    const r = res && res[0];
    return { count: r?.count || 0, total: r?.total || 0, percentage: r && r.total ? Math.round((r.count / r.total) * 100) : 0 };
  }
  // Fallback: fetch activity for date and compute
  const details = await getCohort(cohortId);
  if (!details) return { count: 0, total: 0, percentage: 0 };
  const periodKey = getLocalDateString(date);
  const members = details.members || [];
  const count = members.filter((m: any) => m.checkedInCurrentPeriod && (m.periodKey === periodKey || true)).length;
  const total = members.length;
  return { count, total, percentage: total ? Math.round((count / total) * 100) : 0 };
};

export default {};
