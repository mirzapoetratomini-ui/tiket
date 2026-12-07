<?php
defined('_JEXEC') or die;

use Joomla\CMS\HTML\HTMLHelper;
use Joomla\CMS\Router\Route;

$e = static fn ($val) => htmlspecialchars((string) $val, ENT_QUOTES, 'UTF-8');
$classes = [
    'Ekonomi', 'Ekonomi Duduk', 'Ekonomi Tidur',
    'Kelas 3 / Cabin', 'Kelas 3 (Sea View)',
    'Kelas 2', 'Kelas 2 (Sea View)',
    'Kelas 1', 'VIP',
];
?>
<div class="dbe-mobile-wrap" style="max-width:960px;margin:0 auto;padding:16px;font-family:system-ui,-apple-system,sans-serif;">
  <div style="background:#0C4A6E;color:#fff;border-radius:16px;padding:20px;margin-bottom:20px;">
    <h1 style="margin:0 0 6px;font-size:24px;"><?= $e($this->settings->app_name ?? 'Donggala Bahari Express') ?></h1>
    <p style="margin:0;opacity:.9;font-size:14px;"><?= $e($this->settings->tagline ?? '') ?></p>
    <p style="margin:8px 0 0;font-size:12px;opacity:.85;">
      Pengelola: <?= $e($this->settings->owner_name ?? 'Mohamad Rinaldi') ?> · WhatsApp <?= $e($this->settings->admin_whatsapp_display ?? '085299203889') ?>
    </p>
  </div>

  <?php if ($this->checkoutBooking) : ?>
    <div style="background:#fff;border:1px solid #cbd5e1;border-radius:16px;padding:20px;margin-bottom:20px;">
      <h2 style="margin-top:0;">Checkout QRIS DANA — <?= $e($this->checkoutBooking->booking_code) ?></h2>
      <p>
        Rute: <strong><?= $e($this->checkoutBooking->origin_port) ?> &rarr; <?= $e($this->checkoutBooking->destination_port) ?></strong>
        (<?= $e($this->checkoutBooking->ship_name) ?>, <?= $e($this->checkoutBooking->ticket_class) ?>:
        <?= (int) ($this->checkoutBooking->dewasa_count ?? $this->checkoutBooking->passenger_count) ?> Dewasa,
        <?= (int) ($this->checkoutBooking->anak_count ?? 0) ?> Anak,
        <?= (int) ($this->checkoutBooking->bayi_count ?? 0) ?> Bayi)
        <?php if (!empty($this->checkoutBooking->vehicle_golongan)) : ?>
          <br>Kendaraan: <strong>Gol. <?= $e($this->checkoutBooking->vehicle_golongan) ?> — <?= $e($this->checkoutBooking->vehicle_label) ?> (<?= $e($this->checkoutBooking->vehicle_load_type) ?>)</strong>
        <?php endif; ?>
      </p>
      <p style="font-size:20px;font-weight:700;color:#0369A1;">
        Total Bayar: Rp <?= number_format((int) $this->checkoutBooking->total_amount, 0, ',', '.') ?>
      </p>

      <?php if ($this->checkoutBooking->payment_status === 'paid') : ?>
        <div style="background:#ecfdf5;border:1px solid #a7f3d0;border-radius:12px;padding:14px;">
          <strong>Pembayaran Terverifikasi!</strong>
          Konfirmasi Pemesanan &amp; Kode Pemesanan <code><?= $e($this->checkoutBooking->booking_code) ?></code> sudah tercatat.
          E-Tiket resmi diproses terpisah dari aplikasi reseller.
        </div>
      <?php else : ?>
        <p>Merchant: <strong><?= $e($this->settings->qris_merchant_name ?? '') ?></strong> (DANA <?= $e($this->settings->qris_dana_number ?? '') ?>)</p>
        <form action="<?= Route::_('index.php?option=com_donggalabahari&task=verifyQris') ?>" method="post">
          <?= HTMLHelper::_('form.token') ?>
          <input type="hidden" name="booking_code" value="<?= $e($this->checkoutBooking->booking_code) ?>">
          <input type="text" name="payment_reference" placeholder="Referensi Transaksi DANA (opsional)" class="form-control mb-2">
          <button type="submit" class="btn btn-primary">Saya Sudah Bayar QRIS DANA</button>
        </form>
      <?php endif; ?>
    </div>
  <?php else : ?>
    <form action="<?= Route::_('index.php?option=com_donggalabahari&task=createBooking') ?>" method="post" style="background:#fff;border:1px solid #cbd5e1;border-radius:16px;padding:20px;margin-bottom:20px;">
      <?= HTMLHelper::_('form.token') ?>
      <h2 style="margin-top:0;font-size:18px;">Pesan Tiket Penumpang (9 Kelas) &amp; Kendaraan</h2>

      <div class="mb-3">
        <label class="form-label">Pilih Rute &amp; Jadwal</label>
        <select name="route_id" id="dbe_route_select" class="form-select" required>
          <?php foreach ($this->schedules as $s) : ?>
            <option
              value="<?= (int) $s->id ?>"
              data-ptariffs="<?= $e($s->passenger_tariffs_json ?? '{}') ?>"
              data-vtariffs="<?= $e($s->vehicle_tariffs_json ?? '[]') ?>"
              data-disc="<?= (int) $s->route_discount_amount ?>"
            >
              <?= $e($s->origin_port) ?> &rarr; <?= $e($s->destination_port) ?> (<?= $e($s->ship_name) ?>, <?= $e($s->departure_date) ?> <?= $e($s->departure_time) ?>)
            </option>
          <?php endforeach; ?>
        </select>
      </div>

      <div class="row g-2 mb-3">
        <div class="col-md-6">
          <label class="form-label">Kelas Penumpang</label>
          <select name="ticket_class" id="dbe_class_select" class="form-select">
            <?php foreach ($classes as $cls) : ?>
              <option value="<?= $e($cls) ?>"><?= $e($cls) ?></option>
            <?php endforeach; ?>
          </select>
        </div>
        <div class="col-4 col-md-2">
          <label class="form-label">Dewasa</label>
          <input type="number" name="dewasa_count" id="dbe_dws" value="1" min="0" max="20" class="form-control">
        </div>
        <div class="col-4 col-md-2">
          <label class="form-label">Anak</label>
          <input type="number" name="anak_count" id="dbe_ank" value="0" min="0" max="20" class="form-control">
        </div>
        <div class="col-4 col-md-2">
          <label class="form-label">Bayi</label>
          <input type="number" name="bayi_count" id="dbe_byi" value="0" min="0" max="20" class="form-control">
        </div>
      </div>

      <div class="mb-3 p-3" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;">
        <label class="form-check-label d-flex align-items-center gap-2 mb-2">
          <input type="checkbox" name="include_vehicle" value="1" id="dbe_inc_veh" class="form-check-input">
          <strong>Sertakan Tiket Kendaraan (Gol. II.A – VII)</strong>
        </label>
        <div id="dbe_veh_fields" style="display:none;" class="row g-2">
          <div class="col-md-6">
            <select name="vehicle_golongan" id="dbe_vgol" class="form-select"></select>
          </div>
          <div class="col-md-3">
            <select name="vehicle_load_type" id="dbe_vload" class="form-select">
              <option value="Kosong">Kosong</option>
              <option value="Isi">Isi Muatan</option>
            </select>
          </div>
          <div class="col-md-3">
            <input type="text" name="vehicle_plate_number" placeholder="Nopol (opsional)" class="form-control">
          </div>
        </div>
      </div>

      <div id="dbe_fare_box" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:12px;margin-bottom:14px;font-size:14px;"></div>

      <div class="row g-2 mb-3">
        <div class="col-md-6"><input type="text" name="passenger_name" placeholder="Nama Lengkap Sesuai KTP" class="form-control" required></div>
        <div class="col-md-6"><input type="text" name="passenger_identity_no" placeholder="NIK KTP" class="form-control" required></div>
        <div class="col-md-6"><input type="tel" name="passenger_whatsapp" placeholder="Nomor WhatsApp Aktif" class="form-control" required></div>
        <div class="col-md-6"><input type="email" name="passenger_email" placeholder="Email Konfirmasi" class="form-control" required></div>
      </div>

      <button type="submit" id="dbe_submit_btn" class="btn btn-primary w-100">Lanjut ke Pembayaran QRIS DANA</button>
    </form>
  <?php endif; ?>

  <div style="background:#fff;border:1px solid #cbd5e1;border-radius:16px;padding:20px;">
    <h3 style="margin-top:0;font-size:16px;">Cek Status &amp; Unduh E-Tiket Reseller</h3>
    <form method="get" class="row g-2">
      <input type="hidden" name="option" value="com_donggalabahari">
      <input type="hidden" name="view" value="booking">
      <div class="col-md-5"><input type="text" name="lookup_code" placeholder="Kode Pemesanan" class="form-control" required></div>
      <div class="col-md-5"><input type="tel" name="lookup_wa" placeholder="Nomor WhatsApp" class="form-control" required></div>
      <div class="col-md-2"><button type="submit" class="btn btn-outline-primary w-100">Cek</button></div>
    </form>

    <?php if ($this->lookupResult) : ?>
      <div class="mt-3 p-3 bg-light rounded">
        <strong><?= $e($this->lookupResult->booking_code) ?></strong> — <?= $e($this->lookupResult->passenger_name) ?><br>
        <?php if ($this->lookupResult->reseller_status === 'issued') : ?>
          Kode Reseller: <code><?= $e($this->lookupResult->reseller_booking_code) ?></code> · Kursi: <strong><?= $e($this->lookupResult->seat_cabin_number) ?></strong><br>
          <a class="btn btn-sm btn-success mt-2" href="<?= Route::_('index.php?option=com_donggalabahari&task=downloadEticket&booking_code=' . urlencode($this->lookupResult->booking_code) . '&whatsapp=' . urlencode($this->lookupResult->passenger_whatsapp)) ?>">
            Unduh E-Tiket Resmi
          </a>
        <?php else : ?>
          <span>Status: Menunggu penerbitan E-Tiket dari aplikasi reseller.</span>
        <?php endif; ?>
      </div>
    <?php endif; ?>
  </div>
</div>

<script>
(function(){
  var routeEl = document.getElementById('dbe_route_select');
  var clsEl = document.getElementById('dbe_class_select');
  var dwsEl = document.getElementById('dbe_dws');
  var ankEl = document.getElementById('dbe_ank');
  var byiEl = document.getElementById('dbe_byi');
  var incVehEl = document.getElementById('dbe_inc_veh');
  var vehFieldsEl = document.getElementById('dbe_veh_fields');
  var vGolEl = document.getElementById('dbe_vgol');
  var vLoadEl = document.getElementById('dbe_vload');
  var boxEl = document.getElementById('dbe_fare_box');
  var btnEl = document.getElementById('dbe_submit_btn');
  if (!routeEl || !clsEl || !boxEl) return;

  function populateVehicles(){
    var opt = routeEl.options[routeEl.selectedIndex];
    var list = JSON.parse(opt.dataset.vtariffs || '[]');
    vGolEl.innerHTML = '';
    list.forEach(function(v){
      var o = document.createElement('option');
      o.value = v.golongan;
      o.textContent = 'Gol. ' + v.golongan + ' — ' + v.label + (v.is_nego ? ' (NEGO)' : '');
      vGolEl.appendChild(o);
    });
  }

  function updateFare(){
    var opt = routeEl.options[routeEl.selectedIndex];
    var pMap = JSON.parse(opt.dataset.ptariffs || '{}');
    var vList = JSON.parse(opt.dataset.vtariffs || '[]');
    var cls = clsEl.value;
    var tier = pMap[cls] || { dewasa: 0, anak: 0, bayi: 0 };
    var dws = Math.max(0, parseInt(dwsEl.value || '0', 10));
    var ank = Math.max(0, parseInt(ankEl.value || '0', 10));
    var byi = Math.max(0, parseInt(byiEl.value || '0', 10));
    var disc = Math.min(tier.dewasa || 0, Number(opt.dataset.disc || 0));
    var paxSub = dws * (tier.dewasa || 0) + ank * (tier.anak || 0) + byi * (tier.bayi || 0);
    var totalDisc = disc * (dws + ank);
    var vPrice = 0;
    var isNego = false;

    vehFieldsEl.style.display = incVehEl.checked ? 'flex' : 'none';
    if (incVehEl.checked) {
      var vMatch = vList.find(function(x){ return x.golongan === vGolEl.value; });
      if (vMatch) {
        if (vMatch.is_nego || (vMatch.price_kosong === null && vMatch.price_isi === null)) {
          isNego = true;
        } else if (vLoadEl.value === 'Isi' && vMatch.price_isi !== null) {
          vPrice = vMatch.price_isi;
        } else {
          vLoadEl.value = 'Kosong';
          vPrice = vMatch.price_kosong || 0;
        }
      }
    }

    var total = Math.max(0, paxSub + vPrice - totalDisc);
    boxEl.textContent = isNego
      ? 'Tarif Alat Berat (Gol. VII) berstatus NEGO. Hubungi WhatsApp Admin 085299203889.'
      : 'Penumpang: Rp ' + paxSub.toLocaleString('id-ID') + ' | Kendaraan: Rp ' + vPrice.toLocaleString('id-ID') + ' | Total Bayar: Rp ' + total.toLocaleString('id-ID');
    if (btnEl) btnEl.disabled = isNego;
  }

  routeEl.addEventListener('change', function(){ populateVehicles(); updateFare(); });
  clsEl.addEventListener('change', updateFare);
  dwsEl.addEventListener('input', updateFare);
  ankEl.addEventListener('input', updateFare);
  byiEl.addEventListener('input', updateFare);
  incVehEl.addEventListener('change', updateFare);
  vGolEl.addEventListener('change', updateFare);
  vLoadEl.addEventListener('change', updateFare);
  populateVehicles();
  updateFare();
})();
</script>
