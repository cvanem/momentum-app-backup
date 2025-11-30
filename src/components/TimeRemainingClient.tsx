"use client";

import React, { useEffect, useState } from 'react';

type Props = {
  initialTime?: string;
};

export default function TimeRemainingClient({ initialTime }: Props) {
  const computeNow = () => {
    const now = new Date();
    const midnight = new Date();
    midnight.setHours(24, 0, 0, 0);
    const diff = midnight.getTime() - now.getTime();
    if (diff <= 0) return '00:00:00';
    const h = Math.floor((diff / (1000 * 60 * 60)) % 24);
    const m = Math.floor((diff / (1000 * 60)) % 60);
    const s = Math.floor((diff / 1000) % 60);
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const [time, setTime] = useState(() => {
    return initialTime ?? computeNow();
  });

  useEffect(() => {
    const update = () => {
      setTime(computeNow());
    };

    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, []);

  return <div className="text-4xl font-bold tabular-nums tracking-tight text-slate-900 mb-1">{time}</div>;
}
