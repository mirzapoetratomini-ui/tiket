import { RowDataPacket } from 'mysql2/promise';
import { isMysqlConfigured } from '../../config/env.ts';
import {
  RouteScheduleRecord,
  SqlParam,
  TicketClass,
  mysqlExecute,
  mysqlQuery,
  readLocalStore,
  resolveRouteTariffs,
  writeLocalStore,
} from '../../config/database.ts';
import {
  PASSENGER_CLASSES,
  PassengerTariffMap,
  VehicleTariffItem,
} from '../../config/tariffs.ts';

function hydrateMysqlRoute(row: RowDataPacket): RouteScheduleRecord {
  const base = row as unknown as RouteScheduleRecord & {
    passenger_tariffs_json?: string | null;
    vehicle_tariffs_json?: string | null;
  };
  let passengerTariffs: PassengerTariffMap | null = null;
  let vehicleTariffs: VehicleTariffItem[] | null = null;

  if (base.passenger_tariffs_json) {
    try {
      passengerTariffs = JSON.parse(base.passenger_tariffs_json) as PassengerTariffMap;
    } catch {
      passengerTariffs = null;
    }
  }
  if (base.vehicle_tariffs_json) {
    try {
      vehicleTariffs = JSON.parse(base.vehicle_tariffs_json) as VehicleTariffItem[];
    } catch {
      vehicleTariffs = null;
    }
  }

  const fallback = resolveRouteTariffs(base);
  return {
    ...base,
    passenger_tariffs: passengerTariffs || fallback.passenger_tariffs,
    vehicle_tariffs: vehicleTariffs || fallback.vehicle_tariffs,
  };
}

export async function listActiveSchedules(filters?: {
  origin?: string;
  destination?: string;
  includeInactive?: boolean;
}): Promise<RouteScheduleRecord[]> {
  if (isMysqlConfigured()) {
    const clauses: string[] = [];
    const params: SqlParam[] = [];

    if (!filters?.includeInactive) {
      clauses.push('is_active = 1');
    }
    if (filters?.origin) {
      clauses.push('origin_port = ?');
      params.push(filters.origin);
    }
    if (filters?.destination) {
      clauses.push('destination_port = ?');
      params.push(filters.destination);
    }

    const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const rows = await mysqlQuery<RowDataPacket[]>(
      `SELECT * FROM routes_schedules ${where} ORDER BY departure_date ASC, departure_time ASC`,
      params
    );
    return rows.map(hydrateMysqlRoute);
  }

  const store = readLocalStore();
  return store.routes_schedules
    .filter((item) => {
      if (!filters?.includeInactive && item.is_active !== 1) return false;
      if (filters?.origin && item.origin_port !== filters.origin) return false;
      if (filters?.destination && item.destination_port !== filters.destination) return false;
      return true;
    })
    .sort((a, b) =>
      `${a.departure_date} ${a.departure_time}`.localeCompare(
        `${b.departure_date} ${b.departure_time}`
      )
    );
}

export async function getScheduleById(id: number): Promise<RouteScheduleRecord | null> {
  if (isMysqlConfigured()) {
    const rows = await mysqlQuery<RowDataPacket[]>(
      'SELECT * FROM routes_schedules WHERE id = ? LIMIT 1',
      [id]
    );
    return rows.length > 0 ? hydrateMysqlRoute(rows[0]) : null;
  }

  const store = readLocalStore();
  return store.routes_schedules.find((r) => r.id === id) || null;
}

export interface QuoteRequestParams {
  ticketClass: TicketClass;
  dewasaCount: number;
  anakCount: number;
  bayiCount: number;
  includeVehicle?: boolean;
  vehicleGolongan?: string | null;
  vehicleLoadType?: 'Kosong' | 'Isi' | null;
}

export function calculateScheduleQuote(
  route: RouteScheduleRecord,
  params: QuoteRequestParams
) {
  const safeClass: TicketClass = PASSENGER_CLASSES.includes(params.ticketClass)
    ? params.ticketClass
    : 'Ekonomi';

  const dewasaCount = Math.max(0, Math.min(20, Math.floor(params.dewasaCount || 0)));
  const anakCount = Math.max(0, Math.min(20, Math.floor(params.anakCount || 0)));
  const bayiCount = Math.max(0, Math.min(20, Math.floor(params.bayiCount || 0)));
  const totalPassengers = dewasaCount + anakCount + bayiCount;

  const tariffs = route.passenger_tariffs || resolveRouteTariffs(route).passenger_tariffs;
  const classPrices = tariffs[safeClass] || tariffs.Ekonomi;

  const dewasaUnitPrice = classPrices.dewasa;
  const anakUnitPrice = classPrices.anak;
  const bayiUnitPrice = classPrices.bayi;

  const passengerSubtotal =
    dewasaCount * dewasaUnitPrice + anakCount * anakUnitPrice + bayiCount * bayiUnitPrice;

  const discountPerPax = Math.min(
    dewasaUnitPrice,
    Math.max(0, route.route_discount_amount || 0)
  );
  // Diskon rute berlaku per penumpang Dewasa & Anak
  const discountedPax = dewasaCount + anakCount;
  const totalDiscount = discountPerPax * discountedPax;

  let vehicleGolongan: string | null = null;
  let vehicleLabel: string | null = null;
  let vehicleLoadType: 'Kosong' | 'Isi' | null = null;
  let vehiclePrice = 0;
  let vehicleIsNego = false;

  if (params.includeVehicle && params.vehicleGolongan) {
    const vList = route.vehicle_tariffs || resolveRouteTariffs(route).vehicle_tariffs;
    const matched = vList.find((v) => v.golongan === params.vehicleGolongan);
    if (matched) {
      vehicleGolongan = matched.golongan;
      vehicleLabel = matched.label;
      if (matched.is_nego || (matched.price_kosong === null && matched.price_isi === null)) {
        vehicleIsNego = true;
        vehicleLoadType = params.vehicleLoadType === 'Isi' ? 'Isi' : 'Kosong';
        vehiclePrice = 0;
      } else if (params.vehicleLoadType === 'Isi' && matched.price_isi !== null) {
        vehicleLoadType = 'Isi';
        vehiclePrice = matched.price_isi;
      } else {
        vehicleLoadType = 'Kosong';
        vehiclePrice = matched.price_kosong ?? 0;
      }
    }
  }

  const subtotalAmount = passengerSubtotal + vehiclePrice;
  const totalAmount = Math.max(0, subtotalAmount - totalDiscount);

  return {
    routeId: route.id,
    originPort: route.origin_port,
    destinationPort: route.destination_port,
    shipName: route.ship_name,
    operatorName: route.operator_name,
    departureDate: route.departure_date,
    departureTime: route.departure_time,
    arrivalEstimate: route.arrival_estimate,
    ticketClass: safeClass,
    dewasaCount,
    anakCount,
    bayiCount,
    passengerCount: totalPassengers,
    dewasaUnitPrice,
    anakUnitPrice,
    bayiUnitPrice,
    unitPrice: dewasaUnitPrice,
    discountPerPax,
    discountLabel: route.route_discount_label,
    vehicleGolongan,
    vehicleLabel,
    vehicleLoadType,
    vehiclePrice,
    vehicleIsNego,
    subtotalAmount,
    totalDiscount,
    totalAmount,
  };
}

export type CreateScheduleInput = Omit<
  RouteScheduleRecord,
  'id' | 'created_at' | 'updated_at' | 'passenger_tariffs' | 'vehicle_tariffs'
> & {
  passenger_tariffs?: PassengerTariffMap;
  vehicle_tariffs?: VehicleTariffItem[];
};

export async function createOrUpdateSchedule(
  input: CreateScheduleInput & { id?: number }
): Promise<RouteScheduleRecord> {
  const now = new Date().toISOString();
  const resolved = resolveRouteTariffs(input);
  const passengerTariffs = input.passenger_tariffs || resolved.passenger_tariffs;
  const vehicleTariffs = input.vehicle_tariffs || resolved.vehicle_tariffs;

  if (isMysqlConfigured()) {
    const pJson = JSON.stringify(passengerTariffs);
    const vJson = JSON.stringify(vehicleTariffs);

    if (input.id) {
      await mysqlExecute(
        `UPDATE routes_schedules SET
          origin_port = ?, destination_port = ?, ship_name = ?, operator_name = ?,
          departure_date = ?, departure_time = ?, arrival_estimate = ?,
          price_ekonomi = ?, price_bisnis = ?, price_vip = ?,
          passenger_tariffs_json = ?, vehicle_tariffs_json = ?,
          route_discount_amount = ?, route_discount_label = ?, seats_available = ?,
          source_provider = ?, is_active = ?
        WHERE id = ?`,
        [
          input.origin_port,
          input.destination_port,
          input.ship_name,
          input.operator_name,
          input.departure_date,
          input.departure_time,
          input.arrival_estimate,
          input.price_ekonomi,
          input.price_bisnis,
          input.price_vip,
          pJson,
          vJson,
          input.route_discount_amount,
          input.route_discount_label,
          input.seats_available,
          input.source_provider,
          input.is_active,
          input.id,
        ]
      );
      const updated = await getScheduleById(input.id);
      if (!updated) throw new Error('Jadwal gagal diperbarui.');
      return updated;
    }

    const result = await mysqlExecute(
      `INSERT INTO routes_schedules (
        origin_port, destination_port, ship_name, operator_name, departure_date,
        departure_time, arrival_estimate, price_ekonomi, price_bisnis, price_vip,
        passenger_tariffs_json, vehicle_tariffs_json,
        route_discount_amount, route_discount_label, seats_available, source_provider, is_active
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        input.origin_port,
        input.destination_port,
        input.ship_name,
        input.operator_name,
        input.departure_date,
        input.departure_time,
        input.arrival_estimate,
        input.price_ekonomi,
        input.price_bisnis,
        input.price_vip,
        pJson,
        vJson,
        input.route_discount_amount,
        input.route_discount_label,
        input.seats_available,
        input.source_provider,
        input.is_active,
      ]
    );
    const created = await getScheduleById(result.insertId);
    if (!created) throw new Error('Jadwal gagal disimpan.');
    return created;
  }

  const store = readLocalStore();
  if (input.id) {
    const idx = store.routes_schedules.findIndex((r) => r.id === input.id);
    if (idx === -1) throw new Error('Jadwal tidak ditemukan.');
    const updated: RouteScheduleRecord = {
      ...store.routes_schedules[idx],
      ...input,
      passenger_tariffs: passengerTariffs,
      vehicle_tariffs: vehicleTariffs,
      id: input.id,
      updated_at: now,
    };
    store.routes_schedules[idx] = updated;
    writeLocalStore(store);
    return updated;
  }

  const nextId = ++store.counters.routes;
  const created: RouteScheduleRecord = {
    ...input,
    passenger_tariffs: passengerTariffs,
    vehicle_tariffs: vehicleTariffs,
    id: nextId,
    created_at: now,
    updated_at: now,
  };
  store.routes_schedules.push(created);
  writeLocalStore(store);
  return created;
}

export async function deleteSchedule(id: number): Promise<void> {
  if (isMysqlConfigured()) {
    await mysqlExecute('UPDATE routes_schedules SET is_active = 0 WHERE id = ?', [id]);
    return;
  }
  const store = readLocalStore();
  const item = store.routes_schedules.find((r) => r.id === id);
  if (item) {
    item.is_active = 0;
    item.updated_at = new Date().toISOString();
    writeLocalStore(store);
  }
}
