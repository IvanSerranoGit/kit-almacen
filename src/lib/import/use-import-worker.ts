"use client";

import { useCallback, useEffect, useRef } from "react";
import type { ParsedSummary, WorkerRequest, WorkerResponse } from "./protocol";
import type { CatalogItem, ImportResult, ImportTarget, Mapping } from "./types";

type Pending = { resolve(value: WorkerResponse): void; reject(error: Error): void };
type Send = WorkerRequest extends infer R ? (R extends WorkerRequest ? Omit<R, "id"> : never) : never;

/** Web Worker de importación: se crea al primer uso y se cierra al salir de la pantalla. */
export function useImportWorker() {
  const worker = useRef<Worker | null>(null);
  const pending = useRef(new Map<number, Pending>());
  const next = useRef(0);

  useEffect(
    () => () => {
      worker.current?.terminate();
      worker.current = null;
    },
    [],
  );

  const send = useCallback((request: Send, transfer: Transferable[] = []): Promise<WorkerResponse> => {
    if (!worker.current) {
      worker.current = new Worker(new URL("./import.worker.ts", import.meta.url), { type: "module" });
      worker.current.addEventListener("message", (event: MessageEvent<WorkerResponse>) => {
        const waiting = pending.current.get(event.data.id);
        pending.current.delete(event.data.id);
        if (event.data.type === "error") waiting?.reject(new Error(event.data.message));
        else waiting?.resolve(event.data);
      });
      worker.current.addEventListener("error", () => {
        for (const waiting of pending.current.values()) waiting.reject(new Error("No se pudo procesar el archivo"));
        pending.current.clear();
      });
    }
    const id = ++next.current;
    return new Promise((resolve, reject) => {
      pending.current.set(id, { resolve, reject });
      worker.current!.postMessage({ ...request, id }, transfer);
    });
  }, []);

  const parse = useCallback(
    async (data: ArrayBuffer): Promise<ParsedSummary> => {
      const response = await send({ type: "parse", data }, [data]);
      if (response.type !== "parsed") throw new Error("Respuesta inesperada");
      return response.summary;
    },
    [send],
  );

  const validate = useCallback(
    async (input: { headerRow: number; mapping: Mapping; target: ImportTarget; catalog: CatalogItem[]; today: string }): Promise<ImportResult> => {
      const response = await send({ type: "validate", ...input });
      if (response.type !== "validated") throw new Error("Respuesta inesperada");
      return response.result;
    },
    [send],
  );

  return { parse, validate };
}
