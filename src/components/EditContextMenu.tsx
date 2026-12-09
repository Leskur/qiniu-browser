import { useCallback, useEffect, useState } from "react";
import { isTauri } from "@tauri-apps/api/core";
import { readText } from "@tauri-apps/plugin-clipboard-manager";
import { Button } from "./ui/button";
import { Popover, PopoverContent } from "./ui/popover";

type Editable = HTMLInputElement | HTMLTextAreaElement;

type MenuState = {
  x: number;
  y: number;
  target: Editable;
  canUndo: boolean;
  canCut: boolean;
  canCopy: boolean;
  canPaste: boolean;
  canClear: boolean;
  canSelectAll: boolean;
};

function isEditable(node: EventTarget | null): Editable | null {
  if (!(node instanceof HTMLElement)) return null;
  const el = node.closest("input, textarea");
  if (el instanceof HTMLTextAreaElement) {
    if (el.disabled) return null;
    return el;
  }
  if (el instanceof HTMLInputElement) {
    if (el.disabled) return null;
    const type = (el.type || "text").toLowerCase();
    if (!["text", "search", "password", "email", "url", "tel", "number", ""].includes(type)) {
      return null;
    }
    return el;
  }
  return null;
}

function isPassword(el: Editable) {
  return el instanceof HTMLInputElement && el.type === "password";
}

function isReadOnly(el: Editable) {
  return el.readOnly;
}

function hasSelection(el: Editable) {
  const start = el.selectionStart ?? 0;
  const end = el.selectionEnd ?? 0;
  return end > start;
}

function hasContent(el: Editable) {
  return el.value.length > 0;
}

function isAllSelected(el: Editable) {
  return hasContent(el) && (el.selectionStart ?? 0) === 0 && (el.selectionEnd ?? 0) === el.value.length;
}

/** Native clipboard read — never use browser Clipboard API (it prompts like a webpage). */
async function readClipboardText(): Promise<string | null> {
  if (!isTauri()) return null;
  try {
    const text = await readText();
    if (text == null) return null;
    return text;
  } catch {
    return null;
  }
}

async function clipboardHasText() {
  const text = await readClipboardText();
  return Boolean(text && text.length > 0);
}

function canUndoNow(el: Editable) {
  el.focus();
  try {
    return document.queryCommandEnabled("undo");
  } catch {
    return false;
  }
}

async function buildMenuState(el: Editable, x: number, y: number): Promise<MenuState> {
  el.focus();
  const selected = hasSelection(el);
  const readOnly = isReadOnly(el);
  const password = isPassword(el);
  const content = hasContent(el);
  const pasteable = !readOnly && (await clipboardHasText());

  return {
    x,
    y,
    target: el,
    canUndo: !readOnly && canUndoNow(el),
    canCut: selected && !readOnly && !password,
    canCopy: selected && !password,
    canPaste: pasteable,
    canClear: content && !readOnly,
    canSelectAll: content && !isAllSelected(el),
  };
}

function runOnEditable(el: Editable, action: () => void) {
  el.focus();
  action();
}

/** Same effect as the trailing × clear button: wipe the whole field and notify React. */
function clearContent(el: Editable) {
  el.focus();
  el.select();
  if (!document.execCommand("delete")) {
    el.setRangeText("", 0, el.value.length, "end");
    el.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "deleteContent" }));
  }
}

async function pasteInto(el: Editable) {
  const text = await readClipboardText();
  if (!text) return;
  el.focus();
  // insertText keeps a usable undo entry in Chromium/WebView2.
  if (!document.execCommand("insertText", false, text)) {
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? el.value.length;
    el.setRangeText(text, start, end, "end");
    el.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertFromPaste", data: text }));
  }
}

export function EditContextMenu() {
  const [menu, setMenu] = useState<MenuState | null>(null);

  const close = useCallback(() => setMenu(null), []);

  const refresh = useCallback(async (el: Editable, x: number, y: number) => {
    setMenu(await buildMenuState(el, x, y));
  }, []);

  useEffect(() => {
    const onContextMenu = (event: MouseEvent) => {
      const el = isEditable(event.target);
      if (!el) return;
      event.preventDefault();
      event.stopPropagation();
      void refresh(el, event.clientX, event.clientY);
    };

    // Capture so we beat the app-wide browser-menu blocker and any bubbling handlers.
    window.addEventListener("contextmenu", onContextMenu, true);
    return () => window.removeEventListener("contextmenu", onContextMenu, true);
  }, [refresh]);

  useEffect(() => {
    if (!menu) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [menu, close]);

  if (!menu) return null;

  const items: Array<
    | { type: "sep" }
    | {
        type: "item";
        label: string;
        shortcut?: string;
        enabled: boolean;
        onSelect: () => void | Promise<void>;
      }
  > = [
    {
      type: "item",
      label: "撤销",
      shortcut: "Ctrl+Z",
      enabled: menu.canUndo,
      onSelect: () => runOnEditable(menu.target, () => document.execCommand("undo")),
    },
    { type: "sep" },
    {
      type: "item",
      label: "剪切",
      shortcut: "Ctrl+X",
      enabled: menu.canCut,
      onSelect: () => runOnEditable(menu.target, () => document.execCommand("cut")),
    },
    {
      type: "item",
      label: "复制",
      shortcut: "Ctrl+C",
      enabled: menu.canCopy,
      onSelect: () => runOnEditable(menu.target, () => document.execCommand("copy")),
    },
    {
      type: "item",
      label: "粘贴",
      shortcut: "Ctrl+V",
      enabled: menu.canPaste,
      onSelect: () => pasteInto(menu.target),
    },
    { type: "sep" },
    {
      type: "item",
      label: "全选",
      shortcut: "Ctrl+A",
      enabled: menu.canSelectAll,
      onSelect: () => runOnEditable(menu.target, () => menu.target.select()),
    },
    {
      type: "item",
      label: "清空内容",
      enabled: menu.canClear,
      onSelect: () => clearContent(menu.target),
    },
  ];

  return (
    <Popover open onOpenChange={(open) => { if (!open) close(); }}>
      <PopoverContent
        anchor={{ getBoundingClientRect: () => new DOMRect(menu.x, menu.y, 0, 0) }}
        align="start"
        sideOffset={0}
        className="w-44 gap-0 p-1"
        aria-label="编辑"
        onContextMenu={(event) => event.preventDefault()}
      >
        {items.map((item, index) => {
          if (item.type === "sep") {
            return <div key={`sep-${index}`} className="my-1 border-t border-border/40 dark:border-border" />;
          }
          return (
            <Button
              key={item.label}
              type="button"
              variant="ghost"
              disabled={!item.enabled}
              onClick={() => {
                void (async () => {
                  await item.onSelect();
                  close();
                })();
              }}
              className="h-auto w-full justify-between gap-6 rounded-md px-3 py-1.5 text-sm text-zinc-700 disabled:pointer-events-none disabled:opacity-40 dark:text-foreground"
            >
              <span>{item.label}</span>
              {item.shortcut ? (
                <span className="text-xs tabular-nums text-muted-foreground">{item.shortcut}</span>
              ) : null}
            </Button>
          );
        })}
      </PopoverContent>
    </Popover>
  );
}
