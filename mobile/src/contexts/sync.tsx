import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { AppState } from "react-native";
import * as Network from "expo-network";
import { useQueryClient } from "@tanstack/react-query";
import { offline } from "../lib/offline";
import { useAuth } from "./auth";
import { cacheJournal } from "../services/shred";

const JournalLayout = createContext({ laidOut: true, onLayout: () => {} });
export const useJournalLayout = () => useContext(JournalLayout);

export function SyncProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  return <AccountSync key={user?.id}>{children}</AccountSync>;
}

function AccountSync({ children }: { children: ReactNode }) {
  const { user, session, refresh } = useAuth();
  const client = useQueryClient();
  const owner = user?.id, token = session?.token;
  const [laidOut, setLaidOut] = useState(false);
  const onLayout = useCallback(() => setLaidOut(true), []);
  const layout = useMemo(() => ({ laidOut, onLayout }), [laidOut, onLayout]);
  const seasonKey = user?.available_seasons.join(",") || "0";
  useEffect(() => {
    if (!owner || !token || !laidOut) return;
    let disposed = false, busy = false, requested = false, failures = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const run = async () => {
      if (disposed || busy || AppState.currentState !== "active") return;
      busy = true; requested = false; clearTimeout(timer);
      try {
        const connected = !offline.status().offline;
        await Promise.all([offline.sync(), connected && cacheJournal(client, owner, seasonKey.split(",").map(Number)),
          connected && refresh().catch(() => {})]);
        if (disposed) return;
        if (offline.status().offline) return;
        failures = 0;
      } catch { failures++; }
      finally {
        busy = false;
        if (!disposed) timer = setTimeout(() => void run(), failures ? Math.min(300_000, 5_000 * 2 ** (failures - 1)) : requested ? 0 : 60_000);
      }
    };
    const wake = () => { if (busy) requested = true; else void run(); };
    offline.setWake(wake);
    let receivedNetworkEvent = false;
    const network = Network.addNetworkStateListener((state) => {
      receivedNetworkEvent = true;
      offline.setOnline(state.isConnected !== false && state.isInternetReachable !== false);
    });
    void Network.getNetworkStateAsync().then((state) => {
      if (!disposed && !receivedNetworkEvent) offline.setOnline(state.isConnected !== false && state.isInternetReachable !== false);
    }).catch(wake);
    const app = AppState.addEventListener("change", (state) => { if (state === "active") wake(); });
    wake();
    return () => { disposed = true; clearTimeout(timer); network.remove(); app.remove(); offline.setWake(undefined); };
  }, [owner, token, client, refresh, seasonKey, laidOut]);
  return <JournalLayout.Provider value={layout}>{children}</JournalLayout.Provider>;
}
