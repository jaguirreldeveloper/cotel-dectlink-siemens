import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';

export type ThemePreference = 'system' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';

interface ThemeContextType {
  theme: ResolvedTheme;
  preference: ThemePreference;
  isDark: boolean;
  toggleTheme: () => void;
  setTheme: (theme: ResolvedTheme) => void;
  setPreference: (pref: ThemePreference) => void;
}

const THEME_STORAGE_KEY = 'cotel_theme';

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

function getSystemTheme(): ResolvedTheme {
  if (typeof window === 'undefined') return 'light';
  return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function getInitialPreference(): ThemePreference {
  if (typeof window === 'undefined') return 'system';
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark' || saved === 'system') return saved;
    // compat: older values
    if (saved === '1') return 'dark';
    if (saved === '0') return 'light';
  } catch { /* ignore */ }
  return 'system';
}

function resolve(pref: ThemePreference): ResolvedTheme {
  return pref === 'system' ? getSystemTheme() : pref;
}

function applyTheme(resolved: ResolvedTheme, pref: ThemePreference) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.toggle('dark', resolved === 'dark');
  root.style.colorScheme = resolved;
  root.dataset.theme = pref;
  const metaThemeColor = document.querySelector('meta[name="theme-color"]');
  if (metaThemeColor) metaThemeColor.setAttribute('content', resolved === 'dark' ? '#0f172a' : '#f8fafc');
}

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [preference, setPreferenceState] = useState<ThemePreference>(getInitialPreference);
  const [systemTheme, setSystemTheme] = useState<ResolvedTheme>(getSystemTheme);

  const theme = useMemo(() => (preference === 'system' ? systemTheme : preference), [preference, systemTheme]);

  useEffect(() => {
    applyTheme(theme, preference);
  }, [theme, preference]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mql = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => setSystemTheme(e.matches ? 'dark' : 'light');
    if (mql.addEventListener) mql.addEventListener('change', handler);
    else mql.addListener(handler);
    return () => {
      if (mql.removeEventListener) mql.removeEventListener('change', handler);
      else mql.removeListener(handler);
    };
  }, []);

  const setPreference = (pref: ThemePreference) => {
    setPreferenceState(pref);
    try { localStorage.setItem(THEME_STORAGE_KEY, pref); } catch { /* ignore */ }
  };

  const setTheme = (newTheme: ResolvedTheme) => setPreference(newTheme);
  const toggleTheme = () => setPreference(resolve(preference) === 'dark' ? 'light' : 'dark');

  return (
    <ThemeContext.Provider value={{ theme, preference, isDark: theme === 'dark', toggleTheme, setTheme, setPreference }}>
      {children}
    </ThemeContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components -- ThemeContext + hook viven en el mismo modulo a proposito
export function useTheme(): ThemeContextType {
  const context = useContext(ThemeContext);
  if (!context) {
    const isDark = typeof document !== 'undefined' && document.documentElement.classList.contains('dark');
    const theme: ResolvedTheme = isDark ? 'dark' : 'light';
    return {
      theme,
      preference: theme,
      isDark,
      toggleTheme: () => {
        if (typeof document !== 'undefined') document.documentElement.classList.toggle('dark');
      },
      setTheme: () => {},
      setPreference: () => {},
    };
  }
  return context;
}
