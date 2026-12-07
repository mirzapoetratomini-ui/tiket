<?php
namespace DonggalaBahari\Component\DonggalaBahari\Site\Controller;

defined('_JEXEC') or die;

use Joomla\CMS\Factory;
use Joomla\CMS\MVC\Controller\BaseController;
use Joomla\CMS\Router\Route;
use Joomla\CMS\Session\Session;

class DisplayController extends BaseController
{
    protected $default_view = 'booking';

    public function createBooking(): void
    {
        Session::checkToken() or die('Token CSRF tidak valid');
        $app = Factory::getApplication();

        $routeId = $app->input->getInt('route_id', 0);
        $ticketClass = $app->input->getString('ticket_class', 'Ekonomi');

        $model = $this->getModel('Booking');
        $code = $model->createBooking([
            'route_id' => $routeId,
            'ticket_class' => $ticketClass,
            'dewasa_count' => $app->input->getInt('dewasa_count', 1),
            'anak_count' => $app->input->getInt('anak_count', 0),
            'bayi_count' => $app->input->getInt('bayi_count', 0),
            'include_vehicle' => $app->input->getInt('include_vehicle', 0) === 1,
            'vehicle_golongan' => $app->input->getString('vehicle_golongan', ''),
            'vehicle_load_type' => $app->input->getString('vehicle_load_type', 'Kosong'),
            'vehicle_plate_number' => $app->input->getString('vehicle_plate_number', ''),
            'passenger_name' => $app->input->getString('passenger_name', ''),
            'passenger_identity_no' => $app->input->getString('passenger_identity_no', ''),
            'passenger_whatsapp' => $app->input->getString('passenger_whatsapp', ''),
            'passenger_email' => $app->input->getString('passenger_email', ''),
        ]);

        $this->setRedirect(
            Route::_('index.php?option=com_donggalabahari&view=booking&checkout=' . urlencode($code), false)
        );
    }

    public function verifyQris(): void
    {
        Session::checkToken() or die('Token CSRF tidak valid');
        $app = Factory::getApplication();
        $code = $app->input->getString('booking_code', '');
        $ref = $app->input->getString('payment_reference', '');

        $model = $this->getModel('Booking');
        $model->verifyQrisAndSendConfirmation($code, $ref);

        $app->enqueueMessage('Pembayaran QRIS DANA terverifikasi. Konfirmasi & Kode Pemesanan dicatat (E-Tiket menyusul dari tim reseller).', 'message');
        $this->setRedirect(
            Route::_('index.php?option=com_donggalabahari&view=booking&checkout=' . urlencode($code), false)
        );
    }

    public function downloadEticket(): void
    {
        $app = Factory::getApplication();
        $code = $app->input->getString('booking_code', '');
        $wa = $app->input->getString('whatsapp', '');

        $model = $this->getModel('Booking');
        $booking = $model->lookupBooking($code, $wa);

        if (!$booking || $booking->reseller_status !== 'issued' || empty($booking->eticket_file_path)) {
            throw new \RuntimeException('E-Tiket resmi belum tersedia atau verifikasi WhatsApp tidak cocok.', 404);
        }

        $baseDir = realpath(JPATH_ROOT . '/media/com_donggalabahari/etickets');
        $safeFile = basename($booking->eticket_file_path);
        $fullPath = $baseDir ? realpath($baseDir . '/' . $safeFile) : false;

        if (!$baseDir || !$fullPath || strpos($fullPath, $baseDir . DIRECTORY_SEPARATOR) !== 0 || !is_file($fullPath)) {
            throw new \RuntimeException('Berkas E-Tiket tidak ditemukan.', 404);
        }

        header('Content-Type: application/octet-stream');
        header('Content-Disposition: attachment; filename="' . basename($booking->eticket_original_name ?: $safeFile) . '"');
        header('Content-Length: ' . filesize($fullPath));
        readfile($fullPath);
        $app->close();
    }
}
