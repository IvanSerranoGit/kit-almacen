// Simulación de 13 semanas de DIART y reproducción de las operaciones capturadas.
// Es determinística: con la misma semilla da siempre lo mismo. El orden de las llamadas
// al generador aleatorio es parte del resultado: no reordenar.
//
// La historia aleatoria se cierra sola antes de la fecha de trabajo; lo que queda abierto
// ese día (el escenario de docs/05-indicaciones-diart.md) se escribe a mano al final,
// así no depende de la semilla ni de la fecha.

import {
  BRANCHES,
  CEDIS,
  DEFAULT_SEED,
  FAMILIES,
  ITEMS,
  ITEM_BY_REF,
  MANAGER_USER,
  PURCHASING_USER,
  SERVICE,
  SITES,
  SITE_BY_KEY,
  SUPPLIERS,
  TODAY,
  WORK_DATE,
  createRng,
  mainWarehouse,
  monthDay as monthDayOf,
  pad,
  startOf,
  weekday as weekdayOf,
  type FamilyKey,
  type Item,
  type SiteKey,
} from "./data";
import type {
  Adjustment,
  AdjustmentKind,
  AdjustmentLine,
  BuildOptions,
  Count,
  CountLine,
  Difference,
  DocumentRef,
  Issue,
  Lot,
  LotLine,
  LotStock,
  Movement,
  MovementType,
  Operation,
  PickLine,
  PurchaseOrder,
  PurchaseRequisition,
  QtyLine,
  Requirement,
  SimState,
  Stamp,
  Supply,
  Transfer,
} from "./types";

/**
 * Lotes del escenario: 6 que vencen en 30 días o menos y 1 vencido.
 * Son medidas de poco uso que solo tiene una sede, por eso nadie las consumió.
 */
const SCENARIO_LOTS: { site: SiteKey; family: FamilyKey; daysLeft: number; qty: number }[] = [
  { site: "LEO", family: "STE", daysLeft: -6, qty: 2 },
  { site: "SAT", family: "GUI", daysLeft: 4, qty: 2 },
  { site: "CED", family: "STE", daysLeft: 9, qty: 3 },
  { site: "LEO", family: "BAL", daysLeft: 13, qty: 2 },
  { site: "PAC", family: "CAT", daysLeft: 18, qty: 3 },
  { site: "CED", family: "BAL", daysLeft: 24, qty: 4 },
  { site: "MAR", family: "STE", daysLeft: 29, qty: 1 },
];

const SHORT_REASON = "Sin existencia suficiente en CEDIS";
const LOT_LETTERS = "ABCDEFGHJKLMNPRSTVWX";

class OperationRejected extends Error {}

type NewMovement = Omit<Movement, "id" | "balance" | "lotBalance" | "warehouse">;

export function build(ops: Operation[] = [], options: BuildOptions = {}): SimState {
  const R = createRng(options.seed ?? DEFAULT_SEED);
  const start = startOf(options.workDate ?? WORK_DATE);
  const weekday = (d: number) => weekdayOf(d, start);
  const monthDay = (d: number) => monthDayOf(d, start);
  const rnd = (a: number, b: number) => a + (b - a) * R();
  const randInt = (a: number, b: number) => Math.floor(rnd(a, b + 1));
  const randMinute = (a: number, b: number) => Math.round(a * 60 + (b - a) * 60 * R());
  const T = TODAY;

  const movements: Movement[] = [];
  const lots = new Map<string, Lot>();
  const stock = new Map<string, LotStock[]>();
  const requirements: Requirement[] = [];
  const supplies: Supply[] = [];
  const transfers: Transfer[] = [];
  const receptions: SimState["receptions"] = [];
  const differences: Difference[] = [];
  const issues: Issue[] = [];
  const counts: Count[] = [];
  const adjustments: Adjustment[] = [];
  const initialLoads: SimState["initialLoads"] = [];
  const authorizations: SimState["authorizations"] = [];
  const purchaseRequisitions: PurchaseRequisition[] = [];
  const purchaseOrders: PurchaseOrder[] = [];
  const rejected: Operation[] = [];

  const requirementByFolio = new Map<string, Requirement>();
  const issueByFolio = new Map<string, Issue>();
  const supplyByFolio = new Map<string, Supply>();
  const transferByFolio = new Map<string, Transfer>();
  /** Piezas en tránsito por `destino|referencia`. */
  const transit = new Map<string, number>();
  /** Piezas en órdenes de compra sin recibir, por referencia. */
  const onOrder = new Map<string, number>();
  /** Existencia objetivo por `sede|referencia`: lo que la sede maneja de cada artículo. */
  const par = new Map<string, number>();
  const usedLots = new Set<string>();
  const perSite: Record<string, Partial<Record<SiteKey, number>>> = { RM: {}, SA: {}, RE: {}, CF: {}, HD: {} };
  const counters = { SU: 0, TR: 0, DF: 0, AJ: 0, CI: 0, RC: 0, EC: 0, RQ: 48210, OC: 3120 };
  let lastId = 0;

  const key = (a: string, b: string) => a + "|" + b;
  const siteFolio = (series: keyof typeof perSite, site: SiteKey, width = 4) => {
    const n = (perSite[series][site] ?? 0) + 1;
    perSite[series][site] = n;
    return `${series}-${site}-${pad(n, width)}`;
  };
  const nextFolio = (series: "SU" | "TR" | "DF" | "AJ" | "CI" | "RC" | "EC", width = 5) => `${series}-${pad(++counters[series], width)}`;
  /** Los folios de ALPHA no son consecutivos para la app: el ERP los usa también para otras cosas. */
  const erpFolio = (series: "RQ" | "OC") => {
    counters[series] += randInt(1, 23);
    return `${series}-${pad(counters[series], 6)}`;
  };

  const lotsOf = (site: SiteKey, ref: string): LotStock[] => {
    const k = key(mainWarehouse(site), ref);
    let list = stock.get(k);
    if (!list) {
      list = [];
      stock.set(k, list);
    }
    return list;
  };
  const total = (site: SiteKey, ref: string) => lotsOf(site, ref).reduce((t, l) => t + l.qty, 0);
  const usable = (site: SiteKey, ref: string, day: number) => lotsOf(site, ref).reduce((t, l) => t + (l.expiry >= day ? l.qty : 0), 0);
  const inTransit = (ref: string, dest?: SiteKey) =>
    dest ? (transit.get(key(dest, ref)) ?? 0) : SITES.reduce((t, s) => t + (transit.get(key(s.key, ref)) ?? 0), 0);

  const push = (m: NewMovement): Movement => {
    const list = lotsOf(m.site, m.ref);
    const movement: Movement = {
      ...m,
      id: ++lastId,
      warehouse: mainWarehouse(m.site),
      balance: list.reduce((t, l) => t + l.qty, 0),
      lotBalance: list.find((l) => l.lot === m.lot)?.qty ?? 0,
    };
    movements.push(movement);
    return movement;
  };

  const put = (site: SiteKey, ref: string, lot: string, expiry: number, qty: number, cost: number) => {
    const list = lotsOf(site, ref);
    const existing = list.find((x) => x.lot === lot);
    if (existing) existing.qty += qty;
    else {
      list.push({ lot, expiry, qty, cost });
      list.sort((x, y) => x.expiry - y.expiry);
    }
  };

  const prune = (site: SiteKey, ref: string) => {
    const k = key(mainWarehouse(site), ref);
    const list = stock.get(k);
    if (list?.some((l) => l.qty <= 0)) stock.set(k, list.filter((l) => l.qty > 0));
  };

  /** Toma piezas de la sede. Sin lote indicado, del que caduca primero; nunca de un lote vencido. */
  const take = (site: SiteKey, ref: string, qty: number, day: number, lot?: string): LotStock[] => {
    const out: LotStock[] = [];
    let rest = qty;
    for (const l of lotsOf(site, ref)) {
      if (rest <= 0) break;
      if (l.expiry < day || l.qty <= 0 || (lot && l.lot !== lot)) continue;
      const taken = Math.min(l.qty, rest);
      l.qty -= taken;
      rest -= taken;
      out.push({ lot: l.lot, expiry: l.expiry, qty: taken, cost: l.cost });
    }
    prune(site, ref);
    return out;
  };

  /** Piezas disponibles para un renglón: del lote indicado o de todos los vigentes. */
  const available = (site: SiteKey, line: PickLine, day: number) =>
    line.lot ? (lotsOf(site, line.ref).find((l) => l.lot === line.lot && l.expiry >= day)?.qty ?? 0) : usable(site, line.ref, day);

  const newLot = (ref: string, expiry: number, cost: number, day: number): Lot => {
    let lot: string;
    do {
      lot = `${LOT_LETTERS[randInt(0, LOT_LETTERS.length - 1)]}${LOT_LETTERS[randInt(0, LOT_LETTERS.length - 1)]}${pad(randInt(0, 99999), 5)}`;
    } while (usedLots.has(lot));
    usedLots.add(lot);
    const entry: Lot = { ref, lot, expiry, cost, entryDay: day, entered: 0 };
    lots.set(key(ref, lot), entry);
    return entry;
  };
  const priceOf = (item: Item) => Math.round((item.cost * rnd(0.94, 1.08)) / 10) * 10;

  const authorize = (document: string, type: SimState["authorizations"][number]["type"], decision: "approved" | "rejected", stamp: Stamp) =>
    authorizations.push({ document, type, decision, ...stamp });

  // ---------- Procesos (los usan la simulación y las capturas) ----------

  /** Consumo por procedimiento: remisión (pide reposición) o salida. */
  function issue(day: number, minute: number, site: SiteKey, remission: boolean, procedure: string, picks: PickLine[], user: string, captured?: boolean): Issue | null {
    const folio = siteFolio(remission ? "RM" : "SA", site);
    const type: MovementType = remission ? "REM" : "SAL";
    const lines: LotLine[] = [];
    for (const pick of picks)
      for (const p of take(site, pick.ref, pick.qty, day, pick.lot)) {
        lines.push({ ref: pick.ref, lot: p.lot, expiry: p.expiry, cost: p.cost, qty: p.qty });
        push({ day, minute, folio, type, site, ref: pick.ref, lot: p.lot, expiry: p.expiry, qty: p.qty, cost: p.cost, user, source: procedure, captured });
      }
    if (!lines.length) return null;
    const doc: Issue = { folio, day, minute, user, captured, kind: remission ? "remission" : "issue", site, procedure, service: SERVICE, lines, status: remission ? "pending" : undefined };
    issues.push(doc);
    issueByFolio.set(folio, doc);
    return doc;
  }

  function register(day: number, minute: number, site: SiteKey, folio: string, lines: QtyLine[], user: string, origin: "manual" | "import", captured?: boolean): Requirement {
    const doc: Requirement = { folio, day, minute, user, captured, site, origin, lines: lines.map((l) => ({ ref: l.ref, qty: l.qty, supplied: 0 })), status: "registered" };
    requirements.push(doc);
    requirementByFolio.set(folio, doc);
    return doc;
  }

  function authorizeRequirement(r: Requirement, stamp: Stamp) {
    r.status = "authorized";
    r.authorized = stamp;
    authorize(r.folio, "requirement", "approved", stamp);
  }

  /**
   * CEDIS surte y envía: saca las piezas por lote y deja la transferencia en tránsito.
   * `requested` es lo pedido por referencia; `picks`, lo que se manda.
   */
  function supply(day: number, minute: number, dest: SiteKey, sources: DocumentRef[], requested: Map<string, number>, picks: PickLine[], user: string, reason?: string, captured?: boolean): Transfer | null {
    const folio = nextFolio("TR");
    const supplyFolio = nextFolio("SU");
    const lines: LotLine[] = [];
    const sent = new Map<string, number>();
    for (const pick of picks)
      for (const p of take(CEDIS, pick.ref, pick.qty, day, pick.lot)) {
        lines.push({ ref: pick.ref, lot: p.lot, expiry: p.expiry, cost: p.cost, qty: p.qty });
        sent.set(pick.ref, (sent.get(pick.ref) ?? 0) + p.qty);
        transit.set(key(dest, pick.ref), (transit.get(key(dest, pick.ref)) ?? 0) + p.qty);
        push({ day, minute, folio, type: "TRS", site: CEDIS, ref: pick.ref, lot: p.lot, expiry: p.expiry, qty: p.qty, cost: p.cost, user, source: supplyFolio, counterpart: dest, captured });
      }
    if (!lines.length) {
      // Nada que mandar: los folios no se usan.
      counters.TR--;
      counters.SU--;
      return null;
    }
    const short = [...requested].some(([ref, qty]) => (sent.get(ref) ?? 0) < qty);
    const transfer: Transfer = { folio, day, minute, user, captured, origin: CEDIS, dest, kind: "supply", supply: supplyFolio, lines, status: "transit", arrivalDay: day + SITE_BY_KEY[dest].transitDays };
    const doc: Supply = {
      folio: supplyFolio,
      day,
      minute,
      user,
      captured,
      dest,
      sources,
      transfer: folio,
      lines: [...requested].map(([ref, qty]) => ({ ref, requested: qty, supplied: sent.get(ref) ?? 0 })),
      reason: short ? (reason ?? SHORT_REASON) : undefined,
    };
    transfers.push(transfer);
    transferByFolio.set(folio, transfer);
    supplies.push(doc);
    supplyByFolio.set(supplyFolio, doc);
    for (const source of sources) {
      if (source.type === "requirement") {
        const r = requirementByFolio.get(source.folio)!;
        for (const l of r.lines) l.supplied = sent.get(l.ref) ?? 0;
        r.status = "transit";
        r.partial = short || undefined;
        r.supply = supplyFolio;
        r.transfer = folio;
      } else {
        const i = issueByFolio.get(source.folio)!;
        i.status = "transit";
        i.transfer = folio;
      }
    }
    return transfer;
  }

  /** Traspaso directo entre sedes, sin surtido de CEDIS. */
  function directTransfer(day: number, minute: number, origin: SiteKey, dest: SiteKey, picks: PickLine[], user: string, captured?: boolean): Transfer | null {
    const folio = nextFolio("TR");
    const lines: LotLine[] = [];
    for (const pick of picks)
      for (const p of take(origin, pick.ref, pick.qty, day, pick.lot)) {
        lines.push({ ref: pick.ref, lot: p.lot, expiry: p.expiry, cost: p.cost, qty: p.qty });
        transit.set(key(dest, pick.ref), (transit.get(key(dest, pick.ref)) ?? 0) + p.qty);
        push({ day, minute, folio, type: "TRS", site: origin, ref: pick.ref, lot: p.lot, expiry: p.expiry, qty: p.qty, cost: p.cost, user, counterpart: dest, captured });
      }
    if (!lines.length) {
      counters.TR--;
      return null;
    }
    const transfer: Transfer = { folio, day, minute, user, captured, origin, dest, kind: "direct", lines, status: "transit", arrivalDay: day + 1 };
    transfers.push(transfer);
    transferByFolio.set(folio, transfer);
    return transfer;
  }

  /** La sede confirma por lote. Lo que no llegó queda como diferencia por aclarar. */
  function receive(day: number, minute: number, t: Transfer, received: Map<string, number> | undefined, user: string, captured?: boolean) {
    const folio = siteFolio("RE", t.dest);
    const missing: LotLine[] = [];
    for (const l of t.lines) {
      const qty = Math.max(0, Math.min(l.qty, received?.get(key(l.ref, l.lot)) ?? l.qty));
      l.received = qty;
      const k = key(t.dest, l.ref);
      transit.set(k, (transit.get(k) ?? 0) - l.qty);
      if (qty > 0) {
        put(t.dest, l.ref, l.lot, l.expiry, qty, l.cost);
        push({ day, minute, folio, type: "REC", site: t.dest, ref: l.ref, lot: l.lot, expiry: l.expiry, qty, cost: l.cost, user, source: t.folio, counterpart: t.origin, captured });
      }
      if (qty < l.qty) missing.push({ ref: l.ref, lot: l.lot, expiry: l.expiry, cost: l.cost, qty: l.qty - qty });
    }
    const reception: SimState["receptions"][number] = { folio, day, minute, user, captured, site: t.dest, transfer: t.folio };
    receptions.push(reception);
    t.reception = folio;
    t.status = missing.length ? "difference" : "received";
    if (missing.length) {
      const difference: Difference = { folio: nextFolio("DF", 4), day, minute, user, captured, site: t.dest, transfer: t.folio, reception: folio, lines: missing, status: "open" };
      differences.push(difference);
      reception.difference = difference.folio;
    }
    for (const source of t.supply ? supplyByFolio.get(t.supply)!.sources : []) {
      if (source.type === "requirement") {
        const r = requirementByFolio.get(source.folio)!;
        // Se cierra solo al recibir completo; con diferencia, cuando se aclara.
        r.status = missing.length ? "received" : "closed";
        if (!missing.length) r.closedDay = day;
      } else issueByFolio.get(source.folio)!.status = "replenished";
    }
    return reception;
  }

  function requestAdjustment(day: number, minute: number, kind: AdjustmentKind, site: SiteKey, source: string, lines: AdjustmentLine[], reason: string, user: string): Adjustment {
    const doc: Adjustment = { folio: nextFolio("AJ"), day, minute, user, kind, site, warehouse: mainWarehouse(site), source, lines, reason, status: "pending" };
    adjustments.push(doc);
    return doc;
  }

  /** Decide una solicitud de ajuste. Solo al aprobarse cambia la existencia. */
  function decideAdjustment(a: Adjustment, approved: boolean, stamp: Stamp) {
    a.status = approved ? "approved" : "rejected";
    a.decided = stamp;
    authorize(a.folio, "adjustment", approved ? "approved" : "rejected", stamp);
    if (!approved) return;
    for (const l of a.lines) {
      if (l.delta > 0) {
        // Un lote que apareció en el conteo y no estaba registrado.
        if (!lots.has(key(l.ref, l.lot))) lots.set(key(l.ref, l.lot), { ref: l.ref, lot: l.lot, expiry: l.expiry, cost: l.cost, entryDay: stamp.day, entered: 0 });
        put(a.site, l.ref, l.lot, l.expiry, l.delta, l.cost);
        push({ day: stamp.day, minute: stamp.minute, folio: a.folio, type: "AJE", site: a.site, ref: l.ref, lot: l.lot, expiry: l.expiry, qty: l.delta, cost: l.cost, user: a.user, source: a.source });
      } else {
        const x = lotsOf(a.site, l.ref).find((s) => s.lot === l.lot);
        const qty = Math.min(-l.delta, x?.qty ?? 0);
        if (!x || qty <= 0) continue;
        x.qty -= qty;
        prune(a.site, l.ref);
        push({ day: stamp.day, minute: stamp.minute, folio: a.folio, type: a.kind === "writeoff" ? "BAJ" : "AJS", site: a.site, ref: l.ref, lot: l.lot, expiry: l.expiry, qty, cost: l.cost, user: a.user, source: a.source });
      }
    }
  }

  /**
   * Aclara una diferencia. Si el faltante apareció en el origen, pide un ajuste de entrada:
   * en la historia simulada Gerencia ya lo aprobó; el de una captura queda por autorizar.
   */
  function resolveDifference(d: Difference, found: boolean, stamp: Stamp, approve = true) {
    d.status = "resolved";
    d.resolution = found ? "found" : "loss";
    d.resolved = stamp;
    if (found) {
      const origin = transferByFolio.get(d.transfer)!.origin;
      const a = requestAdjustment(stamp.day, stamp.minute, "difference", origin, d.folio, d.lines.map((l) => ({ ref: l.ref, lot: l.lot, expiry: l.expiry, cost: l.cost, delta: l.qty })), "Faltante localizado en el origen", approve ? SITE_BY_KEY[origin].storekeeper : stamp.user);
      if (approve) decideAdjustment(a, true, { day: stamp.day, minute: stamp.minute + 25, user: MANAGER_USER });
      else a.captured = true;
      d.adjustment = a.folio;
    }
    const t = transferByFolio.get(d.transfer)!;
    t.status = "received";
    for (const source of t.supply ? supplyByFolio.get(t.supply)!.sources : [])
      if (source.type === "requirement") {
        const r = requirementByFolio.get(source.folio)!;
        r.status = "closed";
        r.closedDay = stamp.day;
      }
  }

  // ---------- Qué maneja cada sede ----------

  const frozen = new Set<string>();
  const scenarioRefs = SCENARIO_LOTS.map((s) => {
    const item = ITEMS.filter((i) => i.family === s.family && !frozen.has(i.ref)).reduce((low, i) => (i.weight < low.weight ? i : low));
    frozen.add(item.ref);
    return item;
  });
  const active = ITEMS.filter((i) => !frozen.has(i.ref));
  const maxWeight = Math.max(...active.map((i) => i.weight));
  /** Artículos que maneja cada sede, por familia, para elegir qué se usa en un procedimiento. */
  const assortment = {} as Record<SiteKey, Record<FamilyKey, Item[]>>;
  for (const s of SITES) {
    const carried = s.kind === "cedis" ? active : active.filter((i) => R() < s.range + (i.weight / maxWeight - 0.35) * 0.5);
    const weightSum = carried.reduce((t, i) => t + i.weight, 0);
    assortment[s.key] = Object.fromEntries(FAMILIES.map((f) => [f.key, [] as Item[]])) as Record<FamilyKey, Item[]>;
    for (const item of carried) {
      par.set(key(s.key, item.ref), Math.max(1, Math.round((s.pieces * item.weight) / weightSum)));
      assortment[s.key][item.family].push(item);
    }
  }

  // ---------- Día 0: carga inicial de cada sede, ya autorizada ----------

  /** Lotes con que arranca cada artículo en la red; las sedes comparten lotes porque los surte CEDIS. */
  const pools = new Map<string, Lot[]>();
  for (const item of active) {
    const pool: Lot[] = [];
    // Ningún lote aleatorio vence en los 30 días siguientes a la fecha de trabajo; unos pocos, entre 31 y 90.
    for (let i = 0; i < 4; i++) pool.push(newLot(item.ref, T + (R() < 0.025 ? randInt(34, 90) : 100 + Math.floor(R() * 800)), priceOf(item), 0));
    pools.set(item.ref, pool);
  }
  for (const s of SITES) {
    const folio = nextFolio("CI", 4);
    let rows = 0;
    let pieces = 0;
    const enter = (ref: string, lot: Lot, qty: number) => {
      put(s.key, ref, lot.lot, lot.expiry, qty, lot.cost);
      lot.entered += qty;
      rows++;
      pieces += qty;
      push({ day: 0, minute: 480, folio, type: "INI", site: s.key, ref, lot: lot.lot, expiry: lot.expiry, qty, cost: lot.cost, user: s.storekeeper });
    };
    for (const family of FAMILIES)
      for (const item of assortment[s.key][family.key]) {
        const qty = par.get(key(s.key, item.ref))!;
        const pool = pools.get(item.ref)!;
        const parts = qty >= 12 ? 3 : qty >= 4 ? 2 : 1;
        const first = randInt(0, pool.length - 1);
        for (let i = 0; i < parts; i++) {
          const share = i === parts - 1 ? qty - Math.floor(qty / parts) * (parts - 1) : Math.floor(qty / parts);
          enter(item.ref, pool[(first + i) % pool.length], share);
        }
      }
    SCENARIO_LOTS.forEach((scripted, i) => {
      if (scripted.site !== s.key) return;
      const item = scenarioRefs[i];
      enter(item.ref, newLot(item.ref, T + scripted.daysLeft, priceOf(item), 0), scripted.qty);
    });
    const decided: Stamp = { day: 0, minute: 615 + initialLoads.length * 7, user: MANAGER_USER };
    initialLoads.push({
      folio,
      day: 0,
      minute: 480,
      user: s.storekeeper,
      site: s.key,
      file: `inventario-inicial-${s.shortName.toLowerCase().normalize("NFD").replace(/[^a-z]/g, "")}.xlsx`,
      countDay: -2,
      responsible: s.storekeeper,
      method: "Conteo físico conciliado contra saldos de ALPHA",
      inserted: rows,
      updated: 0,
      rejected: 0,
      pieces,
      status: "authorized",
      decided,
    });
    authorize(folio, "initial-load", "approved", decided);
  }

  // ---------- Historia ----------

  /** Elige un artículo de la familia que la sede tenga vigente, según qué tan seguido se usa. */
  const pickItem = (s: SiteKey, family: FamilyKey, day: number): Item | null => {
    const list = assortment[s][family];
    const sum = list.reduce((t, i) => t + i.weight, 0);
    for (let attempt = 0; attempt < 5; attempt++) {
      let x = R() * sum;
      for (const item of list) {
        x -= item.weight;
        if (x <= 0) {
          if (usable(s, item.ref, day) > 0) return item;
          break;
        }
      }
    }
    return null;
  };

  /** Material de un procedimiento: introductor, guías y catéteres; balones y stents si hay intervención. */
  const procedurePicks = (s: SiteKey, day: number): QtyLine[] => {
    const intervention = R() < 0.6;
    const plan: [FamilyKey, number][] = [
      ["INT", 1],
      ["GUI", intervention && R() < 0.65 ? 2 : 1],
      ["CAT", (R() < 0.55 ? 2 : 1) + (intervention ? 1 : 0)],
      ["BAL", intervention ? randInt(1, 2) : 0],
      ["STE", intervention ? randInt(1, 2) : 0],
    ];
    const picks = new Map<string, number>();
    for (const [family, n] of plan)
      for (let i = 0; i < n; i++) {
        const item = pickItem(s, family, day);
        if (item && usable(s, item.ref, day) > (picks.get(item.ref) ?? 0)) picks.set(item.ref, (picks.get(item.ref) ?? 0) + 1);
      }
    return [...picks].map(([ref, qty]) => ({ ref, qty }));
  };

  const procedureFolio = (s: SiteKey) => siteFolio("HD", s, 5);

  /** Lo que le falta a la sede para volver a su existencia objetivo. */
  const deficits = (s: SiteKey, threshold: number, limit: number): QtyLine[] => {
    const rows: (QtyLine & { ratio: number })[] = [];
    for (const family of FAMILIES)
      for (const item of assortment[s][family.key]) {
        const target = par.get(key(s, item.ref))!;
        const missing = target - total(s, item.ref) - inTransit(item.ref, s);
        if (missing >= Math.max(1, Math.ceil(target * threshold))) rows.push({ ref: item.ref, qty: missing, ratio: missing / target });
      }
    return rows
      .sort((x, y) => y.ratio - x.ratio || (x.ref < y.ref ? -1 : 1))
      .slice(0, limit)
      .map(({ ref, qty }) => ({ ref, qty }));
  };

  /** Surte desde CEDIS lo que alcance de cada renglón pedido. */
  const supplyFromCedis = (day: number, minute: number, dest: SiteKey, sources: DocumentRef[], lines: QtyLine[]) => {
    const requested = new Map<string, number>();
    for (const l of lines) requested.set(l.ref, (requested.get(l.ref) ?? 0) + l.qty);
    const picks = [...requested].map(([ref, qty]) => ({ ref, qty: Math.min(qty, usable(CEDIS, ref, day)) })).filter((p) => p.qty > 0);
    return supply(day, minute, dest, sources, requested, picks, SITE_BY_KEY[CEDIS].storekeeper);
  };

  const countSite = (day: number, minute: number, s: SiteKey, scope: Count["scope"], differenceCount: number): Count => {
    const rows: CountLine[] = [];
    const families = scope === "total" ? FAMILIES.map((f) => f.key) : [scope];
    for (const family of families)
      for (const item of assortment[s][family])
        for (const l of lotsOf(s, item.ref)) rows.push({ ref: item.ref, lot: l.lot, expiry: l.expiry, system: l.qty, counted: l.qty, cost: l.cost });
    const found: CountLine[] = [];
    for (let i = 0; i < differenceCount && rows.length; i++) {
      const row = rows[randInt(0, rows.length - 1)];
      if (found.includes(row)) continue;
      row.counted = row.system + (R() < 0.7 ? -1 : 1);
      found.push(row);
    }
    const doc: Count = { folio: siteFolio("CF", s), day, minute, user: SITE_BY_KEY[s].storekeeper, site: s, warehouse: mainWarehouse(s), scope, counted: rows.length, differences: found };
    if (found.length)
      doc.adjustment = requestAdjustment(day, minute + 20, "count", s, doc.folio, found.map((l) => ({ ref: l.ref, lot: l.lot, expiry: l.expiry, cost: l.cost, delta: l.counted - l.system })), "Diferencia de conteo cíclico", doc.user).folio;
    counts.push(doc);
    return doc;
  };

  /** Requerimiento de Durango cuya recepción queda con una diferencia sin aclarar (escenario). */
  let scenarioDifference: string | undefined;
  const countRotation: Partial<Record<SiteKey, number>> = {};

  for (let d = 0; d < T; d++) {
    const wd = weekday(d);

    // 1. Llegan compras a CEDIS: cada renglón entra con lote, caducidad y costo.
    for (const o of purchaseOrders)
      if (o.status === "transit" && o.etaDay === d) {
        const folio = nextFolio("EC");
        const minute = randMinute(9, 12);
        for (const l of o.lines) {
          const lot = newLot(l.ref, d + randInt(300, 1000), l.cost, d);
          lot.entered += l.qty;
          put(CEDIS, l.ref, lot.lot, lot.expiry, l.qty, l.cost);
          onOrder.set(l.ref, (onOrder.get(l.ref) ?? 0) - l.qty);
          push({ day: d, minute, folio, type: "ENT", site: CEDIS, ref: l.ref, lot: lot.lot, expiry: lot.expiry, qty: l.qty, cost: l.cost, user: SITE_BY_KEY[CEDIS].storekeeper, source: o.folio });
        }
        o.status = "received";
        o.receivedDay = d;
        o.receipt = folio;
        purchaseRequisitions.find((r) => r.folio === o.requisition)!.status = "received";
      }

    // 2. Las sedes reciben las transferencias que llegan hoy.
    for (const t of transfers)
      if (t.status === "transit" && t.arrivalDay === d) {
        let received: Map<string, number> | undefined;
        const source = t.supply ? supplyByFolio.get(t.supply)!.sources[0] : undefined;
        const forced = !!scenarioDifference && source?.folio === scenarioDifference;
        // De vez en cuando llega una pieza de menos; solo lejos de la fecha de trabajo, para que alcance a aclararse.
        if (forced || (t.kind === "supply" && d <= T - 5 && R() < 0.05)) {
          const line = t.lines[forced ? 0 : randInt(0, t.lines.length - 1)];
          received = new Map([[key(line.ref, line.lot), line.qty - 1]]);
        }
        receive(d, randMinute(10, 15), t, received, SITE_BY_KEY[t.dest].storekeeper);
      }

    // 3. Se aclaran las diferencias de hace dos días (menos la del escenario).
    for (const x of differences)
      if (x.status === "open" && x.day === d - 2) {
        const t = transferByFolio.get(x.transfer)!;
        if (t.supply && supplyByFolio.get(t.supply)!.sources[0].folio === scenarioDifference) continue;
        resolveDifference(x, R() < 0.7, { day: d, minute: randMinute(11, 16), user: SITE_BY_KEY[CEDIS].storekeeper });
      }

    // 4. Gerencia autoriza lo de ayer: requerimientos y ajustes.
    for (const r of requirements) if (r.status === "registered" && r.day < d) authorizeRequirement(r, { day: d, minute: randMinute(8, 10), user: MANAGER_USER });
    for (const a of adjustments) if (a.status === "pending" && a.day < d) decideAdjustment(a, R() >= 0.08, { day: d, minute: randMinute(9, 12), user: MANAGER_USER });

    // 5. CEDIS surte lo autorizado antes de hoy y repone las remisiones de los días anteriores.
    for (const r of requirements)
      if (r.status === "authorized" && r.authorized!.day < d) {
        const t = supplyFromCedis(d, randMinute(11, 14), r.site, [{ type: "requirement", folio: r.folio }], r.lines);
        if (!t) {
          r.status = "closed";
          r.partial = true;
          r.closedDay = d;
        }
      }
    for (const s of BRANCHES) {
      if (s.flow !== "remission") continue;
      const pending = issues.filter((i) => i.site === s.key && i.status === "pending" && i.day < d);
      if (!pending.length) continue;
      const t = supplyFromCedis(d, randMinute(8, 10), s.key, pending.map((i) => ({ type: "issue" as const, folio: i.folio })), pending.flatMap((i) => i.lines));
      if (!t) for (const i of pending) i.status = "replenished";
    }

    // 6. Procedimientos del día en cada sede. Los tres días previos a la fecha de trabajo quedan libres.
    if (d <= T - 3 && wd !== 0)
      for (const s of BRANCHES) {
        const n = Math.floor(s.procedures * (wd === 6 ? 0.3 : 1) + R());
        for (let i = 0; i < n; i++) {
          const picks = procedurePicks(s.key, d);
          if (picks.length) issue(d, randMinute(8, 19), s.key, s.flow === "remission", procedureFolio(s.key), picks, R() < 0.4 ? s.clerk : s.storekeeper);
        }
      }

    // 7. Requerimiento semanal de las sedes de transferencia, generado en ALPHA.
    if (d >= 3 && d <= T - 6)
      for (const s of BRANCHES) {
        if (s.flow !== "transfer" || wd !== s.requestDay) continue;
        const lines = deficits(s.key, 0.25, 45);
        if (!lines.length) continue;
        const r = register(d, randMinute(9, 13), s.key, erpFolio("RQ"), lines, R() < 0.5 ? s.clerk : s.storekeeper, R() < 0.3 ? "import" : "manual");
        if (s.key === "DUR" && d >= T - 12) scenarioDifference = r.folio;
      }

    // 8. Conteo cíclico mensual, el día siguiente al corte de cada sede.
    if (d >= 7 && d <= T - 4)
      for (const s of SITES) {
        if (monthDay(d - 1) !== s.cutoffDay) continue;
        // El conteo de Pachuca de este mes es el del escenario.
        if (s.key === "PAC" && d > T - 20) continue;
        const big = s.key === CEDIS || s.key === "LEO";
        const turn = countRotation[s.key] ?? 0;
        countRotation[s.key] = turn + 1;
        countSite(d, randMinute(15, 18), s.key, big ? FAMILIES[turn % FAMILIES.length].key : "total", randInt(0, 3));
      }

    // 9. Compras (etapa 2): los lunes CEDIS pide lo que bajó; al día siguiente Compras emite la orden en ALPHA.
    for (const r of purchaseRequisitions)
      if (r.status === "open" && r.day < d) {
        const order: PurchaseOrder = {
          folio: erpFolio("OC"),
          day: d,
          minute: randMinute(10, 13),
          user: PURCHASING_USER,
          supplier: r.supplier,
          requisition: r.folio,
          lines: r.lines.map((l) => ({ ...l, cost: priceOf(ITEM_BY_REF[l.ref]) })),
          status: "transit",
          etaDay: d + randInt(4, 8),
        };
        purchaseOrders.push(order);
        r.status = "ordered";
        r.order = order.folio;
      }
    if (wd === 1)
      for (const supplier of SUPPLIERS) {
        const lines: QtyLine[] = [];
        for (const item of active) {
          if (item.supplier !== supplier.key) continue;
          const target = par.get(key(CEDIS, item.ref))!;
          const have = total(CEDIS, item.ref) + (onOrder.get(item.ref) ?? 0);
          if (have < target * 0.75) lines.push({ ref: item.ref, qty: target - have });
        }
        if (!lines.length) continue;
        for (const l of lines) onOrder.set(l.ref, (onOrder.get(l.ref) ?? 0) + l.qty);
        purchaseRequisitions.push({ folio: nextFolio("RC", 4), day: d, minute: randMinute(9, 11), user: SITE_BY_KEY[CEDIS].storekeeper, supplier: supplier.key, lines, status: "open" });
      }

    // 10. Tres traspasos directos entre sedes a lo largo de la historia.
    const direct = ([[T - 61, "LEO", "PAC"], [T - 38, "LEO", "TLA"], [T - 17, "PAC", "DUR"]] as [number, SiteKey, SiteKey][]).find(([day]) => day === d);
    if (direct) {
      const [, origin, dest] = direct;
      const picks = FAMILIES.flatMap((f) => assortment[dest][f.key].filter((i) => total(origin, i.ref) >= 6).slice(0, 1)).map((i) => ({ ref: i.ref, qty: 2 }));
      directTransfer(d, randMinute(12, 15), origin, dest, picks, SITE_BY_KEY[origin].storekeeper);
    }
  }

  // ---------- Escenario de la fecha de trabajo ----------

  const requestOf = (s: SiteKey, limit: number): QtyLine[] => {
    const lines = deficits(s, 0, limit);
    // Si la sede está completa, pide de lo que más usa.
    return lines.length >= 3 ? lines : FAMILIES.map((f) => ({ ref: assortment[s][f.key][0].ref, qty: 2 }));
  };

  // León: requerimiento ya surtido, en tránsito (lo recibirá en el recorrido).
  const leon = register(T - 4, 620, "LEO", erpFolio("RQ"), requestOf("LEO", 14), SITE_BY_KEY.LEO.clerk, "manual");
  authorizeRequirement(leon, { day: T - 3, minute: 545, user: MANAGER_USER });
  supplyFromCedis(T - 2, 800, "LEO", [{ type: "requirement", folio: leon.folio }], leon.lines);

  // Conteo cíclico de Pachuca con ajustes por autorizar.
  const pachucaCount = countSite(T - 2, 990, "PAC", "total", 3);
  if (!pachucaCount.differences.length) throw new Error("El conteo del escenario no generó diferencias");

  // Pachuca: registrado el sábado y autorizado hoy, por surtir. Tlaxcala y Durango: por autorizar.
  const pachuca = register(T - 2, 690, "PAC", erpFolio("RQ"), requestOf("PAC", 10), SITE_BY_KEY.PAC.storekeeper, "manual");
  register(T - 2, 730, "TLA", erpFolio("RQ"), requestOf("TLA", 9), SITE_BY_KEY.TLA.clerk, "import");
  authorizeRequirement(pachuca, { day: T, minute: 465, user: MANAGER_USER });
  register(T, 485, "DUR", erpFolio("RQ"), requestOf("DUR", 8), SITE_BY_KEY.DUR.storekeeper, "manual");

  // Marina: remisión de ayer, con la reposición ya en tránsito. Satélite: remisión de hoy, pendiente de reposición.
  const marina = issue(T - 1, 1090, "MAR", true, procedureFolio("MAR"), procedurePicks("MAR", T - 1), SITE_BY_KEY.MAR.storekeeper);
  if (marina) supplyFromCedis(T, 455, "MAR", [{ type: "issue", folio: marina.folio }], marina.lines);
  issue(T, 470, "SAT", true, procedureFolio("SAT"), procedurePicks("SAT", T), SITE_BY_KEY.SAT.clerk);

  // Compras (etapa 2): CEDIS pidió hoy lo que tiene más bajo de su proveedor principal; Compras todavía no emite la orden.
  {
    const supplier = SUPPLIERS[0].key;
    const lines = active
      .filter((item) => item.supplier === supplier && !(onOrder.get(item.ref) ?? 0))
      .map((item) => ({ ref: item.ref, have: total(CEDIS, item.ref), target: par.get(key(CEDIS, item.ref))! }))
      .sort((a, b) => a.have / a.target - b.have / b.target || (a.ref < b.ref ? -1 : 1))
      .slice(0, 4)
      .map((l) => ({ ref: l.ref, qty: Math.max(2, l.target - l.have) }));
    purchaseRequisitions.push({ folio: nextFolio("RC", 4), day: T, minute: 500, user: SITE_BY_KEY[CEDIS].storekeeper, supplier, lines, status: "open" });
  }

  const simulatedCount = movements.length;

  // ---------- Capturas de la demo, en el orden en que se hicieron ----------

  for (const op of ops) {
    try {
      const minute = op.minute ?? 720;
      const captured = true;
      switch (op.kind) {
        case "REQ": {
          const lines = op.lines.filter((l) => l.qty > 0 && ITEM_BY_REF[l.ref]);
          if (!op.folio.trim() || !lines.length || requirementByFolio.has(op.folio.trim())) throw new OperationRejected();
          register(T, minute, op.site, op.folio.trim(), lines, op.user, op.origin ?? "manual", captured);
          break;
        }
        case "AUT": {
          const r = requirementByFolio.get(op.requirement);
          if (!r || r.status !== "registered") throw new OperationRejected();
          authorizeRequirement(r, { day: T, minute, user: op.user });
          break;
        }
        case "SURT": {
          const picks = op.lines.filter((l) => l.qty > 0);
          if (!picks.length) throw new OperationRejected();
          const needed = new Map<string, number>();
          for (const l of picks) {
            const k = key(l.ref, l.lot ?? "");
            needed.set(k, (needed.get(k) ?? 0) + l.qty);
            if (needed.get(k)! > available(CEDIS, l, T)) throw new OperationRejected();
          }
          const requested = new Map<string, number>();
          let dest: SiteKey;
          if (op.source.type === "requirement") {
            const r = requirementByFolio.get(op.source.folio);
            if (!r || r.status !== "authorized") throw new OperationRejected();
            dest = r.site;
            for (const l of r.lines) requested.set(l.ref, (requested.get(l.ref) ?? 0) + l.qty);
          } else {
            const i = issueByFolio.get(op.source.folio);
            if (!i || i.status !== "pending") throw new OperationRejected();
            dest = i.site;
            for (const l of i.lines) requested.set(l.ref, (requested.get(l.ref) ?? 0) + l.qty);
          }
          if (!supply(T, minute, dest, [op.source], requested, picks, op.user, op.reason, captured)) throw new OperationRejected();
          break;
        }
        case "RCP": {
          const t = transferByFolio.get(op.transfer);
          if (!t || t.status !== "transit") throw new OperationRejected();
          receive(T, minute, t, new Map(op.lines.map((l) => [key(l.ref, l.lot), l.qty])), op.user, captured);
          break;
        }
        case "CON": {
          const picks = op.lines.filter((l) => l.qty > 0);
          if (!picks.length || !op.procedure.trim()) throw new OperationRejected();
          const needed = new Map<string, number>();
          for (const l of picks) {
            const k = key(l.ref, l.lot ?? "");
            needed.set(k, (needed.get(k) ?? 0) + l.qty);
            if (needed.get(k)! > available(op.site, l, T)) throw new OperationRejected();
          }
          issue(T, minute, op.site, op.remission, op.procedure.trim(), picks, op.user, captured);
          break;
        }
        case "TRA": {
          const picks = op.lines.filter((l) => l.qty > 0);
          if (!picks.length || op.origin === op.dest) throw new OperationRejected();
          const needed = new Map<string, number>();
          for (const l of picks) {
            const k = key(l.ref, l.lot ?? "");
            needed.set(k, (needed.get(k) ?? 0) + l.qty);
            if (needed.get(k)! > available(op.origin, l, T)) throw new OperationRejected();
          }
          if (!directTransfer(T, minute, op.origin, op.dest, picks, op.user, captured)) throw new OperationRejected();
          break;
        }
        case "CNT": {
          const found: CountLine[] = [];
          for (const l of op.lines) {
            const item = ITEM_BY_REF[l.ref];
            const lot = l.lot.trim().toUpperCase();
            if (!item || !lot || l.counted < 0) continue;
            const x = lotsOf(op.site, l.ref).find((s) => s.lot === lot);
            const known = lots.get(key(l.ref, lot));
            const expiry = x?.expiry ?? known?.expiry ?? l.expiry;
            if (expiry === undefined || l.counted === (x?.qty ?? 0) || found.some((f) => f.ref === l.ref && f.lot === lot)) continue;
            found.push({ ref: l.ref, lot, expiry, system: x?.qty ?? 0, counted: l.counted, cost: x?.cost ?? known?.cost ?? item.cost });
          }
          if (found.length && !op.reason.trim()) throw new OperationRejected();
          const doc: Count = { folio: siteFolio("CF", op.site), day: T, minute, user: op.user, site: op.site, warehouse: mainWarehouse(op.site), scope: op.scope, counted: op.counted, differences: found, captured };
          if (found.length) {
            const a = requestAdjustment(T, minute, "count", op.site, doc.folio, found.map((l) => ({ ref: l.ref, lot: l.lot, expiry: l.expiry, cost: l.cost, delta: l.counted - l.system })), op.reason.trim(), op.user);
            a.captured = true;
            if (op.evidence) a.evidence = op.evidence;
            doc.adjustment = a.folio;
          }
          counts.push(doc);
          break;
        }
        case "BAJ": {
          const x = lotsOf(op.site, op.ref).find((s) => s.lot === op.lot);
          // Solo se da de baja un lote vencido, completo, y una sola solicitud a la vez.
          if (!x || x.expiry >= T || !op.reason.trim()) throw new OperationRejected();
          if (adjustments.some((a) => a.status === "pending" && a.kind === "writeoff" && a.site === op.site && a.lines.some((l) => l.ref === op.ref && l.lot === op.lot))) throw new OperationRejected();
          const a = requestAdjustment(T, minute, "writeoff", op.site, op.lot, [{ ref: op.ref, lot: x.lot, expiry: x.expiry, cost: x.cost, delta: -x.qty }], op.reason.trim(), op.user);
          a.captured = true;
          if (op.evidence) a.evidence = op.evidence;
          break;
        }
        case "ADJ": {
          const a = adjustments.find((x) => x.folio === op.adjustment);
          if (!a || a.status !== "pending") throw new OperationRejected();
          decideAdjustment(a, op.approved, { day: T, minute, user: op.user });
          break;
        }
        case "CIN": {
          if (initialLoads.some((l) => l.folio === op.load)) throw new OperationRejected();
          // El motor solo lleva existencia del catálogo simulado; lo demás se cuenta como no aplicado.
          const valid = op.lots.filter((l) => ITEM_BY_REF[l.ref] && l.lot.trim() && l.qty > 0);
          const decided: Stamp = { day: T, minute, user: op.user };
          let inserted = 0;
          let updated = 0;
          let pieces = 0;
          if (op.approved)
            for (const l of valid) {
              const lot = l.lot.trim().toUpperCase();
              const known = lots.get(key(l.ref, lot));
              const entry = known ?? { ref: l.ref, lot, expiry: l.expiry, cost: l.cost ?? ITEM_BY_REF[l.ref].cost, entryDay: T, entered: 0 };
              if (!known) lots.set(key(l.ref, lot), entry);
              if (lotsOf(op.site, l.ref).some((s) => s.lot === lot)) updated++;
              else inserted++;
              entry.entered += l.qty;
              pieces += l.qty;
              put(op.site, l.ref, lot, entry.expiry, l.qty, entry.cost);
              push({ day: T, minute, folio: op.load, type: "INI", site: op.site, ref: l.ref, lot, expiry: entry.expiry, qty: l.qty, cost: entry.cost, user: op.requestedBy });
            }
          else pieces = valid.reduce((t, l) => t + l.qty, 0);
          initialLoads.push({
            folio: op.load,
            day: op.requestedDay,
            minute: op.requestedMinute,
            user: op.requestedBy,
            site: op.site,
            file: op.file,
            countDay: op.countDay,
            responsible: op.responsible,
            method: op.method,
            inserted: op.approved ? inserted : valid.length,
            updated,
            rejected: op.rejected + (op.lots.length - valid.length),
            pieces,
            status: op.approved ? "authorized" : "rejected",
            decided,
            captured,
          });
          authorize(op.load, "initial-load", op.approved ? "approved" : "rejected", decided);
          break;
        }
        case "RQC": {
          const lines = op.lines.filter((l) => l.qty > 0 && ITEM_BY_REF[l.ref]);
          if (!lines.length || !SUPPLIERS.some((s) => s.key === op.supplier)) throw new OperationRejected();
          purchaseRequisitions.push({ folio: nextFolio("RC", 4), day: T, minute, user: op.user, supplier: op.supplier, lines, status: "open", captured });
          break;
        }
        case "OCO": {
          const r = purchaseRequisitions.find((x) => x.folio === op.requisition);
          const folio = op.folio.trim().toUpperCase();
          // La orden solo relaciona lo que pidió la requisición; el costo es el que negoció Compras.
          const lines = op.lines.filter((l) => l.qty > 0 && l.cost > 0 && r?.lines.some((x) => x.ref === l.ref));
          if (!r || r.status !== "open" || !folio || !lines.length || op.etaDay < T || purchaseOrders.some((o) => o.folio === folio)) throw new OperationRejected();
          purchaseOrders.push({ folio, day: T, minute, user: op.user, supplier: r.supplier, requisition: r.folio, lines, status: "transit", etaDay: op.etaDay, captured });
          r.status = "ordered";
          r.order = folio;
          break;
        }
        case "ENC": {
          const o = purchaseOrders.find((x) => x.folio === op.order);
          const lines = op.lines.filter((l) => l.qty > 0 && l.cost > 0 && l.lot.trim() && o?.lines.some((x) => x.ref === l.ref));
          if (!o || o.status !== "transit" || !lines.length) throw new OperationRejected();
          const folio = nextFolio("EC");
          for (const l of lines) {
            const lot = l.lot.trim().toUpperCase();
            const known = lots.get(key(l.ref, lot));
            const entry = known ?? { ref: l.ref, lot, expiry: l.expiry, cost: l.cost, entryDay: T, entered: 0 };
            if (!known) lots.set(key(l.ref, lot), entry);
            entry.entered += l.qty;
            put(CEDIS, l.ref, lot, entry.expiry, l.qty, l.cost);
            push({ day: T, minute, folio, type: "ENT", site: CEDIS, ref: l.ref, lot, expiry: entry.expiry, qty: l.qty, cost: l.cost, user: op.user, source: o.folio, captured });
          }
          o.status = "received";
          o.receivedDay = T;
          o.receipt = folio;
          const r = purchaseRequisitions.find((x) => x.folio === o.requisition);
          if (r) r.status = "received";
          break;
        }
        case "DIF": {
          const d = differences.find((x) => x.folio === op.difference);
          if (!d || d.status !== "open") throw new OperationRejected();
          resolveDifference(d, op.found, { day: T, minute, user: op.user }, false);
          break;
        }
      }
    } catch (error) {
      if (!(error instanceof OperationRejected)) throw error;
      rejected.push(op);
    }
  }

  return {
    movements,
    lots,
    stock,
    requirements,
    supplies,
    transfers,
    receptions,
    differences,
    issues,
    counts,
    adjustments,
    initialLoads,
    authorizations,
    purchaseRequisitions,
    purchaseOrders,
    rejected,
    simulatedCount,
    total,
    usable,
    lotsOf,
    inTransit,
  };
}
