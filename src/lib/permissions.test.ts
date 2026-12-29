import { beforeEach, describe, expect, it } from "vitest";
import { useConnection } from "./connection-store";
import { ROLE_BY_KEY, screensOf } from "./navigation";
import { DEFAULT_CONFIG } from "./engine";
import { isOffline } from "./connection-store";
import { PERMISSIONS, PERMISSION_BY_KEY, can, canOpen, isAssignable, permissionId } from "./permissions";
import { useOperations } from "./store";

describe("matriz de permisos", () => {
  it("la propuesta coincide con la matriz de DIART", () => {
    expect(can("almacen", "requirement")).toBe(true);
    expect(can("servicio", "requirement")).toBe(true);
    expect(can("gerencia", "requirement")).toBe(false);
    expect(can("gerencia", "authorize-requirement")).toBe(true);
    expect(can("cedis", "supply")).toBe(true);
    expect(can("almacen", "receive")).toBe(true);
    expect(can("servicio", "receive")).toBe(false);
    expect(can("compras", "purchase-order")).toBe(true);
    expect(can("cedis", "purchase-receipt")).toBe(true);
    expect(PERMISSION_BY_KEY.reports.profiles).toEqual({ cedis: "site", almacen: "site", servicio: "site", compras: "network", gerencia: "network" });
  });

  it("cada permiso apunta a una pantalla que tienen todos los perfiles que lo traen", () => {
    for (const permission of PERMISSIONS)
      for (const profile of Object.keys(permission.profiles) as (keyof typeof permission.profiles)[]) {
        if (permission.key === "reports") continue;
        expect(isAssignable(profile, permission), `${permission.key} → ${profile}`).toBe(true);
      }
  });

  it("los cambios dan o quitan permisos solo donde el perfil tiene la pantalla", () => {
    expect(can("servicio", "remission", { [permissionId("remission", "servicio")]: false })).toBe(false);
    expect(can("gerencia", "purchase-receipt", { [permissionId("purchase-receipt", "gerencia")]: true })).toBe(true);
    // Gerencia no trabaja desde una sede, y Compras no tiene la pantalla de surtido.
    expect(can("gerencia", "requirement", { [permissionId("requirement", "gerencia")]: true })).toBe(false);
    expect(can("compras", "supply", { [permissionId("supply", "compras")]: true })).toBe(false);
  });

  it("sin su permiso, la pantalla de captura sale del menú", () => {
    const role = ROLE_BY_KEY["almacen-leon"];
    const off = { [permissionId("receive", "almacen")]: false };
    expect(canOpen("almacen", "recibir", off)).toBe(false);
    expect(screensOf(role, DEFAULT_CONFIG, {}).some((s) => s.slug === "recibir")).toBe(true);
    expect(screensOf(role, DEFAULT_CONFIG, off).some((s) => s.slug === "recibir")).toBe(false);
    expect(canOpen("almacen", "existencias", off)).toBe(true);
  });
});

describe("conectividad y cola de sincronización", () => {
  beforeEach(() => {
    useOperations.getState().reset();
    useConnection.getState().reset();
  });

  it("Texcoco arranca sin conexión y se puede simular en cualquier espacio", () => {
    const texcoco = ROLE_BY_KEY["almacen-texcoco"];
    const leon = ROLE_BY_KEY["almacen-leon"];
    expect(isOffline(texcoco, DEFAULT_CONFIG, {})).toBe(true);
    expect(isOffline(leon, DEFAULT_CONFIG, {})).toBe(false);
    expect(isOffline(ROLE_BY_KEY.gerencia, DEFAULT_CONFIG, {})).toBe(false);
    expect(isOffline(leon, DEFAULT_CONFIG, { "almacen-leon": true })).toBe(true);
    expect(isOffline(texcoco, DEFAULT_CONFIG, { "almacen-texcoco": false })).toBe(false);
  });

  it("al sincronizar, lo capturado sin conexión pasa al final y lo que ya no procede se descarta", () => {
    const ops = useOperations.getState();
    const first = ops.addOps([{ kind: "REQ", site: "TEX", folio: "RQ-QA-1", user: "Texcoco", lines: [{ ref: PERMISSIONS.length ? "BSD-20-10" : "", qty: 2 }] }]);
    expect(first.rejected).toBe(0);
    const before = useOperations.getState().ops;
    expect(before).toHaveLength(1);
    // El mismo folio se registra en línea mientras tanto: al llegar, el de la cola ya no procede.
    useOperations.setState({ ops: [...before, { kind: "REQ", site: "LEO", folio: "RQ-QA-2", user: "León", lines: [{ ref: "BSD-20-10", qty: 1 }], group: first.group + 1, minute: 600 }] });
    expect(useOperations.getState().sync([first.group]).rejected).toBe(0);
    expect(useOperations.getState().ops.map((op) => (op.kind === "REQ" ? op.folio : ""))).toEqual(["RQ-QA-2", "RQ-QA-1"]);

    useOperations.setState({ ops: [{ ...before[0] }, { kind: "REQ", site: "LEO", folio: "RQ-QA-1", user: "León", lines: [{ ref: "BSD-20-10", qty: 1 }], group: first.group + 2, minute: 600 }] });
    // (La segunda se guardó sin validar para simular que llegó primero al servidor.)
    const result = useOperations.getState().sync([first.group]);
    expect(result.rejected).toBe(1);
    expect(useOperations.getState().ops).toHaveLength(1);
  });

  it("la cola se limpia de lo que se deshizo", () => {
    const connection = useConnection.getState();
    connection.enqueue({ group: 1, role: "almacen-texcoco", label: "a", minute: 1 });
    connection.enqueue({ group: 2, role: "almacen-texcoco", label: "b", minute: 2 });
    useConnection.getState().keep(new Set([2]));
    expect(useConnection.getState().queue.map((q) => q.group)).toEqual([2]);
    useConnection.getState().remove([2]);
    expect(useConnection.getState().queue).toHaveLength(0);
  });
});
