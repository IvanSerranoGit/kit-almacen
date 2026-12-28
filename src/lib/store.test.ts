import { beforeEach, describe, expect, it } from "vitest";
import { DEFAULT_CONFIG, ITEMS, TODAY } from "@/lib/engine";
import { useConfig } from "./config-store";
import { snapshotOf, useOperations, type NewOperation } from "./store";

const store = () => useOperations.getState();
const base = snapshotOf([]).S;
const ref = ITEMS.find((i) => base.usable("MAR", i.ref, TODAY) >= 3)!.ref;
const remission = (qty: number): NewOperation => ({ kind: "CON", site: "MAR", remission: true, procedure: "HD-MAR-90001", user: "Iván Castillo", lines: [{ ref, qty }] });

describe("operaciones capturadas", () => {
  beforeEach(() => {
    store().reset();
    useConfig.getState().reset();
  });

  it("registra una remisión, sella hora y grupo, y mueve la existencia", () => {
    const before = snapshotOf(store().ops).S.usable("MAR", ref, TODAY);
    expect(store().addOps([remission(2)]).rejected).toBe(0);
    expect(store().ops).toHaveLength(1);
    expect(store().ops[0].group).toBeTypeOf("number");
    expect(store().ops[0].minute).toBeGreaterThanOrEqual(0);
    const { S } = snapshotOf(store().ops);
    expect(S.usable("MAR", ref, TODAY)).toBe(before - 2);
    expect(S.movements.at(-1)?.captured).toBe(true);
  });

  it("rechaza una remisión sin existencia suficiente y no la guarda", () => {
    expect(store().addOps([remission(1e6)]).rejected).toBe(1);
    expect(store().ops).toHaveLength(0);
  });

  it("deshacer quita el último grupo completo", () => {
    store().addOps([remission(1)]);
    // Dos requerimientos registrados juntos forman un solo grupo.
    store().addOps([
      { kind: "REQ", site: "LEO", folio: "RQ-900010", user: "Patricia Luna", lines: [{ ref, qty: 2 }] },
      { kind: "REQ", site: "LEO", folio: "RQ-900011", user: "Patricia Luna", lines: [{ ref, qty: 1 }] },
    ]);
    // Se fuerza un grupo distinto por si las dos capturas caen en el mismo milisegundo.
    useOperations.setState({ ops: store().ops.map((op, i) => ({ ...op, group: i === 0 ? 1 : 2 })) });
    expect(store().ops).toHaveLength(3);
    expect(store().undo()).toBe(true);
    expect(store().ops).toHaveLength(1);
    expect(store().undo()).toBe(true);
    expect(store().undo()).toBe(false);
  });

  it("restablecer vuelve a los datos originales", () => {
    store().addOps([remission(1)]);
    store().reset();
    expect(store().ops).toHaveLength(0);
    const { S } = snapshotOf(store().ops);
    expect(S.movements).toHaveLength(S.simulatedCount);
  });

  it("no recalcula la simulación si las operaciones no cambian", () => {
    const ops = store().ops;
    expect(snapshotOf(ops)).toBe(snapshotOf(ops));
  });
});

describe("configuración por confirmar", () => {
  beforeEach(() => useConfig.getState().reset());

  it("cambiar los rangos de caducidad recalcula sin repetir la simulación", () => {
    const ops = store().ops;
    const before = snapshotOf(ops);
    useConfig.getState().setExpiryRanges([120, 45, 45]);
    const after = snapshotOf(ops);
    expect(useConfig.getState().config.expiryRanges).toEqual([45, 120]);
    expect(after.S).toBe(before.S);
    expect(after.C.expiry.ranges.map((r) => r.limit)).toEqual([45, 120]);
  });

  it("el flujo de una sede se puede cambiar y restablecer; CEDIS no tiene flujo", () => {
    useConfig.getState().setSite("LEO", { flow: "remission", cutoffDay: 12 });
    expect(useConfig.getState().config.sites.LEO).toMatchObject({ flow: "remission", cutoffDay: 12 });
    useConfig.getState().setSite("CED", { flow: "transfer" });
    expect(useConfig.getState().config.sites.CED.flow).toBeNull();
    useConfig.getState().setSite("LEO", { cutoffDay: 40 });
    expect(useConfig.getState().config.sites.LEO.cutoffDay).toBe(DEFAULT_CONFIG.sites.LEO.cutoffDay);
    useConfig.getState().reset();
    expect(useConfig.getState().config).toEqual(DEFAULT_CONFIG);
  });

  it("no acepta rangos vacíos o inválidos", () => {
    useConfig.getState().setExpiryRanges([0, -5]);
    expect(useConfig.getState().config.expiryRanges).toEqual(DEFAULT_CONFIG.expiryRanges);
  });
});
