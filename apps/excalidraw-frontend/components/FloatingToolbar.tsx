"use client";

import { Copy, Trash2, Lock, Unlock, ArrowUpToLine, ArrowDownToLine } from "lucide-react";
import type { Game, SelectionInfo } from "@/draw";

type Props = { game: Game | null; selection: SelectionInfo; sidebar?: boolean };

// Acts on the selection; the left panel keeps owning tool defaults.
export default function FloatingToolbar({ game, selection, sidebar = false }: Props) {
  if (!game || selection.count === 0) return null;

  const actions = [
    { icon: Copy, label: "Duplicate", run: () => game.duplicateSelected() },
    { icon: ArrowUpToLine, label: "Bring to front", run: () => game.reorderSelected("front") },
    { icon: ArrowDownToLine, label: "Send to back", run: () => game.reorderSelected("back") },
    {
      icon: selection.allLocked ? Lock : Unlock,
      label: selection.allLocked ? "Unlock" : "Lock",
      run: () => game.toggleLockSelected(),
    },
    { icon: Trash2, label: "Delete", run: () => game.deleteSelected() },
  ];

  return (
    // Just under the tool palette wherever it sits (same breakpoints as Canvas),
    // and centred on the visible canvas when the assistant panel is open.
    <div
      style={{ left: sidebar ? "calc(50% - 190px)" : undefined }}
      className={`absolute left-1/2 top-[7.5rem] ${sidebar ? "2xl:top-[4.75rem]" : "xl:top-[4.75rem]"} z-30 flex -translate-x-1/2 items-center gap-0.5 rounded-xl border border-border/60 bg-background/95 p-1 shadow-lg backdrop-blur-md duration-150 animate-in fade-in slide-in-from-top-1`}
    >
      <span className="px-2 text-xs text-muted-foreground">{selection.count} selected</span>
      <div className="mx-0.5 h-5 w-px bg-border/60" />
      {actions.map(({ icon: Icon, label, run }) => (
        <button
          key={label}
          onClick={run}
          title={label}
          aria-label={label}
          className="flex size-8 items-center justify-center rounded-lg hover:bg-accent"
        >
          <Icon className="size-4" />
        </button>
      ))}
    </div>
  );
}
