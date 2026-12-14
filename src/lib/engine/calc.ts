// Cálculos al día de trabajo. Portado de `calc(S)` en `referencia/engine.js`.

import {
  ITEMS,
  SAFETY_DAYS,
  SUPPLIER_BY_KEY,
  TODAY,
  WAREHOUSES,
} from "./data";
import type {
  BuildOptions,
  Calc,
  NetworkRow,
  SimState,
  StockRow,
  StockStatus,
} from "./types";

export const stockKey = (warehouse: string, sku: string): string => warehouse + "|" + sku;

export function calc(S: SimState, options: BuildOptions = {}): Calc {
  const safetyDays = options.safetyDays ?? SAFETY_DAYS;
  const d = TODAY + 1;
  const network: Calc["network"] = {};
  const stock: Calc["stock"] = {};
  const purchaseSuggestions: Calc["purchaseSuggestions"] = [];
  const upcomingPurchases: Calc["upcomingPurchases"] = [];
  const lots: Calc["lots"] = [];
  const requestSuggestions: Calc["requestSuggestions"] = {};

  for (const item of ITEMS) {
    const dailyUse = S.networkDailyUse(item.sku, d);
    const position = WAREHOUSES.reduce((t, a) => t + S.usable(a.key, item.sku, TODAY), 0) + S.inTransit(item.sku);
    const onOrder = S.onOrder(item.sku);
    const leadTime = SUPPLIER_BY_KEY[item.supplier].leadTime;
    const reorderPoint = Math.ceil(dailyUse * (leadTime + safetyDays));
    const max = reorderPoint + Math.ceil(dailyUse * 21);
    const p = position + onOrder;
    const row: NetworkRow = { sku: item.sku, dailyUse, position, onOrder, reorderPoint, max, leadTime, supplier: item.supplier };
    if (dailyUse > 0 && p <= reorderPoint) {
      const suggestedQty = Math.ceil((max - p) / item.pack) * item.pack;
      const suggestion = Object.assign(row, { suggestedQty, amount: suggestedQty * item.cost, coverDays: position / dailyUse });
      purchaseSuggestions.push(suggestion);
    } else if (dailyUse > 0) {
      const daysToReorder = Math.floor((p - reorderPoint) / dailyUse);
      if (daysToReorder <= 14) upcomingPurchases.push(Object.assign(row, { daysToReorder }));
    }
    network[item.sku] = row;
  }

  const toBuy = new Set(purchaseSuggestions.map((r) => r.sku));
  for (const a of WAREHOUSES)
    for (const item of ITEMS) {
      const k = a.key;
      const total = S.total(k, item.sku);
      const usable = S.usable(k, item.sku, TODAY);
      const value = S.lotsOf(k, item.sku).reduce((t, l) => t + l.qty * l.cost, 0);
      let row: StockRow;
      if (a.kind === "central") {
        const net = network[item.sku];
        const dailyUse = net.dailyUse;
        const coverDays = dailyUse > 0 ? usable / dailyUse : Infinity;
        const status: StockStatus = usable <= 0 ? "ago" : toBuy.has(item.sku) ? "com" : coverDays > 60 ? "exc" : "ok";
        row = { warehouse: k, sku: item.sku, total, usable, dailyUse, coverDays, reorderPoint: net.reorderPoint, max: net.max, pending: net.onOrder, value, status };
      } else {
        const dailyUse = S.dailyUse(k, item.sku, d);
        const pending = S.inTransit(item.sku, k) + S.requested(item.sku, k);
        const reorderPoint = Math.ceil(dailyUse * 4);
        const max = Math.ceil(dailyUse * 12);
        const coverDays = dailyUse > 0 ? usable / dailyUse : Infinity;
        const status: StockStatus =
          dailyUse <= 0 && total <= 0
            ? "na"
            : usable <= 0
              ? "ago"
              : usable <= reorderPoint
                ? usable + pending > reorderPoint
                  ? "cam"
                  : "ped"
                : dailyUse > 0 && coverDays > 30
                  ? "exc"
                  : "ok";
        row = { warehouse: k, sku: item.sku, total, usable, dailyUse, coverDays, reorderPoint, max, pending, value, status };
        if (dailyUse > 0 && usable + pending <= reorderPoint && max - usable - pending >= 1) {
          let list = requestSuggestions[k];
          if (!list) {
            list = [];
            requestSuggestions[k] = list;
          }
          list.push({ sku: item.sku, usable, pending, dailyUse, reorderPoint, max, qty: max - usable - pending });
        }
      }
      stock[stockKey(k, item.sku)] = row;
      for (const l of S.lotsOf(k, item.sku))
        if (l.qty > 0)
          lots.push({ warehouse: k, sku: item.sku, lot: l.lot, expiry: l.expiry, daysLeft: l.expiry - TODAY, qty: l.qty, value: l.qty * l.cost });
    }

  purchaseSuggestions.sort((a, b) => a.coverDays - b.coverDays);
  upcomingPurchases.sort((a, b) => a.daysToReorder - b.daysToReorder);
  lots.sort((a, b) => a.expiry - b.expiry);

  const deliveries = S.movements.filter((m) => m.type === "SAL");
  const deliveredValue: Calc["deliveredValue"] = (fromDay, toDay, filter) =>
    deliveries.reduce((t, m) => t + (m.day >= fromDay && m.day <= toDay && (!filter || filter(m)) ? m.qty * m.cost : 0), 0);

  const inventoryValue = [...S.lots.values()].reduce((t, list) => t + list.reduce((u, l) => u + l.qty * l.cost, 0), 0);
  const suggestedAmount = purchaseSuggestions.reduce((t, r) => t + r.amount, 0);
  const recent = S.requisitions.filter((r) => r.day >= TODAY - 29 && r.status !== "P");
  let requestedQty = 0;
  let suppliedQty = 0;
  for (const r of recent)
    for (const l of r.lines) {
      requestedQty += l.qty;
      suppliedQty += Math.min(l.supplied, l.qty);
    }
  const serviceLevel = requestedQty ? suppliedQty / requestedQty : 1;

  return {
    network,
    stock,
    purchaseSuggestions,
    upcomingPurchases,
    lots,
    requestSuggestions,
    kpi: { inventoryValue, suggestedAmount, serviceLevel },
    deliveredValue,
  };
}
