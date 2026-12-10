"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import axios from "axios";
import { RefreshCw, Wifi } from "lucide-react";
import { HTTP_BACKEND, WS_URL } from "@/config";
import Canvas, { RoomInfo } from "./Canvas";

interface OnlineUser {
  userId: string;
  name: string;
}

// If the socket closes faster than this after opening, treat it as a real failure
// (bad token, cold server rejecting the handshake, etc.) rather than a random blip.
const QUICK_FAILURE_MS = 2000;
const MAX_QUICK_FAILURES = 6;

export function RoomCanvas({ roomId }: { roomId: string }) {
  const router = useRouter();
  const [socket, setSocket]           = useState<WebSocket | null>(null);
  const [roomInfo, setRoomInfo]       = useState<RoomInfo | null>(null);
  // Most joins finish in well under a second; only show the waiting card when
  // one does not, so a fast join never flashes it.
  const [slowJoin, setSlowJoin]       = useState(false);
  useEffect(() => {
    if (socket) { setSlowJoin(false); return; }
    const t = setTimeout(() => setSlowJoin(true), 600);
    return () => clearTimeout(t);
  }, [socket]);
  const [onlineUsers, setOnlineUsers] = useState<OnlineUser[]>([]);

  // Connect straight to the WebSocket with retry/backoff — deliberately NOT gated
  // behind a separate /health polling fetch. Brave Shields (and some ad-blockers)
  // silently block a repeating fetch to the same third-party URL as a tracking-beacon
  // pattern, which left Brave users stuck forever waiting on a check that could never
  // pass, even though the real WebSocket connection would have worked fine. The
  // WebSocket itself is what actually matters, so we just retry that directly.
  const [connectGen, setConnectGen] = useState(0);
  const [hasFailedOnce, setHasFailedOnce] = useState(false);
  const [gaveUp, setGaveUp]         = useState(false);
  const failureStreakRef = useRef(0);
  const backoffTimerRef  = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (gaveUp) return;

    const token    = localStorage.getItem("token");
    const userName = localStorage.getItem("userName") ?? "Anonymous";
    if (!token) { router.push("/sign-in"); return; }

    // Fetch room info for the canvas header
    axios.get(`${HTTP_BACKEND}/room/by-id/${roomId}`)
      .then((res) => { if (res.data.room) setRoomInfo(res.data.room); })
      .catch(() => {}); // non-critical — canvas works without it

    const ws = new WebSocket(`${WS_URL}?token=${token}`);
    let intentionalClose = false;
    let openedAt = 0;

    const presenceHandler = (event: MessageEvent) => {
      const msg = JSON.parse(event.data);
      if (msg.type === "presence") setOnlineUsers(msg.users ?? []);
    };
    ws.addEventListener("message", presenceHandler);

    ws.onopen = () => {
      openedAt = Date.now();
      failureStreakRef.current = 0;
      setHasFailedOnce(false);
      setSocket(ws);
      ws.send(JSON.stringify({ type: "join_room", roomId, name: userName }));
    };

    ws.onclose = () => {
      setSocket(null);
      if (intentionalClose) return;

      const closedQuickly = openedAt === 0 || Date.now() - openedAt < QUICK_FAILURE_MS;
      if (!closedQuickly) {
        // Was connected for a while, then dropped — a normal blip, reconnect right away.
        failureStreakRef.current = 0;
        setConnectGen((g) => g + 1);
        return;
      }

      setHasFailedOnce(true);
      failureStreakRef.current += 1;
      if (failureStreakRef.current >= MAX_QUICK_FAILURES) {
        setGaveUp(true);
        return;
      }
      const delay = Math.min(1000 * 2 ** failureStreakRef.current, 8000);
      backoffTimerRef.current = setTimeout(() => setConnectGen((g) => g + 1), delay);
    };

    return () => {
      intentionalClose = true;
      ws.close();
      if (backoffTimerRef.current) { clearTimeout(backoffTimerRef.current); backoffTimerRef.current = null; }
    };
  }, [connectGen, gaveUp, roomId, router]);

  const retryNow = () => {
    if (backoffTimerRef.current) { clearTimeout(backoffTimerRef.current); backoffTimerRef.current = null; }
    failureStreakRef.current = 0;
    setHasFailedOnce(false);
    setGaveUp(false);
    setConnectGen((g) => g + 1);
  };

  if (gaveUp) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-background px-4">
        <div className="w-full max-w-sm rounded-2xl border border-border/60 bg-background/95 p-6 text-center shadow-xl backdrop-blur-md">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10">
            <Wifi className="size-6 text-destructive" />
          </div>
          <h2 className="text-base font-semibold">Couldn&apos;t join this room</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            The realtime connection kept dropping right after connecting. This usually means
            your session needs a refresh — try signing in again, or try once more.
          </p>
          <div className="mt-5 flex justify-center gap-2">
            <button
              onClick={retryNow}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border/60 px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <RefreshCw className="size-3.5" />
              Try again
            </button>
            <button
              onClick={() => router.push("/sign-in")}
              className="rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground transition-all hover:brightness-110 active:scale-95"
            >
              Sign in again
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!socket) {
    return (
      <div
        className="flex h-screen w-screen items-center justify-center bg-background px-4 text-foreground"
        style={{
          backgroundImage: "radial-gradient(circle, color-mix(in srgb, currentColor 10%, transparent) 1px, transparent 1px)",
          backgroundSize: "20px 20px",
        }}
      >
        {(slowJoin || hasFailedOnce) && (
          <div className="sb-rise w-full max-w-sm rounded-2xl border border-border bg-card p-6" role="status">
            <div className="flex items-center gap-3">
              <span className="relative flex size-2.5">
                <span className="absolute inset-0 animate-ping rounded-full bg-primary/40" />
                <span className="relative size-2.5 rounded-full bg-primary" />
              </span>
              <h2 className="text-[15px] font-medium">{hasFailedOnce ? "Waking the server" : "Joining the room"}</h2>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {hasFailedOnce
                ? "The realtime server sleeps when nobody is drawing. It can take up to a minute to start, and you will be dropped in as soon as it does."
                : "Connecting to the other people in this room."}
            </p>
            {hasFailedOnce && (
              <button
                onClick={retryNow}
                className="mt-4 inline-flex h-8 items-center gap-1.5 rounded-lg border border-border px-3 text-[13px] transition-colors hover:bg-accent"
              >
                <RefreshCw className="size-3.5" strokeWidth={1.75} />
                Try again
              </button>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <Canvas
      roomId={roomId}
      socket={socket}
      onlineUsers={onlineUsers}
      roomInfo={roomInfo}
    />
  );
}
