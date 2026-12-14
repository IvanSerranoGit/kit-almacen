// Recorrido de presentación de 8 pasos (docs/01-producto.md §8). Cada paso abre su pantalla.

import { screenHref, type RoleKey } from "@/lib/navigation";

export interface TourStep {
  role: RoleKey;
  slug: string;
  /** Dónde ocurre: "Unidad Oriente › Pedir al central". */
  place: string;
  /** Qué mostrar en ese paso. */
  text: string;
}

export const TOUR: TourStep[] = [
  { role: "direccion", slug: "inicio", place: "Dirección › Inicio", text: "Presenta la red: qué falta, cómo va el flujo de abasto y cuánto vale el inventario." },
  { role: "oriente", slug: "pedir", place: "Unidad Oriente › Pedir al central", text: "Envía la requisición: ya trae los 9 insumos sugeridos." },
  { role: "central", slug: "surtir", place: "Almacén Central › Surtir requisiciones", text: "Surte lo de Oriente y lo de Poniente; quedan como envíos en tránsito." },
  { role: "norte", slug: "recibir", place: "Unidad Norte › Recibir envíos", text: "Baja una cantidad para mostrar una diferencia y confirma la recepción." },
  { role: "norte", slug: "entregar", place: "Unidad Norte › Entregar a áreas", text: "Registra un vale de entrega a Quirófano o Urgencias." },
  { role: "poniente", slug: "conteo", place: "Unidad Poniente › Conteo y bajas", text: "Da de baja el lote vencido y aplica un conteo físico." },
  { role: "central", slug: "compras", place: "Almacén Central › Compras", text: "Genera las órdenes de compra y recibe la que llega hoy." },
  { role: "direccion", slug: "exportar", place: "Dirección › Exportar a ALPHA", text: "Descarga el Excel de 14 hojas. Al terminar, restablece la demo desde el selector de espacio." },
];

export const tourHref = (step: TourStep): string => screenHref(step.role, step.slug);
