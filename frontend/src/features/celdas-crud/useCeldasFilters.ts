import { useContext } from 'react';
import { CeldasFiltersContext, type CeldasFiltersValue } from './celdasFilters.context';

export function useCeldasFilters(): CeldasFiltersValue {
  const ctx = useContext(CeldasFiltersContext);
  if (!ctx) throw new Error('useCeldasFilters debe usarse dentro de CeldasFiltersProvider');
  return ctx;
}
