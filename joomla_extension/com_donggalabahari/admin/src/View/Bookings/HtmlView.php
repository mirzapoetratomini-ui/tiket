<?php
namespace DonggalaBahari\Component\DonggalaBahari\Administrator\View\Bookings;

defined('_JEXEC') or die;

use Joomla\CMS\MVC\View\HtmlView as BaseHtmlView;
use Joomla\CMS\Toolbar\ToolbarHelper;

class HtmlView extends BaseHtmlView
{
    public array $bookings = [];
    public array $schedules = [];
    public array $cashLedger = [];
    public array $cashSummary = [];
    public ?object $settings = null;

    public function display($tpl = null): void
    {
        ToolbarHelper::title('Donggala Bahari Express — Panel Reseller & Kas Usaha', 'ship');

        $model = $this->getModel();
        $this->bookings = $model->getBookings();
        $this->schedules = $model->getSchedules();
        $this->cashLedger = $model->getCashLedger();
        $this->cashSummary = $model->getCashSummary();
        $this->settings = $model->getSettings();

        parent::display($tpl);
    }
}
