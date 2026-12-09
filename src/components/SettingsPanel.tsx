import { type ReactNode } from "react";
import { toast } from "@/lib/toast";
import { isTauri } from "@tauri-apps/api/core";
import { openUrl } from "@tauri-apps/plugin-opener";
import { useAppStore, Theme } from "../store";
import { Palette, LayoutList, Info, MessageSquare, ExternalLink } from "lucide-react";
import { Button } from "./ui/button";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "./ui/select";
import { cn } from "@/lib/utils";

const THEME_ITEMS: { value: Theme; label: string }[] = [
  { value: "light", label: "浅色" },
  { value: "dark", label: "深色" },
  { value: "system", label: "跟随系统" },
];

const PAGE_SIZE_ITEMS = [
  { value: "20", label: "20 项" },
  { value: "50", label: "50 项" },
  { value: "100", label: "100 项" },
  { value: "200", label: "200 项" },
];

const rowClass =
  "flex min-h-11 w-full items-center gap-3 rounded-none border-0 px-3.5 py-2.5 text-left";
const rowFocusClass = "focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring";

function SettingsSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h3 className="px-1 text-xs font-medium text-zinc-500 dark:text-muted-foreground">{title}</h3>
      <div className="divide-y divide-border overflow-hidden rounded-xl bg-zinc-50 dark:bg-card">
        {children}
      </div>
    </section>
  );
}

function SettingsSelectRow({
  icon: Icon,
  label,
  items,
  value,
  onValueChange,
  "aria-label": ariaLabel,
}: {
  icon: typeof Palette;
  label: string;
  items: { value: string; label: string }[];
  value: string;
  onValueChange: (value: string | null) => void;
  "aria-label": string;
}) {
  return (
    <Select items={items} value={value} onValueChange={onValueChange}>
      <SelectTrigger
        aria-label={ariaLabel}
        className={cn(
          rowClass,
          "h-auto border-0 bg-transparent px-3.5 shadow-none",
          "hover:bg-zinc-100/80 dark:bg-transparent dark:hover:bg-accent/50",
          "data-[size=default]:h-auto",
          "justify-between gap-3",
        )}
      >
        <Icon className="size-4 shrink-0 text-zinc-400 dark:text-muted-foreground" />
        <span className="min-w-0 flex-1 text-left text-sm font-normal text-zinc-800 dark:text-foreground">{label}</span>
        <SelectValue className="max-w-fit flex-none grow-0 shrink-0 text-sm text-zinc-500 dark:text-muted-foreground" />
      </SelectTrigger>
      <SelectContent align="end" alignItemWithTrigger={false} className="!w-auto min-w-28">
        {items.map(item => (
          <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function SettingsActionRow({
  icon: Icon,
  trailingIcon: TrailingIcon,
  label,
  value,
  onClick,
}: {
  icon: typeof Palette;
  trailingIcon: typeof Palette;
  label: string;
  value: string;
  onClick: () => void;
}) {
  return (
    <Button variant="ghost"
      type="button"
      onClick={onClick}
      className={cn(
        rowClass,
        rowFocusClass,
        "h-auto justify-start text-left cursor-default transition-colors hover:bg-zinc-100/80 dark:hover:bg-accent/50",
      )}
    >
      <Icon className="size-4 shrink-0 text-zinc-400 dark:text-muted-foreground" />
      <span className="min-w-0 flex-1 text-sm text-zinc-800 dark:text-foreground">{label}</span>
      <span className="shrink-0 text-sm text-zinc-500 dark:text-muted-foreground">{value}</span>
      <TrailingIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
    </Button>
  );
}

export function SettingsPanel({ appVersion }: { appVersion: string }) {
  const {
    theme, setTheme,
    itemsPerPage, setItemsPerPage,
  } = useAppStore();

  return (
    <div className="h-full flex flex-col">
      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="mx-auto w-full max-w-lg space-y-5">
          <SettingsSection title="外观">
            <SettingsSelectRow
              icon={Palette}
              label="主题"
              aria-label="主题"
              items={THEME_ITEMS}
              value={theme}
              onValueChange={value => {
                if (value === "light" || value === "dark" || value === "system") setTheme(value);
              }}
            />
          </SettingsSection>

          <SettingsSection title="文件浏览">
            <SettingsSelectRow
              icon={LayoutList}
              label="每批加载"
              aria-label="每批加载"
              items={PAGE_SIZE_ITEMS}
              value={String(itemsPerPage)}
              onValueChange={value => {
                if (value === "20" || value === "50" || value === "100" || value === "200") {
                  setItemsPerPage(Number(value) as 20 | 50 | 100 | 200);
                }
              }}
            />
          </SettingsSection>

          <SettingsSection title="其他">
            <SettingsActionRow
              icon={MessageSquare}
              trailingIcon={ExternalLink}
              label="问题反馈"
              value="GitHub Issues"
              onClick={() => {
                const url = "https://github.com/Leskur/qiniu-browser/issues";
                if (isTauri()) {
                  openUrl(url).catch(() => toast.error("打开问题反馈页面失败，请重试"));
                } else {
                  window.open(url, "_blank", "noopener,noreferrer");
                }
              }}
            />
            <div className={rowClass}>
              <Info className="size-4 shrink-0 text-zinc-400 dark:text-muted-foreground" />
              <span className="min-w-0 flex-1 text-sm text-zinc-800 dark:text-foreground">应用版本</span>
              <span className="shrink-0 text-sm text-zinc-500 dark:text-muted-foreground">
                {appVersion === "未知" ? appVersion : `v${appVersion}`}
              </span>
              <span aria-hidden="true" className="size-4 shrink-0" />
            </div>
          </SettingsSection>
        </div>
      </div>
    </div>
  );
}
