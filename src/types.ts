
export interface User {
  id: string;
  displayName: string;
  avatarUrl?: string;
}

export interface Cohort {
  id: string;
  title: string;
  duration: string; // '7 days', '2 weeks', etc.
  cadence: 'daily' | 'weekly';
  startDate: string; // ISO Date string
  creatorId: string;
  requiredProofType: 'checkbox' | 'link' | 'file';
  teamGoal: number; // Percentage (e.g., 70)
  join_code?: string;
}

export interface CohortMember {
  cohortId: string;
  userId: string;
  joinedAt: string;
}

export interface Checkin {
  id: string;
  cohortId: string;
  userId: string;
  timestamp: string; // ISO Date string
  proofType: 'checkbox' | 'link' | 'file';
  proofValue?: string;
  note?: string;
  periodKey: string; // Unique key for the period (e.g., '2023-10-27' or '2023-W43')
}

export interface CohortDetailData {
  cohort: Cohort;
  members: (User & { 
    checkedInCurrentPeriod: boolean;
    stats: {
        totalCheckins: number;
        streak: number;
    }
  })[];
  myProgress: number;
  elapsedPeriods: number;
  totalPeriods: number;
  isMember: boolean;
  teamStreak: number;
  isCompleted: boolean;
  currentPeriodStats: {
    checkedInCount: number;
    totalMembers: number;
    percentage: number;
    metGoal: boolean;
  };
}
