import fs from 'fs';
import { GoogleGenAI, Type } from '@google/genai';
import { ENV } from '../../config/env.ts';

export interface ExtractedScheduleItem {
  origin_port: string;
  destination_port: string;
  ship_name: string;
  operator_name: string;
  departure_date: string;
  departure_time: string;
  arrival_estimate: string;
  price_ekonomi: number;
  price_bisnis: number;
  price_vip: number;
  route_discount_amount: number;
  route_discount_label: string;
}

export async function extractSchedulesFromImage(
  filePath: string,
  mimeType: string
): Promise<ExtractedScheduleItem[]> {
  if (!ENV.GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY belum tersedia di server untuk membaca gambar jadwal.');
  }

  const ai = new GoogleGenAI({
    apiKey: ENV.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const fileBuffer = fs.readFileSync(filePath);
  const base64Data = fileBuffer.toString('base64');

  const prompt = [
    'Ekstrak data jadwal dan tarif kapal laut dari gambar ini ke dalam daftar JSON terstruktur.',
    'Konteks wilayah operasional: Donggala, Pantoloan/Palu, Wani, Balikpapan, Samarinda, Tolitoli, Parepare, Tarakan.',
    'Jika kelas Bisnis atau VIP tidak tertulis di gambar, buat estimasi wajar dari harga Ekonomi (misal Bisnis +35%, VIP +75%) agar admin dapat meninjau ulang.',
    'Format tanggal harus YYYY-MM-DD (jika tahun tidak tertulis, gunakan tahun 2026) dan format jam HH:MM.',
  ].join(' ');

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: {
      parts: [
        {
          inlineData: {
            mimeType,
            data: base64Data,
          },
        },
        { text: prompt },
      ],
    },
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            origin_port: { type: Type.STRING },
            destination_port: { type: Type.STRING },
            ship_name: { type: Type.STRING },
            operator_name: { type: Type.STRING },
            departure_date: { type: Type.STRING },
            departure_time: { type: Type.STRING },
            arrival_estimate: { type: Type.STRING },
            price_ekonomi: { type: Type.INTEGER },
            price_bisnis: { type: Type.INTEGER },
            price_vip: { type: Type.INTEGER },
            route_discount_amount: { type: Type.INTEGER },
            route_discount_label: { type: Type.STRING },
          },
          required: [
            'origin_port',
            'destination_port',
            'ship_name',
            'departure_date',
            'departure_time',
            'price_ekonomi',
          ],
        },
      },
    },
  });

  const rawText = (response.text ?? '[]').trim();
  const parsed = JSON.parse(rawText) as Partial<ExtractedScheduleItem>[];

  return parsed.map((item) => ({
    origin_port: item.origin_port || 'Donggala',
    destination_port: item.destination_port || 'Balikpapan',
    ship_name: item.ship_name || 'KM Dharma Kencana',
    operator_name: item.operator_name || 'PT Dharma Lautan Utama',
    departure_date: item.departure_date || new Date().toISOString().slice(0, 10),
    departure_time: item.departure_time || '14:00',
    arrival_estimate: item.arrival_estimate || 'Estimasi 16 Jam',
    price_ekonomi: Number(item.price_ekonomi) || 300000,
    price_bisnis: Number(item.price_bisnis) || Math.round((Number(item.price_ekonomi) || 300000) * 1.35),
    price_vip: Number(item.price_vip) || Math.round((Number(item.price_ekonomi) || 300000) * 1.75),
    route_discount_amount: Number(item.route_discount_amount) || 0,
    route_discount_label: item.route_discount_label || '',
  }));
}
