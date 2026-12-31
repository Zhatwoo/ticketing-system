"use client";

import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from "react";
import { ApiError, isMock, queryStore, refreshQueries } from "./api/client";

const toApiError = (e: unknown) =>
  e instanceof ApiError ? e : new ApiError(0, "unknown", "Something went wrong. Please try again.");

export type Query<T> = {
  data: T | undefined;
  /** The last data for any key, to keep a list on screen while its filters change. */
  previous: T | undefined;
  error: ApiError | undefined;
  loading: boolean;
};

/**
 * Loads data and loads it again after every write made through `api`.
 * `key` names what is loaded; a new key loads again, null waits.
 */
export function useQuery<T>(key: string | null, load: () => Promise<T>): Query<T> {
  const version = useSyncExternalStore(queryStore.subscribe, queryStore.version, () => 0);
  const [state, setState] = useState<{ key: string | null; data?: T; error?: ApiError }>({ key: null });
  const onLoad = useEffectEvent(load);

  useEffect(() => {
    if (key === null) return;
    let stale = false;
    onLoad().then(
      (data) => {
        if (!stale) setState({ key, data });
      },
      (e) => {
        // A failed refresh keeps what is already on screen.
        if (!stale) setState((s) => ({ key, data: s.key === key ? s.data : undefined, error: toApiError(e) }));
      },
    );
    return () => {
      stale = true;
    };
  }, [key, version]);

  const current = state.key === key;
  return {
    data: current ? state.data : undefined,
    previous: state.data,
    error: current ? state.error : undefined,
    loading: key !== null && !current,
  };
}

/** Runs a write once at a time. `run` resolves to true when it worked; otherwise `error` says why. */
export function useAction<Args extends unknown[]>(action: (...args: Args) => Promise<unknown>) {
  const [state, setState] = useState<{ pending: boolean; error: ApiError | null }>({ pending: false, error: null });
  const busy = useRef(false);

  async function run(...args: Args) {
    if (busy.current) return false;
    busy.current = true;
    setState({ pending: true, error: null });
    try {
      await action(...args);
      setState({ pending: false, error: null });
      return true;
    } catch (e) {
      const error = toApiError(e);
      setState({ pending: false, error });
      // The session ended: loading again lets the page send the person to the login page.
      if (error.statusCode === 401) refreshQueries();
      return false;
    } finally {
      busy.current = false;
    }
  }
  return { ...state, run, clearError: () => setState((s) => ({ ...s, error: null })) };
}

const clock = {
  subscribe(listener: () => void) {
    const timer = setInterval(listener, 15_000);
    return () => clearInterval(timer);
  },
  now: () => Math.floor(Date.now() / 15_000) * 15,
};
/** Unix seconds, moving on every 15 seconds. 0 while rendering on the server. */
export const useNow = () => useSyncExternalStore(clock.subscribe, clock.now, () => 0);

/** The value once it has stopped changing, for search boxes. */
export function useDebounced<T>(value: T, ms = 250) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return settled;
}

/** The socket only says that something changed; the content always comes from the API, which checks access. */
export function useRealtime(slug: string) {
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") refreshQueries();
    };
    document.addEventListener("visibilitychange", onVisible);
    if (isMock) return () => document.removeEventListener("visibilitychange", onVisible);

    let socket: WebSocket;
    let retry: ReturnType<typeof setTimeout>;
    let wait = 1000;
    let stopped = false;
    const connect = () => {
      const base = window.location.origin.replace(/^http/, "ws");
      socket = new WebSocket(`${base}/api/v1/orgs/${encodeURIComponent(slug)}/events`);
      socket.onopen = () => {
        wait = 1000;
      };
      socket.onmessage = refreshQueries;
      socket.onclose = () => {
        if (stopped) return;
        retry = setTimeout(connect, wait);
        wait = Math.min(wait * 2, 60_000);
      };
    };
    connect();
    return () => {
      stopped = true;
      clearTimeout(retry);
      socket.close();
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [slug]);
}
