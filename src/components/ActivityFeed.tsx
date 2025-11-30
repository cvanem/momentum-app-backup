'use client';

import React, { useEffect, useState } from 'react';
import { getLocalDateString } from '../lib/db';
import { Link as LinkIcon, FileText, Calendar } from 'lucide-react';
import { CohortDetailData } from '../types';
import { Avatar } from './ui';
import ClerkAvatar from './ClerkAvatar';

interface ActivityFeedProps {
  cohortId: string;
  selectedDate?: Date;
  members: CohortDetailData['members'];
  teamGoal: number;
}

const timeAgo = (dateStr: string) => {
  const date = new Date(dateStr);
  const now = new Date();
  const seconds = Math.floor((now.getTime() - date.getTime()) / 1000);

  let interval = seconds / 31536000;
  if (interval > 1) return Math.floor(interval) + 'y';
  interval = seconds / 2592000;
  if (interval > 1) return Math.floor(interval) + 'mo';
  interval = seconds / 86400;
  if (interval > 1) return Math.floor(interval) + 'd';
  interval = seconds / 3600;
  if (interval > 1) return Math.floor(interval) + 'h';
  interval = seconds / 60;
  if (interval > 1) return Math.floor(interval) + 'm';
  return 'just now';
};

const formatDateHeader = (dateStr: string) => {
  const today = getLocalDateString(new Date());
  const yesterdayDate = new Date();
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterday = getLocalDateString(yesterdayDate);

  if (dateStr === today) return 'Today';
  if (dateStr === yesterday) return 'Yesterday';

  const d = new Date(dateStr);
  const localDate = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12);

  return localDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', weekday: 'short' });
};

export const ActivityFeed: React.FC<ActivityFeedProps> = ({ cohortId, selectedDate }) => {
  const [activities, setActivities] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [publicUsers, setPublicUsers] = useState<Record<string, { fullName?: string | null }>>({});

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        if (!cohortId) {
          setActivities([]);
          return;
        }
        const q = selectedDate ? `?date=${encodeURIComponent(selectedDate.toISOString())}` : '';
        const url = `/api/cohorts/${encodeURIComponent(cohortId)}/activity${q}`;
        const res = await fetch(url, { credentials: 'same-origin' });
        if (!mounted) return;
        if (!res.ok) {
          // try to get response body for diagnostics
          let body = '';
          try {
            body = await res.text();
          } catch (e) {
            /* ignore */
          }
          console.error('ActivityFeed: failed fetch', { status: res.status, body, url });
          setActivities([]);
          setError('Failed to load activity feed. Open console for details.');
          return;
        }
        const json = await res.json();
        const feed = json?.feed || [];
        setActivities(feed);

        // Preload Clerk public names for any feed items that have a Clerk user id.
        try {
          const ids = Array.from(new Set(feed.map((it: any) => it.userId).filter(Boolean))) as string[];
          const toFetch = ids.filter((id) => !publicUsers[id]);
          if (toFetch.length) {
            const results: Record<string, { fullName?: string | null }> = {};
            await Promise.all(toFetch.map(async (id) => {
              try {
                const res = await fetch(`/api/clerk/public-user/${encodeURIComponent(id)}`, { cache: 'no-store' });
                if (!res.ok) return;
                const j = await res.json();
                results[id] = { fullName: j?.fullName ?? j?.full_name ?? null };
              } catch (e) {
                // ignore
              }
            }));
            if (Object.keys(results).length) setPublicUsers(prev => ({ ...prev, ...results }));
          }
        } catch (e) {
          // ignore
        }
      } catch (err) {
        if (!mounted) return;
        console.error('ActivityFeed: error fetching', err);
        setActivities([]);
        setError('Failed to load activity feed. Open console for details.');
      } finally {
        if (mounted) setLoading(false);
      }
    };
    load();
    return () => {
      mounted = false;
    };
  }, [cohortId, selectedDate]);

  if (!loading && activities.length === 0) {
    return (
      <div className='p-12 text-center'>
        {error ? (
          <div>
            <p className='text-red-500 text-sm mb-3'>{error}</p>
            <button
              className='inline-flex items-center px-3 py-1.5 border border-slate-200 rounded-md text-sm bg-white hover:bg-slate-50'
              onClick={() => {
                setError(null);
                setLoading(true);
                // call load via effect by toggling selectedDate (cheap) or just call fetch logic directly
                (async () => {
                  await (async () => {
                    /* noop - effect will re-run if props change */
                  })();
                })();
                // simplest: reload the page to re-trigger data, or user can refresh manually
                // but we also call the load function by re-running the effect: trigger by changing selectedDate is not ideal here
                // fallback: just reload window
                window.location.reload();
              }}
            >
              Retry
            </button>
          </div>
        ) : (
          <p className='text-slate-400 text-sm'>No check-ins yet for this period.</p>
        )}
      </div>
    );
  }

  let lastDateStr = '';

  return (
    <div className='divide-y divide-slate-100'>
      {activities.map(item => {
        const itemDate = new Date(item.timestamp);
        const dateStr = getLocalDateString(itemDate);
        let showHeader = false;

        if (dateStr !== lastDateStr) {
          showHeader = true;
          lastDateStr = dateStr;
        }

        return (
          <React.Fragment key={item.id}>
            {showHeader && (
              <div className='bg-slate-50/80 px-4 py-2 text-xs font-semibold text-slate-500 uppercase tracking-wider sticky top-0 z-10 backdrop-blur-sm border-y border-slate-100 flex items-center gap-2'>
                <Calendar className='h-3 w-3' />
                {formatDateHeader(dateStr)}
              </div>
            )}
            <div className='p-4 sm:p-6 flex gap-4 items-start hover:bg-slate-50/50 transition-colors'>
              {/* Avatar (use Clerk public API for authoritative avatar) */}
              {item.userId ? (
                <ClerkAvatar clerkUserId={item.userId} fallback={(publicUsers[item.userId]?.fullName ?? item.userName ?? 'U')[0]} className='h-10 w-10 border border-slate-100' />
              ) : (
                <Avatar src={item.avatarUrl} fallback={item.userName[0]} className='h-10 w-10 border border-slate-100' />
              )}

              <div className='flex-1 min-w-0'>
                <div className='flex justify-between items-start'>
                  <div className='space-y-0.5'>
                    <p className='text-sm font-medium text-slate-900'>{item.userId ? (publicUsers[item.userId]?.fullName ?? item.userName) : item.userName}</p>
                    <p className='text-xs text-slate-500'>Checked in with {item.proofType === 'checkbox' ? 'confirmation' : (item.proofType ?? 'confirmation')}</p>
                  </div>
                  <span className='text-xs text-slate-400 whitespace-nowrap ml-2'>{timeAgo(item.timestamp)}</span>
                </div>

                {item.note && <p className='text-sm text-slate-700 mt-2 leading-relaxed bg-slate-50 p-3 rounded-lg border border-slate-100'>{item.note}</p>}

                {item.proofType === 'link' && item.proofValue && (
                  <a
                    href={item.proofValue}
                    target='_blank'
                    rel='noopener noreferrer'
                    className='mt-2 inline-flex items-center gap-2 text-xs font-medium text-blue-600 hover:text-blue-800 hover:underline break-all'
                  >
                    <LinkIcon className='h-3 w-3 shrink-0' />
                    {item.proofValue}
                  </a>
                )}

                {item.proofType === 'file' && item.proofValue && (
                  <div className='mt-3'>
                    <img
                      src={item.proofValue}
                      alt='Proof'
                      className='rounded-lg border border-slate-200 max-h-64 object-cover'
                      onError={e => {
                        // Fallback if it's just a filename or broken link
                        e.currentTarget.style.display = 'none';
                        e.currentTarget.nextElementSibling?.classList.remove('hidden');
                      }}
                    />
                    <div className='hidden mt-2 inline-flex items-center gap-2 text-xs font-medium text-slate-600 bg-slate-100 px-2.5 py-1 rounded-full'>
                      <FileText className='h-3 w-3 shrink-0' />
                      {item.proofValue}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </React.Fragment>
        );
      })}
    </div>
  );
};
