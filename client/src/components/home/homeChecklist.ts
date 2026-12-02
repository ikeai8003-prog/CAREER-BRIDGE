import { createContext, useContext, useEffect } from 'react';

export interface ChecklistStep { id: string; label: string; tab: string; done: boolean }

export interface HomeChecklist {
  steps: ChecklistStep[];
  open: (step: ChecklistStep) => void;
  /** Called by a dashboard that shows the steps itself, so HomeOverview does not show them twice. */
  claim: (claimed: boolean) => void;
}

export const HomeChecklistContext = createContext<HomeChecklist | null>(null);

/** Returns the home checklist (if any) and marks it as shown by the caller. */
export const useHomeChecklist = (): HomeChecklist | null => {
  const ctx = useContext(HomeChecklistContext);
  useEffect(() => {
    ctx?.claim(true);
    return () => ctx?.claim(false);
  }, [ctx?.claim]);
  return ctx;
};
