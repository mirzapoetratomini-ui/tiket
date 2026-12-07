<?php
namespace DonggalaBahari\Module\Jadwal\Site\Dispatcher;

defined('_JEXEC') or die;

use Joomla\CMS\Dispatcher\AbstractModuleDispatcher;
use Joomla\CMS\Factory;
use Joomla\Database\DatabaseInterface;

class Dispatcher extends AbstractModuleDispatcher
{
    protected function getLayoutData(): array
    {
        $data = parent::getLayoutData();
        $db = Factory::getContainer()->get(DatabaseInterface::class);
        $query = $db->getQuery(true)
            ->select('*')
            ->from($db->quoteName('#__dbe_schedules'))
            ->where($db->quoteName('is_active') . ' = 1')
            ->order($db->quoteName('departure_date') . ' ASC');
        $db->setQuery($query, 0, 6);
        $data['schedules'] = $db->loadObjectList() ?: [];
        return $data;
    }
}
