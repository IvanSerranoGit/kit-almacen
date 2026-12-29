// Recorrido de presentación a DIART: 11 pasos, cada uno en el espacio y la pantalla donde se hace.
// Sigue el orden de docs/05-indicaciones-diart.md.

import type { RoleKey } from "@/lib/navigation";

export interface TourStep {
  title: string;
  /** Espacio (perfil y sede) desde el que se hace. */
  role: RoleKey;
  screen: string;
  /** Qué hacer al llegar. */
  action: string;
  /** Qué se demuestra. */
  shows: string;
}

export const TOUR: TourStep[] = [
  { title: "La red de un vistazo", role: "gerencia", screen: "inicio", action: "Revisa lo pendiente de las 8 sedes: requerimientos por autorizar, ajustes, tránsito y caducidades.", shows: "Cuánto hay y dónde, en piezas." },
  { title: "Importar el inventario corto de CEDIS", role: "cedis", screen: "importar", action: "Usa el inventario corto de ejemplo: viene desordenado a propósito. Sigue los 5 pasos y confirma la carga.", shows: "La importación limpia encabezados fuera de lugar, fechas como texto y duplicados." },
  { title: "Registrar un requerimiento ERP", role: "almacen-leon", screen: "requerimientos", action: "Registra un requerimiento con el archivo de ejemplo de ALPHA.", shows: "El requerimiento nace en ALPHA; la app lo registra con su folio." },
  { title: "Autorizarlo", role: "gerencia", screen: "requerimientos", action: "Abre el requerimiento de León y autorízalo.", shows: "Nada se surte sin autorización." },
  { title: "Surtir y enviar", role: "cedis", screen: "surtir", action: "Surte el requerimiento: la app sugiere el lote que caduca primero. Envía la transferencia.", shows: "Surtido por lote, con parcial y motivo." },
  { title: "Recibir en celular, con una diferencia", role: "almacen-leon", screen: "recibir", action: "Recibe la transferencia y quita una pieza de un lote antes de confirmar.", shows: "Lo que no llegó queda como diferencia por aclarar con CEDIS." },
  { title: "Remisión por procedimiento", role: "almacen-marina", screen: "salidas", action: "Registra la remisión de un procedimiento, con su folio y sin datos de pacientes.", shows: "Descuenta la existencia de la sede y pide la reposición a CEDIS." },
  { title: "Rastrear un lote de stent", role: "gerencia", screen: "rastreo", action: "Busca un stent (por ejemplo, SLF) y abre uno de sus lotes.", shows: "Dónde está cada pieza hoy y toda su historia, para un retiro de producto." },
  { title: "Caducidades y baja de un vencido", role: "almacen-leon", screen: "caducidades", action: "Revisa las alertas y pide la baja del lote vencido, con su motivo.", shows: "La primera alerta de DIART; la baja no se aplica sola." },
  { title: "Autorizar un ajuste de conteo", role: "gerencia", screen: "autorizar", action: "Abre el ajuste del conteo de Pachuca y apruébalo.", shows: "La existencia cambia hasta que el rol autorizador aprueba." },
  { title: "Reportes y Excel", role: "gerencia", screen: "reportes", action: "Abre un reporte, filtra y expórtalo a Excel.", shows: "Los seis reportes de la etapa 1." },
];
