import { createContext } from 'preact';
import { useContext } from 'preact/hooks';

/** The resorts picked for side-by-side comparison, shared by the cards, resort pages and the compare page. */
export interface CompareSelection {
  ids: string[];
  toggle: (id: string) => void;
  set: (ids: string[]) => void;
}

export const CompareContext = createContext<CompareSelection>({ ids: [], toggle: () => {}, set: () => {} });
export const useCompare = () => useContext(CompareContext);
