"use client";

import React, { useState, useEffect } from "react";
import { Activity, Zap, CheckCircle2, ChevronDown, RefreshCw } from "lucide-react";
import type { AutonomicHeartbeatData } from "./types";

interface AutonomicHeartbeatPillProps {
  className?: string;
  compact?: boolean;
}

export function AutonomicHeartbeatPill({
  className = "",
  compact = false,
}: AutonomicHeartbeatPillProps) {
  const [data, setData] = useState<AutonomicHeartbeatData | null>(null);
  /** Measured round trip of the last request; null while the server is unreachable. */
  const [latencyMs, setLatencyMs] = useState<number | null>(null);

  const [isOpen, setIsOpen] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const fetchHeartbeat = async () => {
    const startedAt = performance.now();
    try {
      const res = await fetch("/api/teammates/heartbeat", {
        headers: { "Cache-Control": "no-cache" },
      });
      if (!res.ok) throw new Error(`Heartbeat answered ${res.status}`);
      setData(await res.json());
      setLatencyMs(Math.round(performance.now() - startedAt));
    } catch {
      setLatencyMs(null);
    }
  };

  useEffect(() => {
    const first = setTimeout(fetchHeartbeat, 0);
    const interval = setInterval(fetchHeartbeat, 6000);
    return () => {
      clearTimeout(first);
      clearInterval(interval);
    };
  }, []);

  const handleManualRefresh = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsRefreshing(true);
    await fetchHeartbeat();
    setTimeout(() => setIsRefreshing(false), 400);
  };

  const isUp = latencyMs !== null;
  const latency = isUp ? `${latencyMs} ms` : "--";

  return (
    <div className={`relative inline-block ${className}`}>
      {/* Interactive Trigger Pill */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        title="Server status"
        aria-label="Server status"
        className="group flex items-center gap-2 rounded-full border border-white/[0.08] bg-[#0c0f1d]/90 px-2.5 py-1 text-[11px] font-mono text-zinc-300 hover:border-indigo-500/40 hover:bg-[#12162a] transition shadow-sm backdrop-blur-md"
      >
        <span className={`h-2 w-2 shrink-0 rounded-full ${isUp ? "bg-emerald-500" : "bg-zinc-500"}`} />

        <span className="flex items-center gap-1 font-medium text-zinc-200">
          <Activity className={`h-3 w-3 ${isUp ? "text-emerald-400" : "text-zinc-500"}`} />
          <span>Server</span>
        </span>

        <span className="text-zinc-600 font-sans">&bull;</span>

        <span className="flex items-center gap-0.5 text-zinc-400">
          <Zap className="h-2.5 w-2.5 text-amber-400" />
          <span className="text-[10px]">{latency}</span>
        </span>

        {!compact && (
          <span
            className={`hidden sm:inline-flex items-center text-[10px] font-semibold ${isUp ? "text-emerald-400" : "text-zinc-500"}`}
          >
            {isUp ? "reachable" : data ? "unreachable" : "checking"}
          </span>
        )}

        <ChevronDown
          className={`h-3 w-3 text-zinc-500 transition-transform duration-200 ${
            isOpen ? "rotate-180" : ""
          }`}
        />
      </button>

      {/* Popover Dropdown Details */}
      {isOpen && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setIsOpen(false)}
          />
          <div
            className={`absolute ${compact ? "right-0" : "left-0"} top-full mt-2 z-50 w-72 rounded-xl border border-white/[0.1] bg-[#0c0f1d] p-3.5 shadow-2xl backdrop-blur-xl animate-in fade-in slide-in-from-top-1 duration-150`}
          >
            <div className="flex items-center justify-between pb-2 mb-2 border-b border-white/[0.06]">
              <div className="flex items-center gap-2">
                <div className="flex h-5 w-5 items-center justify-center rounded-md bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                  <CheckCircle2 className="h-3 w-3" />
                </div>
                <div>
                  <h4 className="text-xs font-semibold text-white">
                    Server status
                  </h4>
                  <p className="text-[10px] font-mono text-zinc-400">
                    Checked every 6 seconds
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleManualRefresh}
                title="Refresh"
                aria-label="Refresh"
                className="p-1 rounded hover:bg-white/5 text-zinc-400 hover:text-white transition"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin text-indigo-400" : ""}`}
                />
              </button>
            </div>

            <div className="space-y-2 text-[11px] font-mono">
              <div className="flex items-center justify-between py-1 border-b border-white/[0.03]">
                <span className="text-zinc-400">Round trip:</span>
                <span className="text-amber-300 font-semibold">{latency}</span>
              </div>
              <div className="flex items-center justify-between py-1">
                <span className="text-zinc-400">Server up for:</span>
                <span className="text-zinc-200 font-semibold">
                  {data ? `${data.telemetry.uptimeSeconds} s` : "--"}
                </span>
              </div>
            </div>

            <p className="mt-3 rounded-lg bg-white/[0.02] border border-white/[0.04] p-2 text-[10px] text-zinc-400">
              No teammates, vaults or tools are connected in this demo.
            </p>
          </div>
        </>
      )}
    </div>
  );
}
