export const getDurationDays = (durationStr: string) => {
  if (!durationStr || typeof durationStr !== 'string') return 7;
  const s = durationStr.toLowerCase();
  if (s.includes('days')) return parseInt(s);
  if (s.includes('week')) return parseInt(s) * 7;
  if (s.includes('month')) return parseInt(s) * 30;
  if (s.includes('year')) return 365;
  return 7;
};

export const getLocalDateString = (date = new Date()) => {
  const d = new Date(date.valueOf());
  const year = d.getFullYear();
  const month = `${d.getMonth() + 1}`.padStart(2, '0');
  const day = `${d.getDate()}`.padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const getPeriodKey = (date = new Date(), cadence: 'daily' | 'weekly' = 'daily') => {
  if (cadence === 'daily') return getLocalDateString(date);
  // weekly simplified: YYYY-W{week}
  const d = new Date(date.valueOf());
  const dayNum = d.getDay() || 7;
  d.setDate(d.getDate() + 4 - dayNum);
  const year = d.getFullYear();
  const firstJan = new Date(year, 0, 1);
  const weekNo = Math.ceil((((d.getTime() - firstJan.getTime()) / 86400000) + 1) / 7);
  return `${year}-W${weekNo}`;
};

export default getDurationDays;
