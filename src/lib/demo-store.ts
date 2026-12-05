import { useEffect, useState, useCallback } from "react";
import type { Dispatch, SetStateAction } from "react";

/**
 * Shared browser persistence for the interactive prototype.
 * This keeps list and detail screens in sync across navigation and reloads.
 * It is intentionally not a substitute for an authenticated server database.
 */
export function useDemoCollection<T>(
  storageKey: string,
  initialItems: T[],
): [T[], Dispatch<SetStateAction<T[]>>, boolean] {
  const [items, setItemsState] = useState<T[]>(initialItems);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(storageKey);
      if (stored) {
        const parsed: unknown = JSON.parse(stored);
        if (Array.isArray(parsed)) setItemsState(parsed as T[]);
      }
    } catch (error) {
      console.error(`Unable to read demo collection "${storageKey}"`, error);
    }
    setReady(true);

    const handleStorage = (event: StorageEvent) => {
      if (event.key !== storageKey || !event.newValue) return;
      try {
        const parsed: unknown = JSON.parse(event.newValue);
        if (Array.isArray(parsed)) setItemsState(parsed as T[]);
      } catch (error) {
        console.error(`Unable to sync demo collection "${storageKey}"`, error);
      }
    };

    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, [storageKey]);

  useEffect(() => {
    if (!ready) return;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(items));
    } catch (error) {
      console.error(`Unable to save demo collection "${storageKey}"`, error);
    }
  }, [items, ready, storageKey]);

  const setItems = useCallback<Dispatch<SetStateAction<T[]>>>((update) => {
    setItemsState(update);
  }, []);

  return [items, setItems, ready];
}
