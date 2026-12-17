import { create } from 'zustand';

interface AppState {
  deviceId: string | null;
  userId: string | null;
  dataVersion: number;
  setIdentity: (deviceId: string, userId: string) => void;
  bumpDataVersion: () => void;
}

export const useAppStore = create<AppState>((set) => ({
  deviceId: null,
  userId: null,
  dataVersion: 0,
  setIdentity: (deviceId, userId) => set({ deviceId, userId }),
  bumpDataVersion: () => set((state) => ({ dataVersion: state.dataVersion + 1 })),
}));
