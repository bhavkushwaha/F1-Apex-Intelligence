import { create } from "zustand";

interface DashboardState {
  selectedSession?: number;
  selectedMeeting?: number;
  selectedDriver?: number;
  comparisonDriver?: number;
  setSelectedSession: (session?: number) => void;
  setSelectedMeeting: (meeting?: number) => void;
  setSelectedDriver: (driver?: number) => void;
  setComparisonDriver: (driver?: number) => void;
}

export const useDashboardStore = create<DashboardState>((set) => ({
  selectedSession: undefined,
  selectedMeeting: undefined,
  selectedDriver: undefined,
  comparisonDriver: undefined,
  setSelectedSession: (selectedSession) => set({ selectedSession }),
  setSelectedMeeting: (selectedMeeting) => set({ selectedMeeting }),
  setSelectedDriver: (selectedDriver) => set({ selectedDriver }),
  setComparisonDriver: (comparisonDriver) => set({ comparisonDriver }),
}));
