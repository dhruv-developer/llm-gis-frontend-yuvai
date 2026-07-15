import { useState, useEffect } from "react";
import { 
  Activity, 
  Settings, 
  Play, 
  Pause, 
  Trash2, 
  ChevronDown, 
  ChevronUp, 
  Globe, 
  Clock, 
  CheckCircle, 
  AlertCircle 
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface PingLog {
  timestamp: string;
  url: string;
  status: "success" | "error" | "pinging";
  latency?: number;
  errorMsg?: string;
}

export default function KeepAliveWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [isEnabled, setIsEnabled] = useState(() => {
    const saved = localStorage.getItem("keep_alive_enabled");
    return saved !== null ? saved === "true" : true;
  });
  const [pingUrl, setPingUrl] = useState(() => {
    return localStorage.getItem("keep_alive_url") || "https://llm-gis-backend.onrender.com/health";
  });
  const [intervalSec, setIntervalSec] = useState(() => {
    const saved = localStorage.getItem("keep_alive_interval");
    return saved ? parseInt(saved, 10) : 10;
  });
  
  const [logs, setLogs] = useState<PingLog[]>([]);
  const [successCount, setSuccessCount] = useState(0);
  const [failureCount, setFailureCount] = useState(0);
  const [lastLatency, setLastLatency] = useState<number | null>(null);
  const [isPingingNow, setIsPingingNow] = useState(false);

  // Save config to localStorage
  useEffect(() => {
    localStorage.setItem("keep_alive_enabled", String(isEnabled));
  }, [isEnabled]);

  useEffect(() => {
    localStorage.setItem("keep_alive_url", pingUrl);
  }, [pingUrl]);

  useEffect(() => {
    localStorage.setItem("keep_alive_interval", String(intervalSec));
  }, [intervalSec]);

  const triggerPing = async (urlToPing: string) => {
    const timestamp = new Date().toLocaleTimeString();
    const newLog: PingLog = {
      timestamp,
      url: urlToPing,
      status: "pinging",
    };

    setLogs((prev) => [newLog, ...prev.slice(0, 49)]);

    const startTime = performance.now();
    try {
      // Use cache-busting query parameter to force Render/backend to handle request
      const separator = urlToPing.includes("?") ? "&" : "?";
      const target = `${urlToPing}${separator}t=${Date.now()}`;
      
      const response = await fetch(target, {
        method: "GET",
        mode: "cors",
        headers: {
          "Cache-Control": "no-cache",
        },
      });

      const endTime = performance.now();
      const latency = Math.round(endTime - startTime);

      if (response.ok) {
        setLogs((prev) =>
          prev.map((log, idx) =>
            idx === 0
              ? { ...log, status: "success", latency }
              : log
          )
        );
        setSuccessCount((c) => c + 1);
        setLastLatency(latency);
      } else {
        throw new Error(`HTTP ${response.status}`);
      }
    } catch (err: any) {
      const endTime = performance.now();
      const latency = Math.round(endTime - startTime);
      setLogs((prev) =>
        prev.map((log, idx) =>
          idx === 0
            ? { ...log, status: "error", errorMsg: err.message || "Network Error", latency }
            : log
        )
      );
      setFailureCount((c) => c + 1);
    }
  };

  // Keep-alive timer
  useEffect(() => {
    if (!isEnabled) return;

    // Initial ping
    triggerPing(pingUrl);

    const intervalId = setInterval(() => {
      triggerPing(pingUrl);
    }, intervalSec * 1000);

    return () => clearInterval(intervalId);
  }, [isEnabled, pingUrl, intervalSec]);

  const handleManualPing = async () => {
    if (isPingingNow) return;
    setIsPingingNow(true);
    await triggerPing(pingUrl);
    setIsPingingNow(false);
  };

  const clearLogs = () => {
    setLogs([]);
    setSuccessCount(0);
    setFailureCount(0);
    setLastLatency(null);
  };

  // Determine current status color
  const getStatusColor = () => {
    if (!isEnabled) return "bg-amber-500 shadow-amber-500/50";
    if (logs.length > 0 && logs[0].status === "error") {
      return "bg-rose-500 shadow-rose-500/50";
    }
    return "bg-emerald-500 shadow-emerald-500/50";
  };

  return (
    <div className="fixed bottom-4 right-4 z-50 font-sans">
      {/* Floating Action Button / Status Circle */}
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          className="flex items-center gap-2.5 px-4 py-3 bg-slate-900/90 text-white rounded-full shadow-lg border border-slate-700/50 backdrop-blur-md hover:bg-slate-800 transition duration-200 group"
        >
          <span className="relative flex h-3 w-3">
            <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${getStatusColor()}`}></span>
            <span className={`relative inline-flex rounded-full h-3 w-3 ${getStatusColor()}`}></span>
          </span>
          <span className="text-xs font-semibold tracking-wide uppercase">
            {isEnabled ? "Keep-Alive Active" : "Keep-Alive Paused"}
          </span>
          {lastLatency !== null && (
            <span className="text-[10px] bg-slate-800 px-1.5 py-0.5 rounded text-emerald-400 font-mono">
              {lastLatency}ms
            </span>
          )}
        </button>
      )}

      {/* Expanded Console Panel */}
      {isOpen && (
        <Card className="w-80 sm:w-96 bg-slate-950/95 text-slate-100 shadow-2xl border border-slate-800/80 backdrop-blur-lg rounded-2xl overflow-hidden animate-scale-in">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 bg-slate-900/80 border-b border-slate-850">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-emerald-400 animate-pulse" />
              <span className="font-bold text-sm tracking-tight text-white">Render Keep-Alive Pinger</span>
            </div>
            <button 
              onClick={() => setIsOpen(false)}
              className="text-slate-400 hover:text-white transition p-1 hover:bg-slate-800 rounded-lg"
            >
              <ChevronDown className="h-4 w-4" />
            </button>
          </div>

          {/* Panel Body */}
          <div className="p-4 space-y-4">
            {/* Target URL */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                <Globe className="h-3 w-3" /> Target Endpoint URL
              </label>
              <Input
                type="text"
                value={pingUrl}
                onChange={(e) => setPingUrl(e.target.value)}
                placeholder="https://your-backend.onrender.com/health"
                className="bg-slate-900 border-slate-800 text-xs text-slate-200 focus-visible:ring-emerald-500 h-9 rounded-lg"
              />
            </div>

            {/* Quick Settings */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                  <Clock className="h-3 w-3" /> Ping Every
                </label>
                <div className="flex items-center gap-2">
                  <Input
                    type="number"
                    min={2}
                    max={300}
                    value={intervalSec}
                    onChange={(e) => setIntervalSec(Math.max(2, parseInt(e.target.value, 10) || 10))}
                    className="bg-slate-900 border-slate-800 text-xs text-slate-200 focus-visible:ring-emerald-500 h-8 rounded-lg"
                  />
                  <span className="text-xs text-slate-400">sec</span>
                </div>
              </div>

              <div className="flex items-end justify-between gap-2 pb-0.5">
                <Button
                  variant={isEnabled ? "destructive" : "secondary"}
                  size="sm"
                  onClick={() => setIsEnabled(!isEnabled)}
                  className={`w-full h-8 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 ${
                    isEnabled 
                      ? "bg-amber-600 hover:bg-amber-700 text-white border-0" 
                      : "bg-emerald-600 hover:bg-emerald-700 text-white border-0"
                  }`}
                >
                  {isEnabled ? (
                    <>
                      <Pause className="h-3.5 w-3.5" /> Pause
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5" /> Start
                    </>
                  )}
                </Button>
              </div>
            </div>

            {/* Stats Dashboard */}
            <div className="bg-slate-900/60 border border-slate-900/80 rounded-xl p-3 grid grid-cols-3 gap-2 text-center">
              <div>
                <span className="block text-[10px] text-slate-400 uppercase font-medium">Success</span>
                <span className="text-sm font-bold text-emerald-400">{successCount}</span>
              </div>
              <div className="border-x border-slate-800">
                <span className="block text-[10px] text-slate-400 uppercase font-medium">Failed</span>
                <span className="text-sm font-bold text-rose-400">{failureCount}</span>
              </div>
              <div>
                <span className="block text-[10px] text-slate-400 uppercase font-medium">Latency</span>
                <span className="text-sm font-bold text-indigo-400">
                  {lastLatency !== null ? `${lastLatency}ms` : "-"}
                </span>
              </div>
            </div>

            {/* Ping Trigger & Clean Button */}
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handleManualPing}
                disabled={isPingingNow}
                className="flex-1 bg-slate-900 border-slate-850 hover:bg-slate-800 text-slate-200 text-xs h-8 rounded-lg"
              >
                Ping Now
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={clearLogs}
                className="bg-slate-900 border-slate-850 hover:bg-slate-850 text-slate-400 hover:text-slate-200 text-xs h-8 w-10 p-0 rounded-lg"
                title="Clear statistics & logs"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>

            {/* Live Logs Terminal */}
            <div className="space-y-1.5">
              <div className="flex justify-between items-center">
                <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Console Logs</span>
                {logs.length > 0 && (
                  <span className="text-[9px] text-slate-500 font-mono">showing last {logs.length}</span>
                )}
              </div>
              <div className="bg-slate-950 border border-slate-900 rounded-lg p-2.5 h-32 overflow-y-auto font-mono text-[10px] space-y-1.5 scrollbar-thin scrollbar-thumb-slate-850">
                {logs.length === 0 ? (
                  <div className="text-slate-600 italic text-center pt-8">No pings recorded yet.</div>
                ) : (
                  logs.map((log, idx) => (
                    <div key={idx} className="flex justify-between items-start border-b border-slate-900/50 pb-1 last:border-b-0">
                      <div className="space-y-0.5 max-w-[70%]">
                        <span className="text-slate-500 mr-1.5">[{log.timestamp}]</span>
                        <span className="text-slate-300 break-all">{log.url}</span>
                        {log.errorMsg && (
                          <div className="text-rose-500 text-[9px] font-sans font-medium">{log.errorMsg}</div>
                        )}
                      </div>
                      <div className="text-right">
                        {log.status === "pinging" && (
                          <span className="text-amber-400 animate-pulse">PINGING</span>
                        )}
                        {log.status === "success" && (
                          <span className="text-emerald-400 flex items-center gap-0.5 justify-end font-semibold">
                            <CheckCircle className="h-2.5 w-2.5 inline" />
                            {log.latency}ms
                          </span>
                        )}
                        {log.status === "error" && (
                          <span className="text-rose-400 flex items-center gap-0.5 justify-end font-semibold">
                            <AlertCircle className="h-2.5 w-2.5 inline" />
                            ERR
                          </span>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
