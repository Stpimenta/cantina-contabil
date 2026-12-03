"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import styles from "./deliveries.module.css";
export function DeliveryLiveSync({ eventId }: { eventId: string }) {
  const router = useRouter();
  const [status, setStatus] = useState<
    "connecting" | "connected" | "offline" | "ended"
  >("connecting");
  const refreshTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    let disposed = false,
      socket: WebSocket | undefined,
      retry: ReturnType<typeof setTimeout> | undefined,
      attempt = 0,
      ended = false,
      wasOffline = false;
    function scheduleRefresh() {
      if (disposed || refreshTimer.current) return;
      refreshTimer.current = setTimeout(() => {
        refreshTimer.current = null;
        if (!disposed) router.refresh();
      }, 80);
    }
    function scheduleReconnect() {
      if (disposed || ended) return;
      wasOffline = true;
      setStatus("offline");
      const delay = Math.min(30000, 1000 * 2 ** Math.min(attempt++, 5));
      retry = setTimeout(connect, delay);
    }
    function connect() {
      if (disposed || ended) return;
      const protocol = location.protocol === "https:" ? "wss:" : "ws:";
      const ws = new WebSocket(
        `${protocol}//${location.host}/api/events/${eventId}/deliveries/socket`,
      );
      socket = ws;
      ws.onmessage = (event) => {
        if (disposed || ended) return;
        try {
          const notice = JSON.parse(String(event.data)) as { type?: string };
          if (notice.type === "ready") {
            attempt = 0;
            setStatus("connected");
            if (wasOffline) {
              wasOffline = false;
              scheduleRefresh();
            }
          } else if (notice.type === "delivery-update") {
            scheduleRefresh();
          } else if (notice.type === "session-ended") {
            ended = true;
            setStatus("ended");
            ws.close();
            scheduleRefresh();
          }
        } catch {
          // Ignore malformed frames.
        }
      };
      ws.onclose = (event) => {
        if (disposed) return;
        if (event.code === 4401) {
          ended = true;
          setStatus("ended");
          scheduleRefresh();
          return;
        }
        scheduleReconnect();
      };
      ws.onerror = () => {
        ws.close();
      };
    }
    connect();
    return () => {
      disposed = true;
      if (retry) clearTimeout(retry);
      if (refreshTimer.current) clearTimeout(refreshTimer.current);
      socket?.close();
    };
  }, [eventId, router]);
  if (status === "offline") {
    return (
      <p className={styles.liveOffline} role="status">
        Conexão interrompida. Reconectando automaticamente…
      </p>
    );
  }
  return null;
}
