import { createContext, useContext, useEffect, useState } from "react";

const THEME_STORAGE_KEY = "cloudexam_theme_v2";
const VIDEO_BG_STORAGE_KEY = "cloudexam_video_bg_v1";

export const APP_THEMES = [
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
  { id: "neon", label: "Dark Neon" },
  { id: "ocean", label: "Ocean Glass" },
  { id: "royal", label: "Royal Sunset" },
];

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    return APP_THEMES.some((t) => t.id === saved) ? saved : "neon";
  });

  const [videoBackground, setVideoBackground] = useState(() => {
    const saved = localStorage.getItem(VIDEO_BG_STORAGE_KEY);
    return saved === null ? true : saved === "true";
  });

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem(VIDEO_BG_STORAGE_KEY, String(videoBackground));
  }, [videoBackground]);

  return (
    <ThemeContext.Provider
      value={{
        theme,
        setTheme,
        themes: APP_THEMES,
        videoBackground,
        setVideoBackground,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return ctx;
}
