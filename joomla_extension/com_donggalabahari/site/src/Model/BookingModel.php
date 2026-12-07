<?php
namespace DonggalaBahari\Component\DonggalaBahari\Site\Model;

defined('_JEXEC') or die;

use Joomla\CMS\MVC\Model\BaseDatabaseModel;

class BookingModel extends BaseDatabaseModel
{
    public const PASSENGER_CLASSES = [
        'Ekonomi',
        'Ekonomi Duduk',
        'Ekonomi Tidur',
        'Kelas 3 / Cabin',
        'Kelas 3 (Sea View)',
        'Kelas 2',
        'Kelas 2 (Sea View)',
        'Kelas 1',
        'VIP',
    ];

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

    public function getActiveSchedules(): array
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

    public function getBookingByCode(string $code): ?object
    {
        $db = $this->getDatabase();
        $clean = strtoupper(trim($code));
        $query = $db->getQuery(true)
            ->select('*')
            ->from($db->quoteName('#__dbe_bookings'))
            ->where($db->quoteName('booking_code') . ' = :code')
            ->bind(':code', $clean);
        $db->setQuery($query);
        return $db->loadObject();
    }

    public function lookupBooking(string $code, string $whatsapp): ?object
    {
        $booking = $this->getBookingByCode($code);
        if (!$booking) {
            return null;
        }
        $a = preg_replace('/\D+/', '', (string) $booking->passenger_whatsapp);
        $b = preg_replace('/\D+/', '', $whatsapp);
        if (strlen($b) < 4) {
            return null;
        }
        if ($a === $b || str_ends_with($a, $b)) {
            return $booking;
        }
        return null;
    }

    public function createBooking(array $input): string
    {
        $db = $this->getDatabase();
        $routeId = (int) $input['route_id'];
        $query = $db->getQuery(true)
            ->select('*')
            ->from($db->quoteName('#__dbe_schedules'))
            ->where($db->quoteName('id') . ' = :rid')
            ->where($db->quoteName('is_active') . ' = 1')
            ->bind(':rid', $routeId, \Joomla\Database\ParameterType::INTEGER);
        $db->setQuery($query);
        $route = $db->loadObject();
        if (!$route) {
            throw new \RuntimeException('Rute pelayaran tidak ditemukan.');
        }

        $cls = in_array($input['ticket_class'], self::PASSENGER_CLASSES, true)
            ? $input['ticket_class']
            : 'Ekonomi';

        $dewasa = max(0, min(20, (int) ($input['dewasa_count'] ?? 1)));
        $anak = max(0, min(20, (int) ($input['anak_count'] ?? 0)));
        $bayi = max(0, min(20, (int) ($input['bayi_count'] ?? 0)));
        $pax = $dewasa + $anak + $bayi;

        $pMap = !empty($route->passenger_tariffs_json)
            ? json_decode((string) $route->passenger_tariffs_json, true)
            : null;
        $tier = is_array($pMap) && isset($pMap[$cls])
            ? $pMap[$cls]
            : [
                'dewasa' => (int) $route->price_ekonomi,
                'anak' => (int) round(((int) $route->price_ekonomi) * 0.76),
                'bayi' => (int) round(((int) $route->price_ekonomi) * 0.11),
            ];

        $unitPrice = (int) $tier['dewasa'];
        $paxSubtotal = $dewasa * (int) $tier['dewasa'] + $anak * (int) $tier['anak'] + $bayi * (int) $tier['bayi'];
        $discPerPax = min($unitPrice, max(0, (int) $route->route_discount_amount));
        $totalDiscount = $discPerPax * ($dewasa + $anak);

        $vehicleGol = null;
        $vehicleLabel = null;
        $vehicleLoad = null;
        $vehiclePlate = null;
        $vehiclePrice = 0;

        if (!empty($input['include_vehicle']) && !empty($input['vehicle_golongan'])) {
            $vList = !empty($route->vehicle_tariffs_json)
                ? json_decode((string) $route->vehicle_tariffs_json, true)
                : [];
            foreach ((array) $vList as $vItem) {
                if (($vItem['golongan'] ?? '') === $input['vehicle_golongan']) {
                    if (!empty($vItem['is_nego']) || ($vItem['price_kosong'] === null && $vItem['price_isi'] === null)) {
                        throw new \RuntimeException('Tarif Alat Berat (Gol. VII) berstatus NEGO. Hubungi WhatsApp Admin 085299203889.');
                    }
                    $vehicleGol = (string) $vItem['golongan'];
                    $vehicleLabel = (string) $vItem['label'];
                    $reqLoad = ($input['vehicle_load_type'] ?? 'Kosong') === 'Isi' ? 'Isi' : 'Kosong';
                    if ($reqLoad === 'Isi' && $vItem['price_isi'] !== null) {
                        $vehicleLoad = 'Isi';
                        $vehiclePrice = (int) $vItem['price_isi'];
                    } else {
                        $vehicleLoad = 'Kosong';
                        $vehiclePrice = (int) ($vItem['price_kosong'] ?? 0);
                    }
                    $vehiclePlate = strtoupper(trim((string) ($input['vehicle_plate_number'] ?? ''))) ?: null;
                    break;
                }
            }
        }

        if ($pax === 0 && $vehicleGol === null) {
            throw new \RuntimeException('Pilih minimal 1 penumpang atau 1 unit kendaraan.');
        }

        $subtotal = $paxSubtotal + $vehiclePrice;
        $total = max(0, $subtotal - $totalDiscount);
        $code = 'DBE-' . date('ym') . '-' . strtoupper(bin2hex(random_bytes(2)));

        $ins = $db->getQuery(true)
            ->insert($db->quoteName('#__dbe_bookings'))
            ->columns($db->quoteName([
                'booking_code', 'route_id', 'origin_port', 'destination_port', 'ship_name',
                'departure_date', 'departure_time', 'ticket_class',
                'dewasa_count', 'anak_count', 'bayi_count', 'passenger_count',
                'vehicle_golongan', 'vehicle_label', 'vehicle_load_type', 'vehicle_plate_number', 'vehicle_price',
                'passenger_name', 'passenger_identity_no', 'passenger_whatsapp', 'passenger_email',
                'unit_price', 'route_discount_per_pax', 'subtotal_amount', 'total_discount', 'total_amount'
            ]))
            ->values(':code, :rid, :orig, :dest, :ship, :ddate, :dtime, :cls, :dws, :ank, :byi, :pax, :vgol, :vlbl, :vload, :vplate, :vprice, :pname, :pnik, :pwa, :pemail, :uprice, :disc, :sub, :tdisc, :tot')
            ->bind(':code', $code)
            ->bind(':rid', $routeId, \Joomla\Database\ParameterType::INTEGER)
            ->bind(':orig', $route->origin_port)
            ->bind(':dest', $route->destination_port)
            ->bind(':ship', $route->ship_name)
            ->bind(':ddate', $route->departure_date)
            ->bind(':dtime', $route->departure_time)
            ->bind(':cls', $cls)
            ->bind(':dws', $dewasa, \Joomla\Database\ParameterType::INTEGER)
            ->bind(':ank', $anak, \Joomla\Database\ParameterType::INTEGER)
            ->bind(':byi', $bayi, \Joomla\Database\ParameterType::INTEGER)
            ->bind(':pax', $pax, \Joomla\Database\ParameterType::INTEGER)
            ->bind(':vgol', $vehicleGol)
            ->bind(':vlbl', $vehicleLabel)
            ->bind(':vload', $vehicleLoad)
            ->bind(':vplate', $vehiclePlate)
            ->bind(':vprice', $vehiclePrice, \Joomla\Database\ParameterType::INTEGER)
            ->bind(':pname', $input['passenger_name'])
            ->bind(':pnik', $input['passenger_identity_no'])
            ->bind(':pwa', $input['passenger_whatsapp'])
            ->bind(':pemail', $input['passenger_email'])
            ->bind(':uprice', $unitPrice, \Joomla\Database\ParameterType::INTEGER)
            ->bind(':disc', $discPerPax, \Joomla\Database\ParameterType::INTEGER)
            ->bind(':sub', $subtotal, \Joomla\Database\ParameterType::INTEGER)
            ->bind(':tdisc', $totalDiscount, \Joomla\Database\ParameterType::INTEGER)
            ->bind(':tot', $total, \Joomla\Database\ParameterType::INTEGER);
        $db->setQuery($ins)->execute();

        return $code;
    }

    public function verifyQrisAndSendConfirmation(string $bookingCode, string $reference): void
    {
        $booking = $this->getBookingByCode($bookingCode);
        if (!$booking || $booking->payment_status === 'paid') {
            return;
        }

        $db = $this->getDatabase();
        $now = date('Y-m-d H:i:s');
        $ref = trim($reference) ?: ('DANA-QR-' . substr((string) time(), -6));

        $upd = $db->getQuery(true)
            ->update($db->quoteName('#__dbe_bookings'))
            ->set($db->quoteName('payment_status') . " = 'paid'")
            ->set($db->quoteName('paid_amount') . ' = ' . $db->quoteName('total_amount'))
            ->set($db->quoteName('payment_reference') . ' = :ref')
            ->set($db->quoteName('paid_at') . ' = :pat')
            ->where($db->quoteName('booking_code') . ' = :code')
            ->bind(':ref', $ref)
            ->bind(':pat', $now)
            ->bind(':code', $booking->booking_code);
        $db->setQuery($upd)->execute();

        $today = date('Y-m-d');
        $vDesc = !empty($booking->vehicle_golongan) ? (' + Kendaraan ' . $booking->vehicle_golongan) : '';
        $desc = 'QRIS DANA ' . $booking->booking_code . ' (' . $booking->origin_port . '-' . $booking->destination_port . $vDesc . ')';
        $amt = (int) $booking->total_amount;

        $cash = $db->getQuery(true)
            ->insert($db->quoteName('#__dbe_cashbook'))
            ->columns($db->quoteName(['entry_date', 'entry_type', 'category', 'description', 'amount', 'related_booking_code', 'created_by']))
            ->values(":dt, 'income', 'Penjualan Tiket', :dsc, :amt, :bcode, 'Sistem Otomatis'")
            ->bind(':dt', $today)
            ->bind(':dsc', $desc)
            ->bind(':amt', $amt, \Joomla\Database\ParameterType::INTEGER)
            ->bind(':bcode', $booking->booking_code);
        $db->setQuery($cash)->execute();
    }
}
