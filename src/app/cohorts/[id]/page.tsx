
import { auth } from '@clerk/nextjs/server';
import { getCohort } from '../../../lib/db-api';
import { getDurationDays } from '../../../lib/dates';
import { CohortDetailData } from '../../../types';
import { Button, Card, CardContent, Avatar } from '../../../components/ui';
import ClerkAvatar from '../../../components/ClerkAvatar';
import JoinCodeChip from '../../../components/JoinCodeChip';
import { ArrowLeft, Check, Flame, Clock, CheckCircle2 } from 'lucide-react';
import { ActivityFeed } from '../../../components/ActivityFeed';
import TimeRemainingClient from '../../../components/TimeRemainingClient';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import OnboardGate from '../../../components/OnboardGate';
import { makeReturnTo } from '../../../lib/returnTo';

type Props = {
    params: { id: string }
};

function formatTimeRemaining(): string {
    const now = new Date();
    const midnight = new Date();
    midnight.setHours(24, 0, 0, 0);
    const diff = midnight.getTime() - now.getTime();
    if (diff <= 0) return '00:00:00';
    const h = Math.floor((diff / (1000 * 60 * 60)) % 24);
    const m = Math.floor((diff / (1000 * 60)) % 60);
    const s = Math.floor((diff / 1000) % 60);
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

export default async function CohortDetailPage({ params, searchParams }: Props & { searchParams?: any }) {
    const { id } = (await params) as { id: string };
    // Build returnTo including any query params so the full requested URL is preserved.
    const returnTo = await makeReturnTo(params, searchParams, () => `/cohorts/${id}`);

    // Authenticate the viewer (OnboardGate will also ensure a user exists when wrapping this page).
    const session = await auth();
    const userId = (session as any)?.userId;
    if (!userId) {
        // Redirect to sign-in prepare so the original path is preserved
        redirect(`/sign-in/prepare?redirectTo=${encodeURIComponent(returnTo)}`);
    }

    if (!id) {
        redirect('/dashboard');
    }

    // Fetch cohort details server-side
    const details = await getCohort(id, userId);
    if (!details) {
        // Not found or user not authorized
        redirect('/dashboard');
    }

    // Ensure access: check membership using cohort_members via getCohort's isMember
    if (!details.isMember) {
        redirect('/dashboard');
    }

    // Normalize member objects to camelCase for UI. Prefer client-side profile lookups for names/avatars.
    const members = (details.members || []).map((m: any) => ({
        ...m,
        displayName: m.displayName || m.name || 'Unknown',
        avatarUrl: m.avatarUrl || m.avatar || ''
    }));

    const data: CohortDetailData = { ...details, members } as any;

    // Determine whether the current user has checked in for the current period
    const checkedIn = (data.members || []).some((m: any) => m.id === userId && !!m.checkedInCurrentPeriod);

    const durationDays = getDurationDays(data.cohort.duration);
    // Compute elapsed days since cohort start (floor-based) so Day numbering is stable within a day.
    const start = new Date((data.cohort as any).start_date || data.cohort.startDate);
    const now = new Date();
    const MS_PER_DAY = 1000 * 60 * 60 * 24;
    const diffMs = Math.max(0, now.getTime() - start.getTime());
    const daysElapsed = Math.max(1, Math.floor(diffMs / MS_PER_DAY) + 1);
    // For weekly cadence, compute the current week number from elapsed days.
    const currentWeek = Math.max(1, Math.ceil(daysElapsed / 7));
    const myMemberData = data.members.find((m: any) => m.id === userId);
    const myStreak = myMemberData?.stats?.streak || 0;
    // Determine completed days ago by subtracting total duration from elapsed days.
    // If daysElapsed > durationDays, show "Completed X days ago" where X = daysElapsed - durationDays.
    const completedDaysAgo = Math.max(0, daysElapsed - durationDays);
    const showCompletedDaysAgo = completedDaysAgo > 0;

    const timeRemaining = formatTimeRemaining();
    // For weekly cohorts, compute how many full days remain in the current week (excluding today).
    let daysRemainingInWeek = 0;
    if (data.cohort.cadence === 'weekly') {
        const daysIntoWeek = ((daysElapsed - 1) % 7) + 1;
        daysRemainingInWeek = Math.max(0, 7 - daysIntoWeek);
    }

    return (
        <OnboardGate returnTo={returnTo}>
        <div className="min-h-screen bg-slate-50 p-4 md:p-8 font-sans">
            <div className="max-w-5xl mx-auto space-y-8">
                <Link href="/dashboard">
                    <Button variant="ghost" className="pl-0 text-slate-500 hover:text-slate-900 hover:bg-transparent">
                        <ArrowLeft className="mr-2 h-4 w-4" /> Back to Dashboard
                    </Button>
                </Link>

                <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6">
                    <div className="space-y-1">
                        <p className="text-sm font-semibold text-slate-500 uppercase tracking-wider">
                            {data.cohort.title}
                            {data.cohort.join_code && (
                                <span className="ml-2">
                                    {/* Client component renders a chip that includes the label, code, and copy button */}
                                    {/* @ts-ignore */}
                                    <JoinCodeChip joinCode={data.cohort.join_code} />
                                </span>
                            )}
                        </p>
                        <h1 className="text-4xl md:text-5xl font-bold tracking-tight text-slate-900">
                            {showCompletedDaysAgo ? (
                                `Completed ${completedDaysAgo} day${completedDaysAgo === 1 ? '' : 's'} ago`
                            ) : (
                                data.cohort.cadence === 'weekly' ? (
                                    <>
                                        <>Week {currentWeek} of {Math.ceil(durationDays / 7)}</>
                                    </>
                                ) : (
                                    <>Day {daysElapsed} of {durationDays}</>
                                )
                            )}
                        </h1>
                        {showCompletedDaysAgo && (
                            <p className="text-sm text-slate-500 mt-2">Duration: {durationDays} Days</p>
                        )}
                    </div>

                    {checkedIn ? (
                        <Button
                            size="lg"
                            disabled
                            className={`h-14 px-8 text-lg font-semibold shadow-sm transition-all bg-green-100 text-green-700 border border-green-200 opacity-100`}
                        >
                            <CheckCircle2 className="mr-2 h-5 w-5" /> {data.cohort.cadence === 'weekly' ? 'Logged for this week' : 'Logged for today'}
                        </Button>
                    ) : (
                        <Link href={`/checkin/${id}`}>
                            <Button
                                size="lg"
                                className={`h-14 px-8 text-lg font-semibold shadow-sm transition-all bg-slate-900 hover:bg-slate-800 text-white`}
                            >
                                Log Activity
                            </Button>
                        </Link>
                    )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <Card className="flex flex-col items-center justify-center p-6 h-48 shadow-sm border-slate-200">
                        <CardContent className="p-0 flex flex-col items-center text-center">
                            <Clock className="h-6 w-6 text-slate-400 mb-3" />
                            {data.cohort.cadence === 'weekly' && daysRemainingInWeek > 1 && (
                                <div className="text-sm font-medium text-slate-500 mb-1">{daysRemainingInWeek} Days +</div>
                            )}
                            <TimeRemainingClient initialTime={timeRemaining} />
                            <p className="text-sm font-medium text-slate-500">Time remaining</p>
                        </CardContent>
                    </Card>

                    <Card className="flex flex-col items-center justify-center p-6 h-48 shadow-sm border-slate-200">
                        <CardContent className="p-0 w-full flex flex-col items-center justify-between h-full">
                            <div className="flex-1 flex items-center justify-center">
                                <div className="flex flex-wrap justify-center gap-3">
                                    {data.members.slice(0, 8).map((m: any) => (
                                        <div key={m.id} className="relative group">
                                                    {m.id ? (
                                                        <ClerkAvatar clerkUserId={m.id} fallback={m.displayName?.[0] || 'U'} className={`h-10 w-10 border-2 transition-all ${m.checkedInCurrentPeriod ? 'border-green-500 ring-2 ring-green-100' : 'border-slate-100 grayscale opacity-60'}`} />
                                                    ) : (
                                                        <Avatar
                                                            src={m.avatarUrl}
                                                            fallback={m.displayName?.[0] || 'U'}
                                                            className={`h-10 w-10 border-2 transition-all ${m.checkedInCurrentPeriod ? 'border-green-500 ring-2 ring-green-100' : 'border-slate-100 grayscale opacity-60'}`}
                                                        />
                                                    )}
                                            {m.checkedInCurrentPeriod && (
                                                <div className="absolute -bottom-1 -right-1 bg-green-500 text-white rounded-full p-0.5 border-2 border-white">
                                                    <Check className="h-2 w-2" />
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                    {data.members.length > 8 && (
                                        <div className="h-10 w-10 rounded-full border-2 border-slate-100 bg-slate-50 flex items-center justify-center text-xs font-semibold text-slate-500">+{data.members.length - 8}</div>
                                    )}
                                </div>
                            </div>
                            <p className="text-sm font-medium text-slate-500 mt-4">
                                <span className="text-slate-900 font-bold">{data.currentPeriodStats.checkedInCount}</span> of <span className="text-slate-900 font-bold">{data.currentPeriodStats.totalMembers}</span> members checked in
                            </p>
                        </CardContent>
                    </Card>

                    <Card className="flex flex-col items-center justify-center p-6 h-48 shadow-sm border-slate-200">
                        <CardContent className="p-0 flex items-center gap-4">
                            <div className="bg-orange-50 p-4 rounded-full">
                                <Flame className="h-8 w-8 text-orange-500 fill-orange-500" />
                            </div>
                            <div>
                                <div className="text-4xl font-bold tracking-tight text-slate-900 leading-none">{myStreak}</div>
                                <p className="text-sm font-medium text-slate-500 mt-1">{data.cohort.cadence === 'weekly' ? 'Week streak' : 'Day streak'}</p>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                <div className="space-y-4">
                    <h3 className="text-lg font-semibold text-slate-900">Recent Activity</h3>
                    <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                        <ActivityFeed cohortId={id} members={data.members} teamGoal={0} />
                    </div>
                </div>
            </div>
        </div>
        </OnboardGate>
    );
}
