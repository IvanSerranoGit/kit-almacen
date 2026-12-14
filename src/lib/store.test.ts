import { beforeEach, describe, expect, it } from "vitest";
import { TODAY } from "@/lib/engine";
import { snapshotOf, useOperations } from "./store";

const store = () => useOperations.getState();

describe("operaciones capturadas", () => {
  beforeEach(() => store().reset());

  it("registra una entrega, sella hora y grupo, y mueve la existencia", () => {
    const before = snapshotOf(store().ops).S.usable("NTE", "INY-001", TODAY);
    const result = store().addOps([
      { kind: "SAL", warehouse: "NTE", area: "URG", user: "Jorge Ramírez", lines: [{ sku: "INY-001", qty: 5 }] },
    ]);
    expect(result.rejected).toBe(0);
    expect(store().ops).toHaveLength(1);
    expect(store().ops[0].group).toBeTypeOf("number");
    expect(store().ops[0].minute).toBeGreaterThanOrEqual(0);
    const { S } = snapshotOf(store().ops);
    expect(S.usable("NTE", "INY-001", TODAY)).toBe(before - 5);
    expect(S.movements.at(-1)?.captured).toBe(true);
  });

  it("rechaza una entrega sin existencia suficiente y no la guarda", () => {
    const result = store().addOps([
      { kind: "SAL", warehouse: "NTE", area: "URG", user: "Jorge Ramírez", lines: [{ sku: "INY-001", qty: 1e6 }] },
    ]);
    expect(result.rejected).toBe(1);
    expect(store().ops).toHaveLength(0);
  });

  it("deshacer quita el último grupo completo", () => {
    store().addOps([{ kind: "SAL", warehouse: "NTE", area: "URG", user: "Jorge Ramírez", lines: [{ sku: "INY-001", qty: 1 }] }]);
    // Dos órdenes generadas juntas forman un solo grupo.
    store().addOps([
      { kind: "OC", supplier: "P01", user: "Rosa Gálvez", lines: [{ sku: "CUR-001", qty: 100 }] },
      { kind: "OC", supplier: "P02", user: "Rosa Gálvez", lines: [{ sku: "EPP-001", qty: 10 }] },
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
    store().addOps([{ kind: "SAL", warehouse: "NTE", area: "URG", user: "Jorge Ramírez", lines: [{ sku: "INY-001", qty: 1 }] }]);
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
