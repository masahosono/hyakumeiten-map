import { useSyncExternalStore } from 'react'

/**
 * A minimal store that holds state outside React.
 * Things outside React (the map, the URL) subscribe to it directly, so keeping them in sync needs no effects.
 * React components read it with useStore().
 */
export type Store<T> = {
  getState(): T
  /** Merges the given fields into the state and notifies the listeners (only if something changed) */
  setState(update: Partial<T> | ((state: T) => Partial<T>)): void
  /** Calls the listener after every change, with the new and the previous state. Returns a function that unsubscribes */
  subscribe(listener: (state: T, previous: T) => void): () => void
}

export function createStore<T extends object>(initial: T): Store<T> {
  let state = initial
  const listeners = new Set<(state: T, previous: T) => void>()
  return {
    getState: () => state,
    setState(update) {
      const patch = typeof update === 'function' ? update(state) : update
      if (Object.entries(patch).every(([key, value]) => Object.is(state[key as keyof T], value))) return
      const previous = state
      state = { ...state, ...patch }
      for (const listener of listeners) listener(state, previous)
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}

/**
 * Reads part of the store in a component and re-renders when it changes.
 * The selector must return a value that is stable while the state doesn't change (a field, not a new object or array)
 */
export function useStore<T, U>(store: Store<T>, select: (state: T) => U): U {
  return useSyncExternalStore(store.subscribe, () => select(store.getState()))
}
