<?php
namespace DonggalaBahari\Component\DonggalaBahari\Site\View\Booking;

defined('_JEXEC') or die;

use Joomla\CMS\Factory;
use Joomla\CMS\MVC\View\HtmlView as BaseHtmlView;

class HtmlView extends BaseHtmlView
{
    public ?object $settings = null;
    public array $schedules = [];
    public ?object $checkoutBooking = null;
    public ?object $lookupResult = null;

    public function display($tpl = null): void
    {
        $app = Factory::getApplication();
        $model = $this->getModel();

        $this->settings = $model->getSettings();
        $this->schedules = $model->getActiveSchedules();

        $checkoutCode = $app->input->getString('checkout', '');
        if ($checkoutCode !== '') {
            $this->checkoutBooking = $model->getBookingByCode($checkoutCode);
        }

        $lookupCode = $app->input->getString('lookup_code', '');
        $lookupWa = $app->input->getString('lookup_wa', '');
        if ($lookupCode !== '' && $lookupWa !== '') {
            $this->lookupResult = $model->lookupBooking($lookupCode, $lookupWa);
        }

        parent::display($tpl);
    }
}
