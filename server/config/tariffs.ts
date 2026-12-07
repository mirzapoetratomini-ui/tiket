export const PASSENGER_CLASSES = [
  'Ekonomi',
  'Ekonomi Duduk',
  'Ekonomi Tidur',
  'Kelas 3 / Cabin',
  'Kelas 3 (Sea View)',
  'Kelas 2',
  'Kelas 2 (Sea View)',
  'Kelas 1',
  'VIP',
] as const;

export type PassengerClassName = (typeof PASSENGER_CLASSES)[number];

export interface PassengerAgePrice {
  dewasa: number;
  anak: number;
  bayi: number;
}

export type PassengerTariffMap = Record<PassengerClassName, PassengerAgePrice>;

export interface VehicleTariffItem {
  golongan: string;
  label: string;
  price_kosong: number | null;
  price_isi: number | null;
  is_nego?: boolean;
}

// Tarif Resmi PT. Dharma Lautan Utama KM. Dharma Kencana V (Update Per Tgl 01 Oktober 2026)
export const DLU_DONGGALA_SURABAYA_PASSENGERS: PassengerTariffMap = {
  Ekonomi: { dewasa: 785000, anak: 595000, bayi: 85000 },
  'Ekonomi Duduk': { dewasa: 785000, anak: 595000, bayi: 85000 },
  'Ekonomi Tidur': { dewasa: 795000, anak: 605000, bayi: 85000 },
  'Kelas 3 / Cabin': { dewasa: 940000, anak: 710000, bayi: 105000 },
  'Kelas 3 (Sea View)': { dewasa: 970000, anak: 735000, bayi: 105000 },
  'Kelas 2': { dewasa: 1015000, anak: 770000, bayi: 110000 },
  'Kelas 2 (Sea View)': { dewasa: 1050000, anak: 795000, bayi: 115000 },
  'Kelas 1': { dewasa: 1090000, anak: 825000, bayi: 120000 },
  VIP: { dewasa: 2360000, anak: 2360000, bayi: 2360000 },
};

export const DLU_DONGGALA_BALIKPAPAN_PASSENGERS: PassengerTariffMap = {
  Ekonomi: { dewasa: 335000, anak: 255000, bayi: 35000 },
  'Ekonomi Duduk': { dewasa: 335000, anak: 255000, bayi: 35000 },
  'Ekonomi Tidur': { dewasa: 345000, anak: 265000, bayi: 35000 },
  'Kelas 3 / Cabin': { dewasa: 405000, anak: 310000, bayi: 45000 },
  'Kelas 3 (Sea View)': { dewasa: 420000, anak: 320000, bayi: 45000 },
  'Kelas 2': { dewasa: 435000, anak: 335000, bayi: 45000 },
  'Kelas 2 (Sea View)': { dewasa: 450000, anak: 345000, bayi: 50000 },
  'Kelas 1': { dewasa: 465000, anak: 355000, bayi: 50000 },
  VIP: { dewasa: 1010000, anak: 1010000, bayi: 1010000 },
};

export const DLU_DONGGALA_SURABAYA_VEHICLES: VehicleTariffItem[] = [
  { golongan: 'II.A', label: 'Sepeda Motor (Di Bawah 250cc)', price_kosong: 1006200, price_isi: null },
  { golongan: 'II.B', label: 'Sepeda Motor (Diatas 250cc)', price_kosong: 1926200, price_isi: null },
  { golongan: 'III.A', label: 'Kendaraan Mobil (0 s/d 2.000cc)', price_kosong: 3857000, price_isi: 5057000 },
  { golongan: 'III.B', label: 'Kendaraan Mobil (2.000cc Ke Atas)', price_kosong: 4722000, price_isi: 5922000 },
  { golongan: 'IV.A', label: 'Kendaraan Mobil ELF / Hiace', price_kosong: 7244000, price_isi: 10004000 },
  { golongan: 'IV.B', label: 'Truk / Bus Sedang Bak Besi/Kayu', price_kosong: 8224000, price_isi: 10984000 },
  { golongan: 'IV.C', label: 'Truk / Bus Sedang (Lebih Dari 7 m)', price_kosong: 11389000, price_isi: 14839000 },
  { golongan: 'V.B', label: 'Truk / Bus Besar Bak Besi/Kayu', price_kosong: 11868000, price_isi: 16698000 },
  { golongan: 'V.C', label: 'Truk / Bus Besar (Lebih Dari 10 m)', price_kosong: 17333000, price_isi: 22853000 },
  { golongan: 'VI.B', label: 'Tronton Bak Besi/Kayu (Roda 10)', price_kosong: 19663000, price_isi: 26563000 },
  { golongan: 'VI.C', label: 'Tronton Trailer / Crane (Roda 10)', price_kosong: 24898000, price_isi: 33868000 },
  { golongan: 'VII', label: 'Alat Berat', price_kosong: null, price_isi: null, is_nego: true },
];

export const DLU_DONGGALA_BALIKPAPAN_VEHICLES: VehicleTariffItem[] = [
  { golongan: 'II.A', label: 'Sepeda Motor (Di Bawah 250cc)', price_kosong: 356200, price_isi: null },
  { golongan: 'II.B', label: 'Sepeda Motor (Diatas 250cc)', price_kosong: 861200, price_isi: null },
  { golongan: 'III.A', label: 'Kendaraan Mobil (0 s/d 2.000cc)', price_kosong: 2317000, price_isi: 2917000 },
  { golongan: 'III.B', label: 'Kendaraan Mobil (2.000cc Ke Atas)', price_kosong: 2977000, price_isi: 3577000 },
  { golongan: 'IV.A', label: 'Kendaraan Mobil ELF / Hiace', price_kosong: 4340000, price_isi: 5699000 },
  { golongan: 'IV.B', label: 'Truk / Bus Sedang Bak Besi/Kayu', price_kosong: 4544000, price_isi: 5919000 },
  { golongan: 'IV.C', label: 'Truk / Bus Sedang (Lebih Dari 7 m)', price_kosong: 5864000, price_isi: 7514000 },
  { golongan: 'V.B', label: 'Truk / Bus Besar Bak Besi/Kayu', price_kosong: 6328000, price_isi: 8253000 },
  { golongan: 'V.C', label: 'Truk / Bus Besar (Lebih Dari 10 m)', price_kosong: 7478000, price_isi: 10118000 },
  { golongan: 'VI.B', label: 'Tronton Bak Besi/Kayu (Roda 10)', price_kosong: 7848000, price_isi: 10873000 },
  { golongan: 'VI.C', label: 'Tronton Trailer / Crane (Roda 10)', price_kosong: 12963000, price_isi: 17573000 },
  { golongan: 'VII', label: 'Alat Berat', price_kosong: null, price_isi: null, is_nego: true },
];

export function buildDerivedPassengerTariffs(
  ekonomiDewasa: number,
  kelas2Dewasa: number,
  vipDewasa: number
): PassengerTariffMap {
  const round1000 = (n: number) => Math.round(n / 5000) * 5000;
  const eko = Math.max(50000, ekonomiDewasa);
  const k2 = Math.max(eko, kelas2Dewasa);
  const vip = Math.max(k2, vipDewasa);
  const k3 = round1000(eko * 1.2);
  const k1 = round1000(k2 * 1.07);

  return {
    Ekonomi: { dewasa: eko, anak: round1000(eko * 0.76), bayi: round1000(eko * 0.11) },
    'Ekonomi Duduk': { dewasa: eko, anak: round1000(eko * 0.76), bayi: round1000(eko * 0.11) },
    'Ekonomi Tidur': {
      dewasa: eko + 10000,
      anak: round1000((eko + 10000) * 0.76),
      bayi: round1000(eko * 0.11),
    },
    'Kelas 3 / Cabin': { dewasa: k3, anak: round1000(k3 * 0.76), bayi: round1000(k3 * 0.11) },
    'Kelas 3 (Sea View)': {
      dewasa: k3 + 15000,
      anak: round1000((k3 + 15000) * 0.76),
      bayi: round1000(k3 * 0.11),
    },
    'Kelas 2': { dewasa: k2, anak: round1000(k2 * 0.76), bayi: round1000(k2 * 0.11) },
    'Kelas 2 (Sea View)': {
      dewasa: k2 + 15000,
      anak: round1000((k2 + 15000) * 0.76),
      bayi: round1000(k2 * 0.11),
    },
    'Kelas 1': { dewasa: k1, anak: round1000(k1 * 0.76), bayi: round1000(k1 * 0.11) },
    VIP: { dewasa: vip, anak: vip, bayi: vip },
  };
}

export function buildDerivedVehicleTariffs(baseEkonomiDewasa: number): VehicleTariffItem[] {
  const ratio = Math.max(0.45, baseEkonomiDewasa / 335000);
  const scale = (val: number | null) => (val === null ? null : Math.round((val * ratio) / 1000) * 1000);
  return DLU_DONGGALA_BALIKPAPAN_VEHICLES.map((item) => ({
    ...item,
    price_kosong: scale(item.price_kosong),
    price_isi: scale(item.price_isi),
  }));
}
