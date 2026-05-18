import { useCallback, useState } from "react";
import type { TemplateDoc } from "@/types/template-editor";

const MAX_HISTORY = 100;

interface HistoryState {
  past: TemplateDoc[];
  doc: TemplateDoc;
  future: TemplateDoc[];
}

export function useHistory(initial: TemplateDoc) {
  const [state, setState] = useState<HistoryState>({
    past: [],
    doc: initial,
    future: [],
  });

  const setDoc = useCallback(
    (
      next: TemplateDoc | ((prev: TemplateDoc) => TemplateDoc),
      opts?: { ephemeral?: boolean }
    ) => {
      setState((prev) => {
        const resolved =
          typeof next === "function"
            ? (next as (p: TemplateDoc) => TemplateDoc)(prev.doc)
            : next;
        if (opts?.ephemeral) {
          return { ...prev, doc: resolved };
        }
        const newPast = [...prev.past, prev.doc];
        if (newPast.length > MAX_HISTORY) newPast.shift();
        return { past: newPast, doc: resolved, future: [] };
      });
    },
    []
  );

  const undo = useCallback(() => {
    setState((prev) => {
      if (prev.past.length === 0) return prev;
      const newPast = [...prev.past];
      const prevDoc = newPast.pop()!;
      return {
        past: newPast,
        doc: prevDoc,
        future: [prev.doc, ...prev.future],
      };
    });
  }, []);

  const redo = useCallback(() => {
    setState((prev) => {
      if (prev.future.length === 0) return prev;
      const [nextDoc, ...remainingFuture] = prev.future;
      return {
        past: [...prev.past, prev.doc],
        doc: nextDoc,
        future: remainingFuture,
      };
    });
  }, []);

  const reset = useCallback((next: TemplateDoc) => {
    setState({ past: [], doc: next, future: [] });
  }, []);

  return {
    doc: state.doc,
    setDoc,
    undo,
    redo,
    canUndo: state.past.length > 0,
    canRedo: state.future.length > 0,
    reset,
  };
}
