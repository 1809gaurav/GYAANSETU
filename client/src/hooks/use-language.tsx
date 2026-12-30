import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from "react";

export type AppLanguage = "english" | "hindi";

type LanguageContextValue = {
  language: AppLanguage;
  setLanguage: (language: AppLanguage) => void;
};

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setCurrentLanguage] = useState<AppLanguage>(() => {
    if (typeof window === "undefined") return "english";
    return window.localStorage.getItem("gyansetu-language") === "hindi"
      ? "hindi"
      : "english";
  });

  const setLanguage = useCallback((nextLanguage: AppLanguage) => {
    window.localStorage.setItem("gyansetu-language", nextLanguage);
    setCurrentLanguage(nextLanguage);
  }, []);

  return (
    <LanguageContext.Provider value={{ language, setLanguage }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error("useLanguage must be used within a LanguageProvider");
  }
  return context;
}
