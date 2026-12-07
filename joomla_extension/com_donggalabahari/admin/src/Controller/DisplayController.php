<?php
namespace DonggalaBahari\Component\DonggalaBahari\Administrator\Controller;

defined('_JEXEC') or die;

use Joomla\CMS\Factory;
use Joomla\CMS\MVC\Controller\BaseController;
use Joomla\CMS\Router\Route;
use Joomla\CMS\Session\Session;

class DisplayController extends BaseController
{
    protected $default_view = 'bookings';

    private function assertAdminPermission(): void
    {
        $user = Factory::getApplication()->getIdentity();
        if (!$user || !$user->authorise('core.manage', 'com_donggalabahari')) {
            throw new \RuntimeException('Akses ditolak. Diperlukan hak akses Administrator.', 403);
        }
    }

    public function verifyPayment(): void
    {
        Session::checkToken() or die('Token CSRF tidak valid');
        $this->assertAdminPermission();

        $app = Factory::getApplication();
        $bookingId = $app->input->getInt('booking_id', 0);
        $model = $this->getModel('Bookings');
        $model->verifyPaymentAndLogCash($bookingId);

        $app->enqueueMessage('Pembayaran QRIS DANA terverifikasi dan tercatat ke buku kas.', 'message');
        $this->setRedirect(Route::_('index.php?option=com_donggalabahari&view=bookings', false));
    }

    public function uploadEticket(): void
    {
        Session::checkToken() or die('Token CSRF tidak valid');
        $this->assertAdminPermission();

        $app = Factory::getApplication();
        $bookingId = $app->input->getInt('booking_id', 0);
        $resellerCode = $app->input->getString('reseller_booking_code', '');
        $seatNumber = $app->input->getString('seat_cabin_number', '');
        $file = $app->input->files->get('eticket_file', null, 'array');

        $model = $this->getModel('Bookings');
        $model->issueResellerEticket($bookingId, $resellerCode, $seatNumber, $file);

        $app->enqueueMessage('E-Tiket resmi reseller berhasil diterbitkan.', 'message');
        $this->setRedirect(Route::_('index.php?option=com_donggalabahari&view=bookings', false));
    }

    public function addCashEntry(): void
    {
        Session::checkToken() or die('Token CSRF tidak valid');
        $this->assertAdminPermission();

        $app = Factory::getApplication();
        $model = $this->getModel('Bookings');
        $model->addCashEntry(
            $app->input->getString('entry_date', date('Y-m-d')),
            $app->input->getWord('entry_type', 'expense'),
            $app->input->getString('category', 'Operasional'),
            $app->input->getString('description', ''),
            $app->input->getInt('amount', 0)
        );

        $app->enqueueMessage('Transaksi kas usaha berhasil dicatat.', 'message');
        $this->setRedirect(Route::_('index.php?option=com_donggalabahari&view=bookings&tab=cashbook', false));
    }

    public function saveSettings(): void
    {
        Session::checkToken() or die('Token CSRF tidak valid');
        $this->assertAdminPermission();

        $app = Factory::getApplication();
        $model = $this->getModel('Bookings');
        $model->saveLockedSettings([
            'app_name' => $app->input->getString('app_name', 'Donggala Bahari Express'),
            'tagline' => $app->input->getString('tagline', ''),
            'operational_region' => $app->input->getString('operational_region', ''),
            'owner_name' => $app->input->getString('owner_name', 'Mohamad Rinaldi'),
            'admin_whatsapp' => $app->input->getString('admin_whatsapp', '6285299203889'),
            'admin_whatsapp_display' => $app->input->getString('admin_whatsapp_display', '085299203889'),
            'qris_merchant_name' => $app->input->getString('qris_merchant_name', ''),
            'qris_dana_number' => $app->input->getString('qris_dana_number', ''),
            'qris_nmid' => $app->input->getString('qris_nmid', ''),
        ]);

        $app->enqueueMessage('Identitas aplikasi & QRIS DANA diperbarui.', 'message');
        $this->setRedirect(Route::_('index.php?option=com_donggalabahari&view=bookings&tab=settings', false));
    }

    public function syncSources(): void
    {
        Session::checkToken() or die('Token CSRF tidak valid');
        $this->assertAdminPermission();

        $app = Factory::getApplication();
        $model = $this->getModel('Bookings');
        $summary = $model->syncDluAndDarmawisata();

        $app->enqueueMessage($summary, 'message');
        $this->setRedirect(Route::_('index.php?option=com_donggalabahari&view=bookings&tab=schedules', false));
    }
}
