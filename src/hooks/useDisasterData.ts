import { useEffect, useState } from 'react';
import { demo } from '../demo.ts';
import { maxPayloadBytes, readSnapshot, type Snapshot } from '../types.ts';

export type Connection = { mode: 'public' } | { mode: 'device'; ip: string } | { mode: 'demo' };

interface Result {
  data?: Snapshot;
  error?: string;
  loading: boolean;
}

const pollInterval = 60000;
const retryInterval = 15000;

function subscribe(
  connection: Exclude<Connection, { mode: 'demo' }>,
  publish: (value: Result) => void,
) {
  let disposed = false;
  let reconnect: number | undefined;
  let socket: WebSocket | undefined;
  let request: AbortController | undefined;
  let lastPush = 0;
  const host = connection.mode === 'device' ? connection.ip : undefined;
  const endpoint = host ? 'http://' + host + '/api/all' : '/api/all';

  function receive(body: unknown) {
    if (typeof body !== 'string' || new TextEncoder().encode(body).length > maxPayloadBytes) {
      throw new Error('Invalid snapshot size');
    }
    const data = readSnapshot(JSON.parse(body));
    publish({ data, loading: false });
  }

  async function fetchSnapshot() {
    if (disposed || request) return;
    const current = new AbortController();
    request = current;
    const timeout = window.setTimeout(() => current.abort(), retryInterval);
    try {
      const response = await fetch(endpoint, {
        signal: current.signal,
        cache: 'no-store',
        redirect: 'error',
      });
      if (!response.ok) throw new Error('No snapshot');
      const body = await response.text();
      if (!disposed && request === current) receive(body);
    } catch {
      if (!disposed && request === current) {
        const error = host
          ? 'Device unavailable or snapshot expired. Check the board IP, Wi-Fi and gateway.'
          : 'Feed server unavailable or snapshot expired. Check the server and retry.';
        publish({ error, loading: false });
      }
    } finally {
      window.clearTimeout(timeout);
      if (request === current) request = undefined;
    }
  }

  function connect() {
    if (disposed || !host) return;
    try {
      socket = new WebSocket('ws://' + host + ':81/ws');
    } catch {
      return; // HTTP polling continues when the browser blocks the socket.
    }
    socket.onmessage = (event) => {
      if (disposed) return;
      try {
        receive(event.data);
        // A delayed HTTP response must not replace a newer push.
        request?.abort();
        request = undefined;
        lastPush = Date.now();
      } catch {
        lastPush = 0;
        void fetchSnapshot();
      }
    };
    socket.onclose = () => {
      lastPush = 0;
      if (!disposed) reconnect = window.setTimeout(connect, retryInterval);
    };
  }

  void fetchSnapshot();
  connect();
  const poll = window.setInterval(() => {
    if (Date.now() - lastPush > pollInterval + retryInterval) void fetchSnapshot();
  }, pollInterval);
  return () => {
    disposed = true;
    request?.abort();
    window.clearTimeout(reconnect);
    window.clearInterval(poll);
    socket?.close();
  };
}

export function useDisasterData() {
  const [connection, setConnection] = useState<Connection>({ mode: 'public' });
  const [state, setState] = useState<Result>({ loading: true });
  const [now, setNow] = useState(Date.now);

  function connect(next: Connection) {
    const time = Date.now();
    setNow(time);
    setConnection(next);
    setState(next.mode === 'demo' ? { data: demo(time), loading: false } : { loading: true });
  }

  useEffect(() => {
    if (connection.mode === 'demo') return;
    const clock = window.setInterval(() => setNow(Date.now()), 30000);
    const unsubscribe = subscribe(connection, (result) => {
      setNow(Date.now());
      setState(result);
    });
    return () => {
      window.clearInterval(clock);
      unsubscribe();
    };
  }, [connection]);

  function refresh() {
    if (connection.mode === 'demo') return connect({ mode: 'demo' });
    setState((current) => ({ ...current, loading: true }));
    setConnection({ ...connection });
  }

  return { ...state, connection, connect, now, refresh };
}
