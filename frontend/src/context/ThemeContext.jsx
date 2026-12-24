import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const ThemeContext = createContext(null);
const THEME_STORAGE_KEY = 'pulsechat_theme';
const THEME_EXPLICIT_KEY = 'pulsechat_theme_explicit';

const readInitialTheme = () => {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    const isExplicit = localStorage.getItem(THEME_EXPLICIT_KEY) === '1';
    if (saved === 'dark') return 'dark';
    if (saved === 'light' && isExplicit) return 'light';
  } catch {
    // Ignore storage access errors
  }
  return 'dark';
};

export const ThemeProvider = ({ children }) => {
  const [theme, setThemeState] = useState(readInitialTheme);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  const setTheme = useCallback((nextOrUpdater) => {
    setThemeState((prev) => {
      const next = typeof nextOrUpdater === 'function' ? nextOrUpdater(prev) : nextOrUpdater;
      const normalized = next === 'light' ? 'light' : 'dark';
      try {
        localStorage.setItem(THEME_STORAGE_KEY, normalized);
        localStorage.setItem(THEME_EXPLICIT_KEY, '1');
      } catch {
        // Ignore storage access errors
      }
      return normalized;
    });
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, [setTheme]);

  const value = useMemo(
    () => ({
      theme,
      isDark: theme === 'dark',
      setTheme,
      toggleTheme,
    }),
    [theme, setTheme, toggleTheme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export const useTheme = () => {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
};
