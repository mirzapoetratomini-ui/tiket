<?php
defined('_JEXEC') or die;

use Joomla\CMS\Router\Route;

$e = static fn ($val) => htmlspecialchars((string) $val, ENT_QUOTES, 'UTF-8');
?>
<div class="dbe-mod-jadwal">
  <h4>Jadwal Kapal Donggala Bahari Express</h4>
  <ul class="list-group">
    <?php foreach ($schedules as $s) : ?>
      <li class="list-group-item d-flex justify-content-between align-items-center">
        <div>
          <strong><?= $e($s->origin_port) ?> &rarr; <?= $e($s->destination_port) ?></strong><br>
          <small><?= $e($s->ship_name) ?> · <?= $e($s->departure_date) ?> <?= $e($s->departure_time) ?> WITA</small>
        </div>
        <a href="<?= Route::_('index.php?option=com_donggalabahari&view=booking') ?>" class="btn btn-sm btn-primary">
          Rp <?= number_format((int) $s->price_ekonomi, 0, ',', '.') ?>
        </a>
      </li>
    <?php endforeach; ?>
  </ul>
</div>
