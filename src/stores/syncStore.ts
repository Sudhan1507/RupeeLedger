import { create } from 'zustand';

import type { SyncStateLabel } from '@/utils/sync';

interface SyncStoreState {
  status: SyncStateLabel;
  lastSyncAt: string | null;
  pendingCount: number;
  conflictCount: number;
  lastError: string | null;
  userEmail: string | null;
  setSyncSnapshot: (snapshot: Partial<SyncStoreState>) => void;
}

export const useSyncStore = create<SyncStoreState>((set) => ({
  status: 'OFFLINE',
  lastSyncAt: null,
  pendingCount: 0,
  conflictCount: 0,
  lastError: null,
  userEmail: null,
  setSyncSnapshot: (snapshot) => set((state) => ({ ...state, ...snapshot })),
}));
