<?php
$nextCurrentPage = 'logs';
require __DIR__ . '/i18n.php';
$nextPageTitle = zss_t('logs.title');
$nextPageDescription = zss_t('logs.description');
$nextPageScript = 'assets/js/logs.js';
$nextTopbarActionsHtml = '<select id="log-level" class="zss-select" aria-label="' . htmlspecialchars(zss_t('table.level')) . '">'
    . '<option value="all">' . htmlspecialchars(zss_t('logs.level.all')) . '</option>'
    . '<option value="INFO">INFO</option>'
    . '<option value="ERROR">ERROR</option>'
    . '</select>'
    . '<button class="zss-btn zss-btn-secondary" type="button" onclick="loadLogs()">' . htmlspecialchars(zss_t('common.refresh')) . '</button>'
    . '<button class="zss-btn zss-btn-danger" type="button" onclick="clearLogs(this)">' . htmlspecialchars(zss_t('logs.clear')) . '</button>';
require __DIR__ . '/layout/shell.php';
?>

<section class="zss-panel" data-zss-entrance="0">
    <div class="zss-panel-header zss-panel-header--inventory">
        <div class="zss-panel-header-main">
            <h2><?php echo htmlspecialchars(zss_t('logs.inventory.title')); ?></h2>
        </div>
        <span class="zss-panel-count" id="logs-inventory-count">&mdash;</span>
    </div>
    <div class="zss-log-status-bar">
        <div class="zss-status-row" id="log-status" role="status" aria-live="polite"></div>
    </div>
    <div class="zss-table-wrap zss-log-table-wrap">
        <table class="zss-table zss-log-table">
            <thead>
                <tr>
                    <th><?php echo htmlspecialchars(zss_t('table.created_at')); ?></th>
                    <th><?php echo htmlspecialchars(zss_t('table.level')); ?></th>
                    <th><?php echo htmlspecialchars(zss_t('table.message')); ?></th>
                </tr>
            </thead>
            <tbody id="logs-table">
                <tr><td colspan="3" class="zss-table-message"><?php echo htmlspecialchars(zss_t('common.loading')); ?></td></tr>
            </tbody>
        </table>
    </div>
</section>

<?php require __DIR__ . '/layout/footer.php'; ?>
