"use client";
/** Tiny shared state: the design with its history, the wind and the flight switch. */
import { useSyncExternalStore } from "react";
import { DEFAULT_DESIGN, DESIGN_PARAM, decodeDesign, encodeDesign, sameDesign, type Design } from "./design";

interface State {
  readonly design: Design;
  readonly past: readonly Design[];
  readonly future: readonly Design[];
  /** Arrived through a shared link. */
  readonly received: boolean;
  readonly wind: number;
  readonly grounded: boolean;
}

const initial: State = {
  design: DEFAULT_DESIGN,
  past: [],
  future: [],
  received: false,
  wind: 1,
  grounded: false,
};

let state = initial;
const listeners = new Set<() => void>();
const tugs = new Set<() => void>();

function set(patch: Partial<State>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

export function subscribe(l: () => void) {
  listeners.add(l);
  return () => void listeners.delete(l);
}
export const getState = () => state;

export function useStore<T>(pick: (s: State) => T): T {
  return useSyncExternalStore(
    subscribe,
    () => pick(state),
    () => pick(initial),
  );
}

/** Keeps the address bar shareable without adding history entries. */
function remember(d: Design) {
  const url = new URL(location.href);
  if (sameDesign(d, DEFAULT_DESIGN)) url.searchParams.delete(DESIGN_PARAM);
  else url.searchParams.set(DESIGN_PARAM, encodeDesign(d));
  history.replaceState(history.state, "", url);
}

export function change(patch: Partial<Design>) {
  const next = { ...state.design, ...patch };
  if (sameDesign(next, state.design)) return;
  set({ design: next, past: [...state.past.slice(-49), state.design], future: [], received: false });
  remember(next);
}

export function undo(): boolean {
  const prev = state.past.at(-1);
  if (!prev) return false;
  set({ design: prev, past: state.past.slice(0, -1), future: [state.design, ...state.future] });
  remember(prev);
  return true;
}

export function redo(): boolean {
  const [next, ...rest] = state.future;
  if (!next) return false;
  set({ design: next, past: [...state.past, state.design], future: rest });
  remember(next);
  return true;
}

export function loadFromUrl() {
  const d = decodeDesign(new URLSearchParams(location.search).get(DESIGN_PARAM));
  if (d && !sameDesign(d, state.design)) set({ design: d, received: true });
}

export function shareUrl(): string {
  const url = new URL(location.pathname, location.origin);
  url.searchParams.set(DESIGN_PARAM, encodeDesign(state.design));
  url.hash = "diseno";
  return url.href;
}

export const setWind = (wind: number) => set({ wind });
export const setGrounded = (grounded: boolean) => set({ grounded });

export function onTug(fn: () => void) {
  tugs.add(fn);
  return () => void tugs.delete(fn);
}
export const tug = () => tugs.forEach((fn) => fn());
