import { useState } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import logoPng from "@/assets/logo.png";
import { Contrast, Settings } from "lucide-react";
import { useLanguage, useTranslation } from "@/hooks/use-language";

export default function TricolorHeader() {
  const [, setLocation] = useLocation();
  const { language } = useLanguage();
  const t = useTranslation();
  const [highContrast, setHighContrast] = useState(false);

  const toggleContrast = () => {
    const newContrast = !highContrast;
    setHighContrast(newContrast);

    if (newContrast) {
      document.documentElement.setAttribute("data-contrast", "high");
    } else {
      document.documentElement.removeAttribute("data-contrast");
    }
  };

  return (
    <header className="bg-card border-b border-border" role="banner">
      {/* Tricolor ribbon */}
      <div
        className="tricolor-ribbon"
        aria-label={
          language === "hindi" ? "भारतीय तिरंगा" : "Indian tricolor ribbon"
        }
        role="img"
      ></div>

      <div className="px-6 py-4 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          {/* GYANSETU emblem */}
          <div
            className="w-12 h-12 flex items-center justify-center overflow-hidden rounded-full"
            aria-label={t("header.logo")}
          >
            <img
              src={logoPng}
              alt={t("header.logo")}
              className="w-full h-full object-cover"
            />
          </div>

          <div>
            <h1 className="text-xl font-bold text-foreground">GYANSETU</h1>
            <p className="text-sm text-muted-foreground">{t("app.tagline")}</p>
          </div>
        </div>

        {/* Accessibility controls */}
        <div className="flex items-center space-x-2">
          <Button
            variant="secondary"
            size="sm"
            className="touch-target"
            onClick={toggleContrast}
            aria-label={t("header.contrast")}
            data-testid="button-toggle-contrast"
          >
            <Contrast className="h-5 w-5" aria-hidden="true" />
          </Button>

          <Button
            variant="secondary"
            size="sm"
            className="touch-target"
            onClick={() => setLocation("/profile")}
            aria-label={t("header.settings")}
            data-testid="button-settings"
          >
            <Settings className="h-5 w-5" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </header>
  );
}
