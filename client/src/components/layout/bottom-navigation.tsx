import { useLocation } from "wouter";
import {
  Bot,
  CalendarDays,
  ChartColumn,
  FileText,
  House,
  CircleHelp,
  MoreHorizontal,
  UserRound,
  Video,
} from "lucide-react";
import { useLanguage } from "@/hooks/use-language";
import { translate } from "@/lib/translations";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface BottomNavigationProps {
  currentPage:
    | "home"
    | "quiz"
    | "analytics"
    | "profile"
    | "lessons"
    | "notes"
    | "schedules"
    | "gyansarthi";
}

export default function BottomNavigation({
  currentPage,
}: BottomNavigationProps) {
  const [, setLocation] = useLocation();
  const { language } = useLanguage();
  const t = (key: Parameters<typeof translate>[0]) => translate(key, language);

  const navigationItems = [
    {
      key: "home",
      path: "/",
      icon: House,
      label: t("nav.home"),
      ariaLabel: t("voice.homeName"),
    },
    {
      key: "quiz",
      path: "/quiz",
      icon: CircleHelp,
      label: t("nav.quiz"),
      ariaLabel: t("voice.quizName"),
    },
    {
      key: "lessons",
      path: "/lessons",
      icon: Video,
      label: t("nav.videos"),
      ariaLabel: t("voice.videosName"),
    },
    {
      key: "gyansarthi",
      path: "/gyansarthi",
      icon: Bot,
      label: t("nav.gyansarthi"),
      ariaLabel: t("nav.gyansarthi"),
    },
  ];

  const moreItems = [
    { key: "notes", path: "/notes", icon: FileText, label: t("nav.notes") },
    {
      key: "schedules",
      path: "/schedules",
      icon: CalendarDays,
      label: t("nav.guide"),
    },
    {
      key: "analytics",
      path: "/analytics",
      icon: ChartColumn,
      label: t("nav.stats"),
    },
    {
      key: "profile",
      path: "/profile",
      icon: UserRound,
      label: t("nav.profile"),
    },
  ];

  const isMoreCurrent = moreItems.some((item) => item.key === currentPage);

  const handleNavigation = (path: string, label: string) => {
    setLocation(path);

    // Announce navigation for screen readers
    const announcement = document.getElementById("current-announcement");
    if (announcement) {
      announcement.textContent =
        language === "hindi" ? `${label} पर गए` : `Navigated to ${label}`;
    }
  };

  return (
    <nav
      className="bg-card border-t border-border px-2 py-3 sm:px-6"
      role="navigation"
      aria-label={t("nav.main")}
      data-testid="bottom-navigation"
    >
      <div className="flex items-center gap-1">
        {navigationItems.map((item) => (
          <button
            key={item.key}
            className={`touch-target flex min-w-0 flex-1 flex-col items-center space-y-1 p-1 transition-colors ${
              currentPage === item.key
                ? "text-primary"
                : "text-muted-foreground hover:text-foreground"
            }`}
            onClick={() => handleNavigation(item.path, item.label)}
            aria-label={item.ariaLabel}
            aria-current={currentPage === item.key ? "page" : undefined}
            data-testid={`nav-${item.key}`}
          >
            <item.icon className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span className="whitespace-nowrap text-[11px] font-medium sm:text-xs">
              {item.label}
            </span>
          </button>
        ))}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className={`touch-target flex min-w-0 flex-1 flex-col items-center space-y-1 p-1 transition-colors ${
                isMoreCurrent
                  ? "text-primary"
                  : "text-muted-foreground hover:text-foreground"
              }`}
              aria-label={t("nav.more")}
              aria-current={isMoreCurrent ? "page" : undefined}
              data-testid="nav-more"
            >
              <MoreHorizontal className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span className="whitespace-nowrap text-[11px] font-medium sm:text-xs">
                {t("nav.moreLabel")}
              </span>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            aria-label={t("nav.more")}
            data-testid="nav-more-menu"
          >
            {moreItems.map((item) => (
              <DropdownMenuItem
                key={item.key}
                className="min-h-12 cursor-pointer"
                onSelect={() => handleNavigation(item.path, item.label)}
                aria-current={currentPage === item.key ? "page" : undefined}
                data-testid={`nav-${item.key}`}
              >
                <item.icon className="h-4 w-4" aria-hidden="true" />
                {item.label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </nav>
  );
}
