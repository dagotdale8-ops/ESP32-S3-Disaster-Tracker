import { useCallback, useEffect, useState } from 'react';
import { demo } from '../demo.ts';
import { readSnapshot, type Snapshot } from '../types.ts';

export type Mode = 'public' | 'device' | 'demo';
interface Result {
  key: string;
  data?: Snapshot;
  error?: string;
  loading: boolean;
}

export function useDisasterData(mode: Mode, ip: string) {
  const [revision, setRevision] = useState(0);
  const key = mode === 'device' ? mode + ip : mode;
  const [state, setState] = useState<Result>({ key, loading: true });
  const [now, setNow] = useState(Date.now);
  const refresh = useCallback(() => setRevision(n => n + 1), []);
  useEffect(() => {
    const clock = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(clock);
  }, []);
  useEffect(() => {
    if (mode === 'demo') {
      setState({ key, data: demo(Date.now()), loading: false });
      return;
    }
    let disposed = false;
    let poll = 0;
    let reconnect = 0;
    let socket: WebSocket | undefined;
    let controller: AbortController | undefined;
    let lastPush = 0;
    let generation = 0;
    const address = mode === 'device' ? 'http://' + ip : '';
    function receive(body: string) {
      if (typeof body !== 'string' || new TextEncoder().encode(body).length > 12000) throw new Error('Invalid snapshot size');
      const data = readSnapshot(JSON.parse(body));
      setNow(Date.now());
      setState({ key, data, loading: false });
    }
    function fail() {
      setState({ key, loading: false, error: mode === 'device'
        ? 'Device unavailable or snapshot expired. Check the board IP, Wi-Fi and gateway.'
        : 'Feed server unavailable or snapshot expired. Check the server and retry.' });
    }
    async function request() {
      const ticket = ++generation;
      controller?.abort();
      const current = new AbortController();
      controller = current;
      const timeout = window.setTimeout(() => current.abort(), 15000);
      setState(old => old.key === key ? { ...old, loading: true } : { key, loading: true });
      try {
        const response = await fetch(address + '/api/all', { signal: current.signal, cache: 'no-store', redirect: 'error' });
        if (!response.ok) throw new Error('No snapshot');
        const text = await response.text();
        if (!disposed && generation === ticket) receive(text);
      } catch {
        if (!disposed && generation === ticket) fail();
      } finally { clearTimeout(timeout); }
    }
    function connect() {
      if (disposed) return;
      try { socket = new WebSocket('ws://' + ip + ':81/ws'); }
      catch { return; } // REST still runs if WebSockets are blocked.
      socket.onmessage = event => {
        if (disposed) return;
        try {
          receive(event.data);
          ++generation;
          controller?.abort();
          lastPush = Date.now();
        } catch {
          lastPush = 0;
          void request();
        }
      };
      socket.onclose = () => {
        lastPush = 0;
        if (!disposed) reconnect = window.setTimeout(connect, 15000);
      };
    }
    void request();
    if (mode === 'device') connect();
    poll = window.setInterval(() => {
      if (!lastPush || Date.now() - lastPush > 75000) void request();
    }, 60000);
    return () => {
      disposed = true;
      controller?.abort();
      window.clearTimeout(reconnect);
      window.clearInterval(poll);
      socket?.close();
    };
  }, [key, mode, ip, revision]);
  return { ...(state.key === key ? state : { loading: true, data: undefined, error: undefined }), refresh, now };
}
