'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { listMyCohorts } from '../lib/db';
import { CohortDetailData } from '../types';
import { Button, Card, CardContent, Avatar } from './ui';
import ClerkAvatar from './ClerkAvatar';
import { Plus, CheckCircle2, ArrowRight, Clock, Trophy, Archive } from 'lucide-react';
import { UserButton, useUser } from '@clerk/nextjs';

const DashboardPage: React.FC = () => {
  const router = useRouter();
  const [activeCohorts, setActiveCohorts] = useState<CohortDetailData[]>([]);
  const [completedCohorts, setCompletedCohorts] = useState<CohortDetailData[]>([]);
  const { user: clerkUser } = useUser();
  const [loading, setLoading] = useState(true);
  

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      setLoading(true);
      try {
        // Try to fetch the dashboard data. If the server reports 401, redirect
        // to sign-in. We no longer rely on a local DB-backed current user.

        // Prefer server-side batched dashboard API which composes cohorts for the
        // authenticated user in a few optimized queries. Fall back to local
        // `listMyCohorts` (mock) when the API is unavailable (dev environment).
        let combined: CohortDetailData[] = [];
        try {
          const res = await fetch('/api/dashboard', { credentials: 'same-origin' });
          if (res.ok) {
            const json = await res.json();
            combined = (json?.cohorts || []).filter((c: any) => !!c) as CohortDetailData[];
          } else if (res.status === 401) {
            // Not authenticated according to the server — redirect to sign-in
            router.push('/sign-in');
            return;
          } else {
            // fallback to mock/local implementation
            const myCohortsRaw = await listMyCohorts((clerkUser as any)?.id);
            combined = (myCohortsRaw || []).filter((c: any): c is CohortDetailData => c !== null);
          }
        } catch (e) {
          const myCohortsRaw = await listMyCohorts((clerkUser as any)?.id);
          combined = (myCohortsRaw || []).filter((c: any): c is CohortDetailData => c !== null);
        }

        // Normalize member shapes (some DB rows use snake_case or alternate id keys).
        combined = combined.map(c => ({
          ...c,
          members: (c.members || []).map((m: any) => ({
            ...m,
            // normalize id across possible shapes
            id: m.id || m.user_id || m.userId,
            // Prefer client-side display name lookup (Clerk). Do not read DB `display_name`/`avatar_url`.
            displayName: m.displayName || m.name || 'Unknown',
            avatarUrl: m.avatarUrl || m.avatar || '',
            checkedInCurrentPeriod: !!m.checkedInCurrentPeriod
          }))
        }));

        const active = combined.filter((c: any) => !c.isCompleted);
        const completed = combined.filter((c: any) => c.isCompleted);

        const sortedActive = active.sort((a: any, b: any) => {
          const amICheckedA = a.members.find((m: any) => m.id === (clerkUser as any)?.id)?.checkedInCurrentPeriod;
          const amICheckedB = b.members.find((m: any) => m.id === (clerkUser as any)?.id)?.checkedInCurrentPeriod;
          if (amICheckedA === amICheckedB) {
            return a.cohort.title.localeCompare(b.cohort.title);
          }
          return amICheckedA ? 1 : -1;
        });

        const sortedCompleted = completed.sort((a: any, b: any) => a.cohort.title.localeCompare(b.cohort.title));

        setActiveCohorts(sortedActive);
        setCompletedCohorts(sortedCompleted);
      } catch (err) {
        console.error('Failed to load dashboard data', err);
      } finally {
        if (mounted) setLoading(false);
      }
    };
    load();
    return () => {
      mounted = false;
    };
  }, [router]);

  if (loading || !clerkUser) {
    return (
      <div className='min-h-screen flex items-center justify-center'>
        <div className='text-slate-500'>Loading...</div>
      </div>
    );
  }

  const handleCheckInClick = (e: React.MouseEvent, cohortId: string) => {
    e.stopPropagation(); // Prevent card click
    router.push(`/checkin/${cohortId}`);
  };

  const CohortCard = ({ data, isActive }: { data: CohortDetailData; isActive: boolean }) => {
    // Robust matcher in case member objects use different id shapes
    const matchesUser = (m: any) => m && (m.id === clerkUser?.id || m.user_id === clerkUser?.id || m.userId === clerkUser?.id);
    const myMemberData = (data.members || []).find(matchesUser as any);
    const isCheckedIn = (myMemberData && !!myMemberData.checkedInCurrentPeriod) || !!(data as any)._hasCheckedForCurrentUser;

    return (
      <Card
        className={`transition-all cursor-pointer group hover:shadow-md ${
          isCheckedIn || !isActive ? 'bg-slate-50/50 border-slate-200' : 'bg-white border-slate-300 ring-offset-2 hover:ring-2 hover:ring-slate-200'
        }`}
        onClick={() => router.push(`/cohorts/${data.cohort.id}`)}
      >
        <CardContent className='p-5'>
          <div className='flex flex-col gap-4'>
            {/* Top Row: Header & Status */}
            <div className='flex justify-between items-start'>
              <div>
                <div className='flex items-center gap-2 mb-1'>
                  <h3 className={`text-lg font-bold ${isCheckedIn || !isActive ? 'text-slate-600' : 'text-slate-900'}`}>{data.cohort.title}</h3>
                  {isCheckedIn && isActive && <CheckCircle2 className='h-4 w-4 text-green-500' />}
                </div>
                <p className='text-xs font-medium text-slate-500 uppercase tracking-wider'>
                  {data.cohort.cadence} • {isActive ? `${data.cohort.cadence === 'weekly' ? 'Week' : 'Day'} ${data.elapsedPeriods} of ${data.totalPeriods}` : 'Completed'}
                </p>
              </div>

              {/* Action Button */}
              {isActive ? (
                isCheckedIn ? (
                  <Button variant='ghost' size='sm' className='mt-2 text-slate-400 hover:text-slate-600'>
                    View Progress <ArrowRight className='ml-1 h-3 w-3' />
                  </Button>
                ) : (
                  <Button size='lg' className='mt-2 bg-slate-900 hover:bg-slate-800 shadow-sm px-4 py-2 ml-2' onClick={e => handleCheckInClick(e, data.cohort.id)}>
                    Check In
                  </Button>
                )
              ) : (
                <Button variant='ghost' size='sm' className='mt-2 text-slate-400'>
                  View History
                </Button>
              )}
            </div>

            {/* Divider */}
            <div className='h-px bg-slate-100 w-full' />

            {/* Bottom Row: Social Stats */}
            <div className='flex justify-between items-center'>
              <div className='flex items-center gap-3'>
                <div className='flex -space-x-2'>
                  {data.members.slice(0, 5).map(m => (
                    <div
                      key={m.id}
                      className={`rounded-full border-2 ${
                        isActive && m.checkedInCurrentPeriod ? 'border-green-500 z-10' : 'border-white grayscale opacity-70'
                      } relative`}
                      title={`${m.displayName} (${m.checkedInCurrentPeriod ? 'Checked in' : 'Pending'})`}
                    >
                      {m.id ? (
                        <ClerkAvatar clerkUserId={m.id} fallback={m.displayName?.[0] || 'U'} className='h-8 w-8' />
                      ) : (
                        <Avatar src={m.avatarUrl} fallback={m.displayName?.[0] || 'U'} className='h-8 w-8' />
                      )}
                      {isActive && m.checkedInCurrentPeriod && (
                        <div className='absolute -bottom-0.5 -right-0.5 bg-green-500 rounded-full p-[1px] border border-white'>
                          <CheckCircle2 className='h-2 w-2 text-white' />
                        </div>
                      )}
                    </div>
                  ))}
                  {data.members.length > 5 && (
                    <div className='h-8 w-8 rounded-full bg-slate-100 border-2 border-white flex items-center justify-center text-[10px] text-slate-500 font-medium'>
                      +{data.members.length - 5}
                    </div>
                  )}
                </div>
                {isActive && (
                  <span className='text-xs text-slate-500 font-medium'>
                    {data.currentPeriodStats.checkedInCount}/{data.currentPeriodStats.totalMembers} checked in
                  </span>
                )}
              </div>

              {isActive && !isCheckedIn && (
                <div className='text-xs text-amber-600 font-medium flex items-center gap-1 bg-amber-50 px-2 py-1 rounded-full'>
                  <Clock className='h-3 w-3' />
                  Needs you
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    );
  };

  return (
    <div className='min-h-screen bg-slate-50 p-4 md:p-8'>
      <div className='max-w-2xl mx-auto space-y-8'>
        <div className='flex items-center justify-between'>
          <h1 className='text-3xl font-bold text-slate-900 tracking-tight'>My Dashboard</h1>
          <div className='flex items-center gap-4'>
            <span className='text-sm font-medium text-slate-600 hidden md:inline'>{clerkUser?.firstName}</span>
            <div className='relative flex items-center'>
              <div className='transform scale-125 rounded-full overflow-hidden'>
                <UserButton />
              </div>
            </div>
          </div>
        </div>

        {activeCohorts.length === 0 && completedCohorts.length === 0 ? (
          <Card className='text-center py-12 border-dashed border-2'>
            <CardContent>
              <div className='bg-slate-100 h-16 w-16 rounded-full flex items-center justify-center mx-auto mb-4'>
                <Trophy className='h-8 w-8 text-slate-400' />
              </div>
              <h3 className='text-lg font-medium mb-2 text-slate-900'>Start your first sprint</h3>
              <p className='text-slate-500 mb-6 max-w-xs mx-auto'>Join a cohort to build habits with friends and track your momentum.</p>
              <div className='flex items-center justify-center gap-2'>
                <Button onClick={() => router.push('/cohorts/new')}>
                  <Plus className='mr-2 h-4 w-4' /> Create Cohort
                </Button>
                <Button onClick={() => router.push('/cohorts/join')}>
                  <Plus className='mr-2 h-4 w-4' /> Join existing cohort
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : (
          <>
            <div className='grid gap-4'>
              {activeCohorts.map(data => (
                <CohortCard key={data.cohort.id} data={data} isActive={true} />
              ))}

              <div className='flex flex-col gap-2'>
                <Button variant='outline' className='w-full border-dashed border-slate-300 text-slate-500 mt-2' onClick={() => router.push('/cohorts/new')}>
                  <Plus className='mr-2 h-4 w-4' /> Start another cohort
                </Button>
                <Button variant='outline' className='w-full border-dashed border-slate-300 text-slate-500 mt-2' onClick={() => router.push('/cohorts/join')}>
                  <Plus className='mr-2 h-4 w-4' /> Join existing cohort
                </Button>
              </div>
            </div>

            {completedCohorts.length > 0 && (
              <div className='pt-8'>
                <div className='flex items-center gap-2 mb-4 text-slate-500'>
                  <Archive className='h-4 w-4' />
                  <h2 className='text-sm font-semibold uppercase tracking-wider'>Past Cohorts</h2>
                </div>
                <div className='grid gap-4 opacity-75'>
                  {completedCohorts.map(data => (
                    <CohortCard key={data.cohort.id} data={data} isActive={false} />
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default DashboardPage;
