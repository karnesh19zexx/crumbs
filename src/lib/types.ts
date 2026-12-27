/** Shared DTO types used by server views and client components. */

export type SplitMode = 'equal' | 'exact' | 'ratio';

export type SplitInput =
  | { mode: 'equal'; memberIds: string[] }
  | { mode: 'exact'; shares: { memberId: string; amountPaise: number }[] }
  | { mode: 'ratio'; entries: { memberId: string; weight: number }[] };

export type SettlementStatus = 'pending' | 'confirmed' | 'rejected';

export type MemberView = {
  id: string;
  name: string;
  upiId: string | null;
  active: boolean;
};

export type ExpenseView = {
  id: string;
  payerId: string;
  amountPaise: number;
  note: string;
  createdAt: number;
  shares: { memberId: string; amountPaise: number }[];
};

export type SettlementView = {
  id: string;
  fromId: string;
  toId: string;
  amountPaise: number;
  status: SettlementStatus;
  createdAt: number;
  idempotencyKey: string;
};

export type ActivityView = {
  id: string;
  actor: string;
  action: string;
  detail: string;
  createdAt: number;
};

export type LeaveRequestStatus = 'pending' | 'approved' | 'rejected';

export type LeaveRequestView = {
  id: string;
  memberId: string;
  status: LeaveRequestStatus;
  createdAt: number;
  reviewedAt: number | null;
};

export type TransferView = { fromId: string; toId: string; amountPaise: number };

export type BalanceView = { memberId: string; balancePaise: number };

export type GroupView = {
  group: {
    id: string;
    name: string;
    linkVersion: number;
    createdAt: number;
    token: string;
  };
  members: MemberView[];
  expenses: ExpenseView[];
  settlements: SettlementView[];
  transfers: TransferView[];
  balances: BalanceView[];
  leaveRequests: LeaveRequestView[];
  activity: ActivityView[];
  totalSpentPaise: number;
};

export type GroupSummary = {
  id: string;
  name: string;
  memberCount: number;
  expenseCount: number;
  totalSpentPaise: number;
  createdAt: number;
};

export type SessionUserView = { id: string; name: string; email: string };
