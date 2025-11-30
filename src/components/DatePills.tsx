
"use client";

import React, { useEffect, useState } from 'react';
import { getCohortRange, getMembersCheckedCountOn, getLocalDateString } from '../lib/db';
import { cn } from './ui';

interface DatePillsProps {
  cohortId: string;
  selectedDate: Date;
  onSelectDate: (date: Date) => void;
  teamGoal: number; // e.g. 70
}

export const DatePills: React.FC<DatePillsProps> = ({ cohortId, selectedDate, onSelectDate, teamGoal }) => {
  const [periods, setPeriods] = useState<Date[]>([]);
  const [counts, setCounts] = useState<Record<string, { count: number; total: number; percentage: number }>>({});
  const [loading, setLoading] = useState(true);

  // Local Today string
  const todayStr = getLocalDateString(new Date());
  const selectedStr = getLocalDateString(selectedDate);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    (async () => {
      try {
        const r = await getCohortRange(cohortId);
        const p = r?.periods || [];
        if (!mounted) return;
        setPeriods(p);

        // Fetch counts for each period concurrently
        const countPromises = p.map((d: Date) => getMembersCheckedCountOn(d, cohortId));
        const results = await Promise.all(countPromises);
        if (!mounted) return;
        const map: Record<string, { count: number; total: number; percentage: number }> = {};
        p.forEach((d: Date, i: number) => {
          const key = getLocalDateString(d);
          map[key] = results[i] || { count: 0, total: 0, percentage: 0 };
        });
        setCounts(map);
      } catch (e) {
        console.error('Failed to load date pills', e);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => { mounted = false; };
  }, [cohortId]);

  const getPillState = (date: Date, percentage: number) => {
    const dateStr = getLocalDateString(date);
    const isToday = dateStr === todayStr;
    const isFuture = dateStr > todayStr;

    if (isFuture) return 'future';

    if (percentage >= teamGoal) return 'goal_met';
    if (percentage >= 30) return 'mid';
    return 'low';
  };

  const formatDate = (date: Date) => {
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  if (loading) {
    return (
      <div className="w-full overflow-x-auto pb-4 scrollbar-hide">
        <div className="flex gap-2 min-w-max px-1">
          {Array.from({ length: 7 }).map((_, idx) => (
            <div key={idx} className="h-20 w-20 bg-slate-100 rounded-lg animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="w-full overflow-x-auto pb-4 scrollbar-hide">
      <div className="flex gap-2 min-w-max px-1">
        {periods.map((date, idx) => {
          const key = getLocalDateString(date);
          const c = counts[key] || { count: 0, total: 0, percentage: 0 };
          const { count, total, percentage } = c;
          const state = getPillState(date, percentage);
          const dateStr = formatDate(date);
          const fullDateStr = key;
          const isSelected = fullDateStr === selectedStr;
          const isToday = fullDateStr === todayStr;

          const label = `${dateStr} • ${count}/${total} checked in (${percentage}%)`;

          return (
            <button
              key={idx}
              onClick={() => onSelectDate(date)}
              className={cn(
                "flex flex-col items-center justify-center px-3 py-2 rounded-lg border min-w-[70px] transition-all relative focus:outline-none",
                // Base colors by state
                state === 'goal_met' && "bg-green-100 border-green-200 text-green-900",
                state === 'mid' && "bg-blue-50 border-blue-200 text-blue-900",
                state === 'low' && "bg-white border-slate-200 text-slate-500",
                state === 'future' && "bg-slate-50/50 border-slate-100 text-slate-300",

                // Today Ring
                isToday && "ring-2 ring-slate-900 ring-offset-2",
                // Selection logic (if selected but NOT today, adds a subtle extra border or shadow)
                isSelected && !isToday && "border-slate-400 shadow-sm"
              )}
              title={label}
              aria-label={label}
            >
              <div className="text-xl font-bold leading-none mb-1">
                  {state === 'future' ? '-' : <>{percentage}<span className="text-xs align-top">%</span></>}
              </div>

              <div className="flex items-center gap-1 text-[10px] font-medium uppercase tracking-wide opacity-80">
                 {dateStr}
              </div>

              <div className="text-[9px] mt-1 opacity-60">
                 {state === 'future' ? '' : `${count}/${total}`}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
