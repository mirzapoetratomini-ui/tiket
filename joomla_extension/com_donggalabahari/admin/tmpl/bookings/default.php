<?php
defined('_JEXEC') or die;

use Joomla\CMS\HTML\HTMLHelper;
use Joomla\CMS\Router\Route;

$e = static fn ($val) => htmlspecialchars((string) $val, ENT_QUOTES, 'UTF-8');
?>
<div class="container-fluid py-3">
  <div class="row g-3 mb-4">
    <div class="col-md-3">
      <div class="card p-3">
        <small class="text-muted">Total Pemasukan</small>
        <h4 class="mb-0 text-success">Rp <?= number_format($this->cashSummary['total_income'] ?? 0, 0, ',', '.') ?></h4>
      </div>
    </div>
    <div class="col-md-3">
      <div class="card p-3">
        <small class="text-muted">Total Pengeluaran</small>
        <h4 class="mb-0 text-danger">Rp <?= number_format($this->cashSummary['total_expense'] ?? 0, 0, ',', '.') ?></h4>
      </div>
    </div>
    <div class="col-md-3">
      <div class="card p-3">
        <small class="text-muted">Laba Bersih</small>
        <h4 class="mb-0">Rp <?= number_format($this->cashSummary['net_profit'] ?? 0, 0, ',', '.') ?></h4>
      </div>
    </div>
    <div class="col-md-3">
      <div class="card p-3">
        <small class="text-muted">Sisa Penagihan</small>
        <h4 class="mb-0 text-warning">Rp <?= number_format($this->cashSummary['receivables'] ?? 0, 0, ',', '.') ?></h4>
      </div>
    </div>
  </div>

  <div class="card mb-4">
    <div class="card-header d-flex justify-content-between align-items-center">
      <strong>Antrean Input &amp; Upload E-Tiket Reseller</strong>
      <form action="<?= Route::_('index.php?option=com_donggalabahari&task=syncSources') ?>" method="post">
        <?= HTMLHelper::_('form.token') ?>
        <button type="submit" class="btn btn-sm btn-outline-primary">Pantau dlu.co.id &amp; Darmawisata</button>
      </form>
    </div>
    <div class="card-body table-responsive">
      <table class="table table-striped align-middle">
        <thead>
          <tr>
            <th>Kode</th>
            <th>Penumpang</th>
            <th>Rute &amp; Kelas</th>
            <th>Total QRIS DANA</th>
            <th>E-Tiket Reseller</th>
          </tr>
        </thead>
        <tbody>
          <?php foreach ($this->bookings as $b) : ?>
            <tr>
              <td><code><?= $e($b->booking_code) ?></code></td>
              <td><?= $e($b->passenger_name) ?><br><small><?= $e($b->passenger_whatsapp) ?></small></td>
              <td><?= $e($b->origin_port) ?> &rarr; <?= $e($b->destination_port) ?> (<?= $e($b->ticket_class) ?>)</td>
              <td>
                Rp <?= number_format((int) $b->total_amount, 0, ',', '.') ?><br>
                <small><?= $b->payment_status === 'paid' ? 'Lunas' : 'Belum Dibayar' ?></small>
              </td>
              <td>
                <?php if ($b->payment_status !== 'paid') : ?>
                  <form action="<?= Route::_('index.php?option=com_donggalabahari&task=verifyPayment') ?>" method="post">
                    <?= HTMLHelper::_('form.token') ?>
                    <input type="hidden" name="booking_id" value="<?= (int) $b->id ?>">
                    <button type="submit" class="btn btn-sm btn-warning">Verifikasi QRIS DANA</button>
                  </form>
                <?php else : ?>
                  <form action="<?= Route::_('index.php?option=com_donggalabahari&task=uploadEticket') ?>" method="post" enctype="multipart/form-data" class="d-flex gap-2 flex-wrap">
                    <?= HTMLHelper::_('form.token') ?>
                    <input type="hidden" name="booking_id" value="<?= (int) $b->id ?>">
                    <input type="text" name="reseller_booking_code" value="<?= $e($b->reseller_booking_code ?? '') ?>" placeholder="Kode Reseller" class="form-control form-control-sm" style="max-width:140px" required>
                    <input type="text" name="seat_cabin_number" value="<?= $e($b->seat_cabin_number ?? '') ?>" placeholder="Kursi/Kabin" class="form-control form-control-sm" style="max-width:130px" required>
                    <input type="file" name="eticket_file" accept=".pdf,.png,.jpg,.jpeg" class="form-control form-control-sm" style="max-width:210px" required>
                    <button type="submit" class="btn btn-sm btn-primary">Upload E-Tiket</button>
                  </form>
                <?php endif; ?>
              </td>
            </tr>
          <?php endforeach; ?>
        </tbody>
      </table>
    </div>
  </div>

  <?php if ($this->settings) : ?>
    <div class="card">
      <div class="card-header"><strong>Identitas Terkunci &amp; QRIS DANA (Khusus Administrator)</strong></div>
      <div class="card-body">
        <form action="<?= Route::_('index.php?option=com_donggalabahari&task=saveSettings') ?>" method="post" class="row g-3">
          <?= HTMLHelper::_('form.token') ?>
          <div class="col-md-6">
            <label class="form-label">Nama Aplikasi</label>
            <input type="text" name="app_name" value="<?= $e($this->settings->app_name) ?>" class="form-control" required>
          </div>
          <div class="col-md-6">
            <label class="form-label">Pemilik &amp; Pengelola</label>
            <input type="text" name="owner_name" value="<?= $e($this->settings->owner_name) ?>" class="form-control" required>
          </div>
          <div class="col-md-12">
            <label class="form-label">Keterangan / Slogan</label>
            <input type="text" name="tagline" value="<?= $e($this->settings->tagline) ?>" class="form-control" required>
          </div>
          <div class="col-md-12">
            <label class="form-label">Wilayah Operasional</label>
            <input type="text" name="operational_region" value="<?= $e($this->settings->operational_region) ?>" class="form-control" required>
          </div>
          <div class="col-md-4">
            <label class="form-label">WhatsApp Admin (62...)</label>
            <input type="text" name="admin_whatsapp" value="<?= $e($this->settings->admin_whatsapp) ?>" class="form-control" required>
          </div>
          <div class="col-md-4">
            <label class="form-label">WhatsApp Tampilan</label>
            <input type="text" name="admin_whatsapp_display" value="<?= $e($this->settings->admin_whatsapp_display) ?>" class="form-control" required>
          </div>
          <div class="col-md-4">
            <label class="form-label">Nomor DANA QRIS</label>
            <input type="text" name="qris_dana_number" value="<?= $e($this->settings->qris_dana_number) ?>" class="form-control" required>
          </div>
          <div class="col-md-6">
            <label class="form-label">Merchant QRIS DANA</label>
            <input type="text" name="qris_merchant_name" value="<?= $e($this->settings->qris_merchant_name) ?>" class="form-control" required>
          </div>
          <div class="col-md-6">
            <label class="form-label">NMID QRIS</label>
            <input type="text" name="qris_nmid" value="<?= $e($this->settings->qris_nmid) ?>" class="form-control" required>
          </div>
          <div class="col-12">
            <button type="submit" class="btn btn-primary">Simpan Identitas &amp; QRIS DANA</button>
          </div>
        </form>
      </div>
    </div>
  <?php endif; ?>
</div>
