/**
 * ThemeContext - Lightweight Light/Dark theme provider persisted with AsyncStorage.
 * Defaults to 'light' and preserves Califnco's primary blue palette (#0B74B8 / #1D4ED8).
 */
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DarkTheme, DefaultTheme, Theme as NavigationTheme } from '@react-navigation/native';

export type ThemeMode = 'light' | 'dark';

export interface SemanticThemeTokens {
  bg: string;
  card: string;
  cardSubtle: string;
  inputBg: string;
  text: string;
  subtext: string;
  textSecondary: string;
  textMuted: string;
  border: string;
  tabBar: string;
  tabBarBorder: string;
  primary: string;
  primaryBtn: string;
  primaryStrong: string;
  tabPillBg: string;
  badgeGreen: string;
  iconBg: string;
  infoBg: string;
  infoBorder: string;
  infoText: string;
  successBg: string;
  successBorder: string;
  successText: string;
  warningBg: string;
  warningBorder: string;
  warningText: string;
  dangerBg: string;
  dangerBorder: string;
  dangerText: string;
  purpleBg: string;
  purpleText: string;
  navTheme: NavigationTheme;
}

const THEME_STORAGE_KEY = '@califnco_theme_mode_v1';

const LIGHT_TOKENS: SemanticThemeTokens = {
  bg: '#F8FAFC',
  card: '#FFFFFF',
  cardSubtle: '#F1F5F9',
  inputBg: '#F8FAFC',
  text: '#0F172A',
  subtext: '#475569',
  textSecondary: '#475569',
  textMuted: '#64748B',
  border: '#E2E8F0',
  tabBar: '#FFFFFF',
  tabBarBorder: '#E2E8F0',
  primary: '#0B74B8',
  primaryBtn: '#0B74B8',
  primaryStrong: '#1D4ED8',
  tabPillBg: 'rgba(11, 116, 184, 0.12)',
  badgeGreen: '#10B981',
  iconBg: '#F0F9FF',
  infoBg: '#E0F2FE',
  infoBorder: '#BAE6FD',
  infoText: '#0B74B8',
  successBg: '#ECFDF5',
  successBorder: '#A7F3D0',
  successText: '#059669',
  warningBg: '#FEF3C7',
  warningBorder: '#FDE68A',
  warningText: '#B45309',
  dangerBg: '#FEF2F2',
  dangerBorder: '#FECACA',
  dangerText: '#DC2626',
  purpleBg: '#EEF2FF',
  purpleText: '#4338CA',
  navTheme: {
    ...DefaultTheme,
    colors: {
      ...DefaultTheme.colors,
      primary: '#0B74B8',
      background: '#F8FAFC',
      card: '#FFFFFF',
      text: '#0F172A',
      border: '#E2E8F0',
      notification: '#10B981',
    },
  },
};

const DARK_TOKENS: SemanticThemeTokens = {
  bg: '#0F172A',
  card: '#1E293B',
  cardSubtle: '#334155',
  inputBg: '#0F172A',
  text: '#F8FAFC',
  subtext: '#CBD5E1',
  textSecondary: '#CBD5E1',
  textMuted: '#94A3B8',
  border: '#334155',
  tabBar: '#1E293B',
  tabBarBorder: '#334155',
  primary: '#38BDF8',
  primaryBtn: '#0B74B8',
  primaryStrong: '#60A5FA',
  tabPillBg: 'rgba(56, 189, 248, 0.16)',
  badgeGreen: '#10B981',
  iconBg: 'rgba(56, 189, 248, 0.14)',
  infoBg: 'rgba(56, 189, 248, 0.16)',
  infoBorder: 'rgba(56, 189, 248, 0.35)',
  infoText: '#7DD3FC',
  successBg: 'rgba(16, 185, 129, 0.18)',
  successBorder: 'rgba(16, 185, 129, 0.38)',
  successText: '#34D399',
  warningBg: 'rgba(245, 158, 11, 0.18)',
  warningBorder: 'rgba(245, 158, 11, 0.38)',
  warningText: '#FBBF24',
  dangerBg: 'rgba(239, 68, 68, 0.18)',
  dangerBorder: 'rgba(239, 68, 68, 0.38)',
  dangerText: '#F87171',
  purpleBg: 'rgba(129, 140, 248, 0.18)',
  purpleText: '#A5B4FC',
  navTheme: {
    ...DarkTheme,
    colors: {
      ...DarkTheme.colors,
      primary: '#38BDF8',
      background: '#0F172A',
      card: '#1E293B',
      text: '#F8FAFC',
      border: '#334155',
      notification: '#10B981',
    },
  },
};

interface ThemeContextValue {
  mode: ThemeMode;
  isDark: boolean;
  themeReady: boolean;
  tokens: SemanticThemeTokens;
  toggleTheme: () => void;
  setThemeMode: (nextMode: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  mode: 'light',
  isDark: false,
  themeReady: false,
  tokens: LIGHT_TOKENS,
  toggleTheme: () => {},
  setThemeMode: () => {},
});

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [mode, setMode] = useState<ThemeMode>('light');
  const [themeReady, setThemeReady] = useState<boolean>(false);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(THEME_STORAGE_KEY)
      .then((stored) => {
        if (!active) return;
        if (stored === 'dark' || stored === 'light') {
          setMode(stored);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setThemeReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const setThemeMode = useCallback((nextMode: ThemeMode) => {
    setMode(nextMode);
    AsyncStorage.setItem(THEME_STORAGE_KEY, nextMode).catch(() => {});
  }, []);

  const toggleTheme = useCallback(() => {
    setMode((prev) => {
      const next: ThemeMode = prev === 'light' ? 'dark' : 'light';
      AsyncStorage.setItem(THEME_STORAGE_KEY, next).catch(() => {});
      return next;
    });
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({
      mode,
      isDark: mode === 'dark',
      themeReady,
      tokens: mode === 'dark' ? DARK_TOKENS : LIGHT_TOKENS,
      toggleTheme,
      setThemeMode,
    }),
    [mode, setThemeMode, themeReady, toggleTheme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export const useTheme = () => useContext(ThemeContext);
