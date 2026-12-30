import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import TricolorHeader from "@/components/layout/tricolor-header";
import BottomNavigation from "@/components/layout/bottom-navigation";
import { useTTS } from "@/hooks/use-tts";
import { toast } from "@/hooks/use-toast";
import { useLanguage, useTranslation } from "@/hooks/use-language";
import { useSpeechRecognition } from "@/hooks/use-speech";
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
import {
  getVoiceConfirmationResponse,
  getVoiceNavigationPath,
  isGlobalVoiceCommand,
  isStopListeningCommand,
} from "@/lib/voice-navigation";
import { voiceCommandProcessor } from "@/lib/voice-commands";

type ConfirmationAction = "clear" | "logout" | "delete";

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
  const t = useTranslation();
  const { user, notice, logout, deleteAccount, authenticatedFetch } = useAuth();
  const [, setLocation] = useLocation();
  const [preferences, setPreferences] = useState(() =>
    readPreferences(language),
  );
  const [accountError, setAccountError] = useState<string | null>(null);
  const [pendingConfirmation, setPendingConfirmation] =
    useState<ConfirmationAction | null>(null);

  const { speak } = useTTS();
  const { recognitionResults, consumeRecognitionResult } =
    useSpeechRecognition();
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
        title: t("profile.settingsNotSavedTitle"),
        description: t("profile.settingsNotSaved"),
        variant: "destructive",
      });
      return;
    }
    setPreferences(newPreferences);
    toast({
      title: t("profile.settingsUpdated"),
      description: t("profile.settingsSaved"),
    });
  };

  const handleLanguageChange = (language: "english" | "hindi") => {
    setLanguage(language);
    handlePreferenceChange("preferredLanguage", language);
    const message = t("common.languageChanged", {
      language: language === "english" ? t("home.english") : t("home.hindi"),
    });
    speak(message, language);
  };

  const handleVoiceToggle = (enabled: boolean) => {
    handlePreferenceChange("voiceEnabled", enabled);
    speak(
      enabled ? t("profile.voiceEnabled") : t("profile.voiceDisabled"),
      language,
    );
  };

  const handleContrastToggle = (enabled: boolean) => {
    handlePreferenceChange("highContrastMode", enabled);
    speak(
      enabled ? t("profile.contrastEnabled") : t("profile.contrastDisabled"),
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

      speak(t("profile.exported"), language);
      toast({
        title: t("profile.exportTitle"),
        description: t("profile.exportDescription"),
      });
    } catch (error) {
      console.error("Export error:", error);
      speak(t("profile.exportFailed"), language);
      toast({
        title: t("profile.exportFailureTitle"),
        description: t("profile.exportFailureDescription"),
        variant: "destructive",
      });
    }
  };

  const handleClearData = async () => {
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

      speak(t("profile.cleared"), language);
      toast({
        title: t("profile.clearTitle"),
        description: t("profile.clearDescription"),
      });
    } catch (error) {
      console.error("Clear data error:", error);
      speak(t("profile.clearFailed"), language);
      toast({
        title: t("profile.clearFailureTitle"),
        description: t("profile.clearFailureDescription"),
        variant: "destructive",
      });
    }
  };

  const handleLogout = async () => {
    setAccountError(null);
    try {
      await logout();
      speak(t("profile.signedOut"), language);
    } catch (error) {
      setAccountError(
        error instanceof Error ? error.message : t("profile.logoutFailed"),
      );
    }
  };

  const handleDeleteAccount = async () => {
    setAccountError(null);
    try {
      await deleteAccount();
      speak(t("profile.accountDeleted"), language);
    } catch (error) {
      setAccountError(
        error instanceof Error ? error.message : t("profile.deleteFailed"),
      );
    }
  };

  const requestConfirmation = (action: ConfirmationAction) => {
    setPendingConfirmation(action);
    const message =
      action === "clear"
        ? t("profile.confirmClear")
        : action === "logout"
          ? t("profile.confirmSignOut")
          : t("profile.confirmDelete");
    speak(`${message} ${t("profile.confirmPrompt")}`, language);
  };

  const confirmPendingAction = async () => {
    const action = pendingConfirmation;
    setPendingConfirmation(null);
    if (action === "clear") await handleClearData();
    if (action === "logout") await handleLogout();
    if (action === "delete") await handleDeleteAccount();
  };

  useEffect(() => {
    for (const result of recognitionResults) {
      if (
        !consumeRecognitionResult(result.id) ||
        getVoiceNavigationPath(result.transcript) ||
        isGlobalVoiceCommand(result.transcript) ||
        isStopListeningCommand(result.transcript)
      ) {
        continue;
      }
      const command = result.transcript
        .toLowerCase()
        .trim()
        .replace(/[.,!?।]/g, "")
        .replace(/\s+/g, " ");
      if (pendingConfirmation) {
        const response = getVoiceConfirmationResponse(command);
        if (response === "yes") {
          void confirmPendingAction();
        } else if (response === "no") {
          setPendingConfirmation(null);
          speak(t("profile.confirmNo"), language);
        }
        continue;
      }

      if (["normal test", "test speech", "सामान्य टेस्ट"].includes(command)) {
        speak(t("profile.normalTestText"), language, { rate: 1 });
      } else if (["slow test", "धीमा टेस्ट"].includes(command)) {
        speak(t("profile.slowTestText"), language, { rate: 0.7 });
      } else if (["voice on", "आवाज़ चालू"].includes(command)) {
        handleVoiceToggle(true);
      } else if (["voice off", "आवाज़ बंद"].includes(command)) {
        handleVoiceToggle(false);
      } else if (["high contrast on", "कंट्रास्ट चालू"].includes(command)) {
        handleContrastToggle(true);
      } else if (["high contrast off", "कंट्रास्ट बंद"].includes(command)) {
        handleContrastToggle(false);
      } else if (["export", "export progress", "निर्यात"].includes(command)) {
        handleExportProgress();
      } else if (["clear data", "मिटाओ"].includes(command)) {
        requestConfirmation("clear");
      } else if (
        ["log out", "logout", "sign out", "लॉग आउट"].includes(command)
      ) {
        requestConfirmation("logout");
      } else if (["delete account", "खाता हटाओ"].includes(command)) {
        requestConfirmation("delete");
      } else if (["sign in", "साइन इन"].includes(command)) {
        setLocation("/login");
      } else if (["create account", "खाता बनाएँ"].includes(command)) {
        setLocation("/register");
      } else {
        const parsed = voiceCommandProcessor.processCommand(command, {
          currentLanguage: language,
        });
        const nextLanguage = parsed?.parameters?.language;
        if (
          parsed?.action === "set_language" &&
          (nextLanguage === "english" || nextLanguage === "hindi")
        ) {
          handleLanguageChange(nextLanguage);
        }
      }
    }
  }, [
    consumeRecognitionResult,
    confirmPendingAction,
    handleContrastToggle,
    handleExportProgress,
    handleLanguageChange,
    handleVoiceToggle,
    language,
    pendingConfirmation,
    recognitionResults,
    setLocation,
    speak,
    t,
  ]);

  return (
    <div className="gyansetu-container">
      <TricolorHeader />

      <main className="flex-1 px-6 py-6 space-y-6" role="main">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">{t("profile.title")}</h1>
          <button
            onClick={() =>
              speak(
                t("profile.readSummary", {
                  language:
                    language === "hindi" ? t("home.hindi") : t("home.english"),
                  date: lastUpdated,
                }),
                language,
              )
            }
            className="p-2 rounded-md bg-primary text-primary-foreground hover:bg-primary/90"
            aria-label={t("profile.read")}
            data-testid="button-speak-description"
          >
            <Volume2 className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {pendingConfirmation ? (
          <Card role="alert" aria-live="assertive">
            <CardContent className="space-y-3 p-4">
              <p>
                {pendingConfirmation === "clear"
                  ? t("profile.confirmClear")
                  : pendingConfirmation === "logout"
                    ? t("profile.confirmSignOut")
                    : t("profile.confirmDelete")}
              </p>
              <p>{t("profile.confirmPrompt")}</p>
              <div className="flex gap-3">
                <Button
                  type="button"
                  onClick={() => void confirmPendingAction()}
                >
                  {t("profile.confirmYes")}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setPendingConfirmation(null)}
                >
                  {t("profile.confirmNo")}
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : null}

        <Card>
          <CardHeader>
            <CardTitle>{t("profile.account")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {user ? (
              <>
                <p className="break-all text-sm">{user.email}</p>
                <div className="flex flex-wrap gap-3">
                  <Button
                    variant="secondary"
                    onClick={() => requestConfirmation("logout")}
                  >
                    {t("profile.signOut")}
                  </Button>
                  <Button
                    variant="destructive"
                    onClick={() => requestConfirmation("delete")}
                  >
                    {t("profile.deleteAccount")}
                  </Button>
                </div>
              </>
            ) : (
              <div className="flex flex-wrap gap-3">
                <Button onClick={() => setLocation("/login")}>
                  {t("profile.signIn")}
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => setLocation("/register")}
                >
                  {t("profile.createAccount")}
                </Button>
              </div>
            )}
            {(accountError || notice) && (
              <p
                className="text-sm text-destructive"
                role={accountError ? "alert" : "status"}
                aria-live={accountError ? "assertive" : "polite"}
              >
                {language === "hindi" && accountError
                  ? t("profile.accountError")
                  : accountError
                    ? accountError
                    : notice
                      ? t(notice)
                      : null}
              </p>
            )}
            {!user && (
              <p className="text-sm text-muted-foreground">
                {t("profile.guestMode")}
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
              {t("profile.languageTitle")}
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
                  <div className="font-medium">{t("home.english")}</div>
                  <div className="text-xs opacity-75">
                    {t("profile.primaryLanguage")}
                  </div>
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
                  <div className="font-medium">{t("home.hindi")}</div>
                  <div className="text-xs opacity-75">
                    {t("profile.primaryLanguage")}
                  </div>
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
              {t("profile.accessibility")}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <Label
                  htmlFor="voice-enabled"
                  className="text-base font-medium"
                >
                  {t("profile.voiceFeatures")}
                </Label>
                <p className="text-sm text-muted-foreground">
                  {t("profile.voiceFeaturesDescription")}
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
                  {t("profile.highContrast")}
                </Label>
                <p className="text-sm text-muted-foreground">
                  {t("profile.highContrastDescription")}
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
              {t("profile.audio")}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Button
                variant="secondary"
                className="h-auto p-4"
                onClick={() => speak(t("profile.normalTestText"), language)}
                data-testid="button-test-speech"
              >
                <div className="text-center">
                  <Play className="mb-2 h-5 w-5" aria-hidden="true" />
                  <div className="font-medium">{t("profile.normalTest")}</div>
                  <div className="text-xs opacity-75">
                    {t("profile.normalSpeed")}
                  </div>
                </div>
              </Button>

              <Button
                variant="secondary"
                className="h-auto p-4"
                onClick={() => {
                  speak(t("profile.slowTestText"), language, { rate: 0.7 });
                }}
                data-testid="button-test-slow-speech"
              >
                <div className="text-center">
                  <Play className="mb-2 h-5 w-5" aria-hidden="true" />
                  <div className="font-medium">{t("profile.slowTest")}</div>
                  <div className="text-xs opacity-75">
                    {t("profile.slowSpeed")}
                  </div>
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
              {t("profile.dataManagement")}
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
                  <div className="font-medium">{t("profile.export")}</div>
                  <div className="text-xs opacity-75">
                    {t("profile.downloadData")}
                  </div>
                </div>
              </Button>

              <Button
                variant="secondary"
                className="h-auto p-4"
                onClick={() => requestConfirmation("clear")}
                data-testid="button-clear-data"
              >
                <div className="text-center">
                  <Trash2 className="mb-2 h-5 w-5" aria-hidden="true" />
                  <div className="font-medium">{t("profile.clearData")}</div>
                  <div className="text-xs opacity-75">
                    {t("profile.resetProgress")}
                  </div>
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
              {t("profile.appInfo")}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex justify-between">
              <span className="text-muted-foreground">
                {t("profile.version")}
              </span>
              <span className="font-medium">1.0.0</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">
                {t("profile.lastUpdated")}
              </span>
              <span className="font-medium">{lastUpdated}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">
                {t("profile.developer")}
              </span>
              <span className="font-medium">GYANSETU Team</span>
            </div>
          </CardContent>
        </Card>
      </main>

      <BottomNavigation currentPage="profile" />
    </div>
  );
}
