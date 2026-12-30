import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import TricolorHeader from "@/components/layout/tricolor-header";
import BottomNavigation from "@/components/layout/bottom-navigation";
import { useTTS } from "@/hooks/use-tts";
import { toast } from "@/hooks/use-toast";
import { useLanguage } from "@/hooks/use-language";
import { useAuth } from "@/hooks/use-auth";
import { useLocation } from "wouter";
import {
  Accessibility,
  Database,
  Download,
  Globe,
  Info,
  Languages,
  Play,
  Trash2,
  Volume2,
} from "lucide-react";
import {
  clearQuizProgress,
  notifyProgressChanged,
  readQuizProgress,
} from "@/lib/quiz-progress";
import { clearStudyActivity } from "@/lib/study-stats";

type Preferences = {
  preferredLanguage: "english" | "hindi";
  voiceEnabled: boolean;
  highContrastMode: boolean;
};

function readPreferences(language: "english" | "hindi"): Preferences {
  const defaults: Preferences = {
    preferredLanguage: language,
    voiceEnabled: true,
    highContrastMode: localStorage.getItem("gyansetu-high-contrast") === "true",
  };
  const serialized = localStorage.getItem("gyansetu-profile-preferences");
  if (serialized === null) return defaults;

  try {
    const parsed: unknown = JSON.parse(serialized);
    if (
      typeof parsed !== "object" ||
      parsed === null ||
      !("voiceEnabled" in parsed) ||
      typeof parsed.voiceEnabled !== "boolean" ||
      !("highContrastMode" in parsed) ||
      typeof parsed.highContrastMode !== "boolean"
    ) {
      throw new Error("Saved profile preferences are invalid");
    }

    return {
      preferredLanguage: language,
      voiceEnabled: parsed.voiceEnabled,
      highContrastMode: parsed.highContrastMode,
    };
  } catch (error) {
    console.error("Could not read saved profile preferences:", error);
    return defaults;
  }
}

export default function Profile() {
  const { language, setLanguage } = useLanguage();
  const { user, notice, logout, deleteAccount, authenticatedFetch } = useAuth();
  const [, setLocation] = useLocation();
  const [preferences, setPreferences] = useState(() =>
    readPreferences(language),
  );
  const [accountError, setAccountError] = useState<string | null>(null);

  const { speak } = useTTS();
  const lastUpdated =
    language === "hindi" ? "25 दिसंबर 2026" : "25 December 2026";

  useEffect(() => {
    if (preferences.highContrastMode) {
      document.documentElement.setAttribute("data-contrast", "high");
    } else {
      document.documentElement.removeAttribute("data-contrast");
    }
  }, [preferences.highContrastMode]);

  const handlePreferenceChange = <K extends keyof Preferences>(
    key: K,
    value: Preferences[K],
  ) => {
    const newPreferences = { ...preferences, [key]: value };
    try {
      localStorage.setItem(
        "gyansetu-profile-preferences",
        JSON.stringify(newPreferences),
      );
    } catch (error) {
      console.error("Could not save profile preferences:", error);
      toast({
        title: "Settings Not Saved",
        description: "Your browser could not save these settings.",
        variant: "destructive",
      });
      return;
    }
    setPreferences(newPreferences);
    toast({
      title: "Settings Updated",
      description: "Your preferences have been saved on this device.",
    });
  };

  const handleLanguageChange = (language: "english" | "hindi") => {
    setLanguage(language);
    handlePreferenceChange("preferredLanguage", language);
    const message =
      language === "english"
        ? "Language preference changed to English"
        : "भाषा वरीयता हिंदी में बदली गई";
    speak(message, language);
  };

  const handleVoiceToggle = (enabled: boolean) => {
    handlePreferenceChange("voiceEnabled", enabled);
    speak(
      enabled ? "Voice features enabled" : "Voice features disabled",
      language,
    );
  };

  const handleContrastToggle = (enabled: boolean) => {
    handlePreferenceChange("highContrastMode", enabled);
    speak(
      enabled ? "High contrast mode enabled" : "High contrast mode disabled",
      language,
    );

    // Apply contrast mode immediately
    if (enabled) {
      document.documentElement.setAttribute("data-contrast", "high");
    } else {
      document.documentElement.removeAttribute("data-contrast");
    }
    localStorage.setItem("gyansetu-high-contrast", String(enabled));
  };

  const handleExportProgress = () => {
    try {
      const progress = readQuizProgress(window.localStorage);

      const blob = new Blob([JSON.stringify(progress, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `gyansetu-progress-${new Date().toISOString().split("T")[0]}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      speak("Progress data exported successfully as a JSON file.", language);
      toast({
        title: "Export Successful",
        description: "Your device progress has been downloaded.",
      });
    } catch (error) {
      console.error("Export error:", error);
      speak("Failed to export progress data.", language);
      toast({
        title: "Export Failed",
        description: "There was an error exporting your data.",
        variant: "destructive",
      });
    }
  };

  const handleClearData = async () => {
    if (
      confirm(
        preferences.preferredLanguage === "english"
          ? "Are you sure you want to clear all your progress data? This action cannot be undone."
          : "क्या आप वाकई अपना सारा प्रगति डेटा मिटाना चाहते हैं? इस क्रिया को पूर्ववत नहीं किया जा सकता है।",
      )
    ) {
      try {
        if (user) {
          const response = await authenticatedFetch("/api/device-progress", {
            method: "DELETE",
          });
          if (!response.ok) {
            throw new Error(
              `Server progress could not be cleared (${response.status})`,
            );
          }
        }
        clearQuizProgress(window.localStorage);
        clearStudyActivity(window.localStorage);
        window.localStorage.removeItem("gyansetu-offline-content");
        notifyProgressChanged();

        speak("All progress data has been cleared successfully.", language);
        toast({
          title: "Data Cleared",
          description: "Your progress has been reset.",
        });
      } catch (error) {
        console.error("Clear data error:", error);
        speak("Failed to clear progress data.", language);
        toast({
          title: "Clear Failed",
          description: "There was an error clearing your progress data.",
          variant: "destructive",
        });
      }
    }
  };

  const handleLogout = async () => {
    setAccountError(null);
    try {
      await logout();
    } catch (error) {
      setAccountError(
        error instanceof Error ? error.message : "Sign out failed.",
      );
    }
  };

  const handleDeleteAccount = async () => {
    if (
      !confirm(
        "Permanently delete your account and all associated data? This cannot be undone.",
      )
    ) {
      return;
    }
    setAccountError(null);
    try {
      await deleteAccount();
    } catch (error) {
      setAccountError(
        error instanceof Error ? error.message : "Account deletion failed.",
      );
    }
  };

  return (
    <div className="gyansetu-container">
      <TricolorHeader />

      <main className="flex-1 px-6 py-6 space-y-6" role="main">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">Profile Settings</h1>
          <button
            onClick={() =>
              speak(
                language === "hindi"
                  ? `प्रोफ़ाइल सेटिंग्स पेज। भाषा, आवाज़ और सुगम्यता विकल्प बदलें। अंतिम अपडेट: ${lastUpdated}.`
                  : `Profile settings page. Adjust your preferences for language, voice features, and accessibility options. Last Updated: ${lastUpdated}.`,
                language,
              )
            }
            className="p-2 rounded-md bg-primary text-primary-foreground hover:bg-primary/90"
            aria-label={
              language === "hindi"
                ? "प्रोफ़ाइल विवरण सुनें"
                : "Read page description aloud"
            }
            data-testid="button-speak-description"
          >
            <Volume2 className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Account</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {user ? (
              <>
                <p className="break-all text-sm">{user.email}</p>
                <div className="flex flex-wrap gap-3">
                  <Button variant="secondary" onClick={handleLogout}>
                    Sign out
                  </Button>
                  <Button variant="destructive" onClick={handleDeleteAccount}>
                    Delete account
                  </Button>
                </div>
              </>
            ) : (
              <div className="flex flex-wrap gap-3">
                <Button onClick={() => setLocation("/login")}>Sign in</Button>
                <Button
                  variant="secondary"
                  onClick={() => setLocation("/register")}
                >
                  Create account
                </Button>
              </div>
            )}
            {(accountError || notice) && (
              <p
                className="text-sm text-destructive"
                role={accountError ? "alert" : "status"}
                aria-live={accountError ? "assertive" : "polite"}
              >
                {accountError ?? notice}
              </p>
            )}
            {!user && (
              <p className="text-sm text-muted-foreground">
                Guest mode is available. Sign in to sync your progress.
              </p>
            )}
          </CardContent>
        </Card>

        {/* Language Preferences */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <Languages
                className="mr-2 h-5 w-5 text-primary"
                aria-hidden="true"
              />
              Language Preferences / भाषा वरीयताएं
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Button
                variant={
                  preferences.preferredLanguage === "english"
                    ? "default"
                    : "secondary"
                }
                className="h-auto p-4"
                onClick={() => handleLanguageChange("english")}
                data-testid="button-language-english"
              >
                <div className="text-center">
                  <Globe className="mb-2 h-5 w-5" aria-hidden="true" />
                  <div className="font-medium">English</div>
                  <div className="text-xs opacity-75">Primary Language</div>
                </div>
              </Button>

              <Button
                variant={
                  preferences.preferredLanguage === "hindi"
                    ? "default"
                    : "secondary"
                }
                className="h-auto p-4"
                onClick={() => handleLanguageChange("hindi")}
                data-testid="button-language-hindi"
              >
                <div className="text-center">
                  <Languages className="mb-2 h-5 w-5" aria-hidden="true" />
                  <div className="font-medium">हिंदी</div>
                  <div className="text-xs opacity-75">मुख्य भाषा</div>
                </div>
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Accessibility Settings */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <Accessibility
                className="mr-2 h-5 w-5 text-primary"
                aria-hidden="true"
              />
              Accessibility Settings
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <Label
                  htmlFor="voice-enabled"
                  className="text-base font-medium"
                >
                  Voice Features
                </Label>
                <p className="text-sm text-muted-foreground">
                  Enable text-to-speech and voice commands
                </p>
              </div>
              <Switch
                id="voice-enabled"
                checked={preferences.voiceEnabled}
                onCheckedChange={handleVoiceToggle}
                data-testid="switch-voice-enabled"
              />
            </div>

            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <Label
                  htmlFor="high-contrast"
                  className="text-base font-medium"
                >
                  High Contrast Mode
                </Label>
                <p className="text-sm text-muted-foreground">
                  Increase contrast for better visibility
                </p>
              </div>
              <Switch
                id="high-contrast"
                checked={preferences.highContrastMode}
                onCheckedChange={handleContrastToggle}
                data-testid="switch-high-contrast"
              />
            </div>
          </CardContent>
        </Card>

        {/* Audio Settings */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <Volume2
                className="mr-2 h-5 w-5 text-primary"
                aria-hidden="true"
              />
              Audio Settings
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Button
                variant="secondary"
                className="h-auto p-4"
                onClick={() =>
                  speak(
                    "This is a test of the text-to-speech feature at normal speed",
                    language,
                  )
                }
                data-testid="button-test-speech"
              >
                <div className="text-center">
                  <Play className="mb-2 h-5 w-5" aria-hidden="true" />
                  <div className="font-medium">Test Speech</div>
                  <div className="text-xs opacity-75">Normal Speed</div>
                </div>
              </Button>

              <Button
                variant="secondary"
                className="h-auto p-4"
                onClick={() => {
                  const utterance = new SpeechSynthesisUtterance(
                    "This is a test of the text-to-speech feature at slow speed",
                  );
                  utterance.lang = language === "hindi" ? "hi-IN" : "en-US";
                  utterance.rate = 0.5;
                  speechSynthesis.speak(utterance);
                }}
                data-testid="button-test-slow-speech"
              >
                <div className="text-center">
                  <Play className="mb-2 h-5 w-5" aria-hidden="true" />
                  <div className="font-medium">Test Slow</div>
                  <div className="text-xs opacity-75">Slow Speed</div>
                </div>
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Data Management */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <Database
                className="mr-2 h-5 w-5 text-primary"
                aria-hidden="true"
              />
              Data Management
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Button
                variant="secondary"
                className="h-auto p-4"
                onClick={handleExportProgress}
                data-testid="button-export-progress"
              >
                <div className="text-center">
                  <Download className="mb-2 h-5 w-5" aria-hidden="true" />
                  <div className="font-medium">Export Progress</div>
                  <div className="text-xs opacity-75">Download your data</div>
                </div>
              </Button>

              <Button
                variant="secondary"
                className="h-auto p-4"
                onClick={handleClearData}
                data-testid="button-clear-data"
              >
                <div className="text-center">
                  <Trash2 className="mb-2 h-5 w-5" aria-hidden="true" />
                  <div className="font-medium">Clear Data</div>
                  <div className="text-xs opacity-75">Reset progress</div>
                </div>
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* App Information */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <Info className="mr-2 h-5 w-5 text-primary" aria-hidden="true" />
              App Information
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Version</span>
              <span className="font-medium">1.0.0</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">
                {language === "hindi" ? "अंतिम अपडेट" : "Last Updated"}
              </span>
              <span className="font-medium">{lastUpdated}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Developer</span>
              <span className="font-medium">GYANSETU Team</span>
            </div>
          </CardContent>
        </Card>
      </main>

      <BottomNavigation currentPage="profile" />
    </div>
  );
}
