import { RowDataPacket } from 'mysql2/promise';
import { isMysqlConfigured } from '../../config/env.ts';
import {
  AppSettingsRecord,
  mysqlExecute,
  mysqlQuery,
  readLocalStore,
  writeLocalStore,
} from '../../config/database.ts';

export async function getPublicAppSettings(): Promise<AppSettingsRecord> {
  if (isMysqlConfigured()) {
    const rows = await mysqlQuery<RowDataPacket[]>(
      'SELECT * FROM app_settings WHERE id = 1 LIMIT 1'
    );
    if (rows.length > 0) {
      return rows[0] as unknown as AppSettingsRecord;
    }
  }
  return readLocalStore().app_settings;
}

export type UpdateSettingsInput = Partial<
  Pick<
    AppSettingsRecord,
    | 'app_name'
    | 'tagline'
    | 'operational_region'
    | 'owner_name'
    | 'admin_whatsapp'
    | 'admin_whatsapp_display'
    | 'admin_email'
    | 'qris_merchant_name'
    | 'qris_nmid'
    | 'qris_dana_number'
    | 'qris_payload_string'
    | 'qris_image_url'
    | 'promo_banner_text'
    | 'hero_title'
    | 'hero_description'
    | 'owner_photo_url'
    | 'owner_role'
    | 'owner_bio'
    | 'footer_address'
    | 'footer_note'
  >
>;

export async function updateAdminAppSettings(
  patch: UpdateSettingsInput
): Promise<AppSettingsRecord> {
  const current = await getPublicAppSettings();
  const next: AppSettingsRecord = {
    ...current,
    ...patch,
    id: 1,
    updated_at: new Date().toISOString(),
  };

  if (isMysqlConfigured()) {
    await mysqlExecute(
      `UPDATE app_settings SET
        app_name = ?,
        tagline = ?,
        operational_region = ?,
        owner_name = ?,
        admin_whatsapp = ?,
        admin_whatsapp_display = ?,
        admin_email = ?,
        qris_merchant_name = ?,
        qris_nmid = ?,
        qris_dana_number = ?,
        qris_payload_string = ?,
        qris_image_url = ?,
        promo_banner_text = ?,
        hero_title = ?,
        hero_description = ?,
        owner_photo_url = ?,
        owner_role = ?,
        owner_bio = ?,
        footer_address = ?,
        footer_note = ?
      WHERE id = 1`,
      [
        next.app_name,
        next.tagline,
        next.operational_region,
        next.owner_name,
        next.admin_whatsapp,
        next.admin_whatsapp_display,
        next.admin_email,
        next.qris_merchant_name,
        next.qris_nmid,
        next.qris_dana_number,
        next.qris_payload_string,
        next.qris_image_url,
        next.promo_banner_text,
        next.hero_title,
        next.hero_description,
        next.owner_photo_url,
        next.owner_role,
        next.owner_bio,
        next.footer_address,
        next.footer_note,
      ]
    );
    return getPublicAppSettings();
  }

  const store = readLocalStore();
  store.app_settings = next;
  writeLocalStore(store);
  return next;
}
