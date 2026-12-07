<?php
namespace DonggalaBahari\Component\DonggalaBahari\Administrator\Model;

defined('_JEXEC') or die;

use Joomla\CMS\MVC\Model\BaseDatabaseModel;
use Joomla\Filesystem\File;
use Joomla\Filesystem\Folder;

class BookingsModel extends BaseDatabaseModel
{
    public function getBookings(): array
    {
        $db = $this->getDatabase();
        $query = $db->getQuery(true)
            ->select('*')
            ->from($db->quoteName('#__dbe_bookings'))
            ->order($db->quoteName('id') . ' DESC');
        $db->setQuery($query, 0, 150);
        return $db->loadObjectList() ?: [];
    }

    public function getSchedules(): array
    {
        $db = $this->getDatabase();
        $query = $db->getQuery(true)
            ->select('*')
            ->from($db->quoteName('#__dbe_schedules'))
            ->where($db->quoteName('is_active') . ' = 1')
            ->order($db->quoteName('departure_date') . ' ASC');
        $db->setQuery($query);
        return $db->loadObjectList() ?: [];
    }

    public function getCashLedger(): array
    {
        $db = $this->getDatabase();
        $query = $db->getQuery(true)
            ->select('*')
            ->from($db->quoteName('#__dbe_cashbook'))
            ->order($db->quoteName('entry_date') . ' DESC, ' . $db->quoteName('id') . ' DESC');
        $db->setQuery($query, 0, 200);
        return $db->loadObjectList() ?: [];
    }

    public function getCashSummary(): array
    {
        $db = $this->getDatabase();
        $db->setQuery(
            "SELECT
              COALESCE(SUM(CASE WHEN entry_type = 'income' THEN amount ELSE 0 END), 0) AS total_income,
              COALESCE(SUM(CASE WHEN entry_type = 'expense' THEN amount ELSE 0 END), 0) AS total_expense
             FROM " . $db->quoteName('#__dbe_cashbook')
        );
        $cash = $db->loadObject();

        $db->setQuery(
            "SELECT COALESCE(SUM(CASE WHEN payment_status != 'paid' THEN GREATEST(total_amount - paid_amount, 0) ELSE 0 END), 0) AS receivables
             FROM " . $db->quoteName('#__dbe_bookings')
        );
        $rec = $db->loadResult();

        $income = (int) ($cash->total_income ?? 0);
        $expense = (int) ($cash->total_expense ?? 0);
        return [
            'total_income' => $income,
            'total_expense' => $expense,
            'net_profit' => $income - $expense,
            'receivables' => (int) ($rec ?? 0),
        ];
    }

    public function getSettings(): ?object
    {
        $db = $this->getDatabase();
        $query = $db->getQuery(true)
            ->select('*')
            ->from($db->quoteName('#__dbe_settings'))
            ->where($db->quoteName('id') . ' = 1');
        $db->setQuery($query);
        return $db->loadObject();
    }

    public function verifyPaymentAndLogCash(int $bookingId): void
    {
        $db = $this->getDatabase();
        $query = $db->getQuery(true)
            ->select('*')
            ->from($db->quoteName('#__dbe_bookings'))
            ->where($db->quoteName('id') . ' = :id')
            ->bind(':id', $bookingId, \Joomla\Database\ParameterType::INTEGER);
        $db->setQuery($query);
        $booking = $db->loadObject();
        if (!$booking || $booking->payment_status === 'paid') {
            return;
        }

        $now = date('Y-m-d H:i:s');
        $upd = $db->getQuery(true)
            ->update($db->quoteName('#__dbe_bookings'))
            ->set($db->quoteName('payment_status') . " = 'paid'")
            ->set($db->quoteName('paid_amount') . ' = ' . $db->quoteName('total_amount'))
            ->set($db->quoteName('paid_at') . ' = :paid_at')
            ->where($db->quoteName('id') . ' = :id')
            ->bind(':paid_at', $now)
            ->bind(':id', $bookingId, \Joomla\Database\ParameterType::INTEGER);
        $db->setQuery($upd)->execute();

        $this->addCashEntry(
            date('Y-m-d'),
            'income',
            'Penjualan Tiket',
            'QRIS DANA ' . $booking->booking_code . ' (' . $booking->origin_port . '-' . $booking->destination_port . ')',
            (int) $booking->total_amount,
            $booking->booking_code
        );
    }

    public function issueResellerEticket(int $bookingId, string $resellerCode, string $seatNumber, ?array $file): void
    {
        if ($bookingId <= 0 || !$resellerCode || !$seatNumber || !$file || empty($file['tmp_name'])) {
            throw new \InvalidArgumentException('Lengkapi Kode Booking Reseller, Nomor Kursi, dan berkas E-Tiket.');
        }

        $ext = strtolower(pathinfo($file['name'], PATHINFO_EXTENSION));
        if (!in_array($ext, ['pdf', 'png', 'jpg', 'jpeg'], true)) {
            throw new \InvalidArgumentException('Format E-Tiket harus PDF, PNG, atau JPG.');
        }

        $uploadDir = JPATH_ROOT . '/media/com_donggalabahari/etickets';
        if (!is_dir($uploadDir)) {
            Folder::create($uploadDir);
        }

        $safeName = 'eticket_' . $bookingId . '_' . bin2hex(random_bytes(6)) . '.' . $ext;
        $destPath = $uploadDir . '/' . $safeName;
        if (!File::upload($file['tmp_name'], $destPath)) {
            throw new \RuntimeException('Gagal menyimpan berkas E-Tiket.');
        }

        $db = $this->getDatabase();
        $origName = basename($file['name']);
        $query = $db->getQuery(true)
            ->update($db->quoteName('#__dbe_bookings'))
            ->set($db->quoteName('reseller_status') . " = 'issued'")
            ->set($db->quoteName('reseller_booking_code') . ' = :rcode')
            ->set($db->quoteName('seat_cabin_number') . ' = :seat')
            ->set($db->quoteName('eticket_file_path') . ' = :fpath')
            ->set($db->quoteName('eticket_original_name') . ' = :oname')
            ->where($db->quoteName('id') . ' = :id')
            ->bind(':rcode', $resellerCode)
            ->bind(':seat', $seatNumber)
            ->bind(':fpath', $safeName)
            ->bind(':oname', $origName)
            ->bind(':id', $bookingId, \Joomla\Database\ParameterType::INTEGER);
        $db->setQuery($query)->execute();
    }

    public function addCashEntry(
        string $entryDate,
        string $entryType,
        string $category,
        string $description,
        int $amount,
        ?string $bookingCode = null
    ): void {
        $db = $this->getDatabase();
        $type = $entryType === 'income' ? 'income' : 'expense';
        $safeAmount = max(0, $amount);

        $query = $db->getQuery(true)
            ->insert($db->quoteName('#__dbe_cashbook'))
            ->columns($db->quoteName(['entry_date', 'entry_type', 'category', 'description', 'amount', 'related_booking_code']))
            ->values(':dt, :tp, :cat, :desc, :amt, :bcode')
            ->bind(':dt', $entryDate)
            ->bind(':tp', $type)
            ->bind(':cat', $category)
            ->bind(':desc', $description)
            ->bind(':amt', $safeAmount, \Joomla\Database\ParameterType::INTEGER)
            ->bind(':bcode', $bookingCode);
        $db->setQuery($query)->execute();
    }

    public function saveLockedSettings(array $data): void
    {
        $db = $this->getDatabase();
        $query = $db->getQuery(true)
            ->update($db->quoteName('#__dbe_settings'))
            ->set($db->quoteName('app_name') . ' = :app_name')
            ->set($db->quoteName('tagline') . ' = :tagline')
            ->set($db->quoteName('operational_region') . ' = :region')
            ->set($db->quoteName('owner_name') . ' = :owner')
            ->set($db->quoteName('admin_whatsapp') . ' = :wa')
            ->set($db->quoteName('admin_whatsapp_display') . ' = :wadisp')
            ->set($db->quoteName('qris_merchant_name') . ' = :qmerchant')
            ->set($db->quoteName('qris_dana_number') . ' = :qdana')
            ->set($db->quoteName('qris_nmid') . ' = :qnmid')
            ->where($db->quoteName('id') . ' = 1')
            ->bind(':app_name', $data['app_name'])
            ->bind(':tagline', $data['tagline'])
            ->bind(':region', $data['operational_region'])
            ->bind(':owner', $data['owner_name'])
            ->bind(':wa', $data['admin_whatsapp'])
            ->bind(':wadisp', $data['admin_whatsapp_display'])
            ->bind(':qmerchant', $data['qris_merchant_name'])
            ->bind(':qdana', $data['qris_dana_number'])
            ->bind(':qnmid', $data['qris_nmid']);
        $db->setQuery($query)->execute();
    }

    public function syncDluAndDarmawisata(): string
    {
        $allowlist = ['https://dlu.co.id/', 'https://blog.darmawisataindonesia.co.id/'];
        $reachable = 0;

        foreach ($allowlist as $url) {
            $ch = curl_init($url);
            if ($ch) {
                curl_setopt_array($ch, [
                    CURLOPT_RETURNTRANSFER => true,
                    CURLOPT_TIMEOUT => 6,
                    CURLOPT_FOLLOWLOCATION => false,
                    CURLOPT_USERAGENT => 'DonggalaBahariExpress-JoomlaMonitor/1.0',
                ]);
                $body = curl_exec($ch);
                $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
                curl_close($ch);
                if ($body !== false && $code >= 200 && $code < 400) {
                    $reachable++;
                }
            }
        }

        return $reachable > 0
            ? "Pemantauan dlu.co.id & Darmawisata selesai ($reachable sumber terhubung, jadwal lokal tetap aktif)."
            : 'Sumber eksternal tidak merespons; memakai fallback jadwal terverifikasi di MySQL.';
    }
}
