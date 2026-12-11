"use client";

import { useEffect } from "react";
import { Sparkles, PanelRightClose } from "lucide-react";
import type { Game } from "@/draw";
import Thread from "@/components/ai/Thread";

type Props = {
  game: Game | null;
  roomId: string;
  open: boolean;
  onClose: () => void;
};

// One thread rather than tabs: the assistant can only build on what came before
// if drawing, critiquing and chatting share a single history.
export default function AISidebar({ game, roomId, open, onClose }: Props) {
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open, onClose]);

  // Stays mounted while closed, only hidden: the thread loads once when the
  // room opens and keeps receiving messages, so reopening shows it at once
  // instead of fetching it again behind a loading flicker.
  return (
    <aside
      aria-label="Assistant"
      hidden={!open}
      className="absolute right-0 top-0 z-40 flex h-full [&[hidden]]:hidden w-full flex-col border-l border-border bg-background shadow-[-16px_0_40px_-24px_rgba(0,0,0,0.25)] duration-200 animate-in slide-in-from-right-4 lg:w-[400px]"
    >
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-border pl-4 pr-2">
        <div className="flex items-center gap-2.5">
          <span className="flex size-7 items-center justify-center rounded-lg bg-foreground text-background">
            <Sparkles className="size-3.5" strokeWidth={2} />
          </span>
          <div className="leading-tight">
            <h2 className="text-[14px] font-medium">Assistant</h2>
            <p className="text-[11px] text-muted-foreground">Everyone in the room sees this thread</p>
          </div>
        </div>
        <button
          onClick={onClose}
          title="Close panel"
          aria-label="Close panel"
          className="flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          <PanelRightClose className="size-4" strokeWidth={1.75} />
        </button>
      </header>

      <div className="min-h-0 flex-1">
        <Thread game={game} roomId={roomId} />
      </div>
    </aside>
  );
}
