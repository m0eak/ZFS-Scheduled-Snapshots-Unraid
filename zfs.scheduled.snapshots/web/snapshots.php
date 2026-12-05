<?php
$nextCurrentPage = 'snapshots';
require __DIR__ . '/i18n.php';
require_once __DIR__ . '/layout/icons.php';
$dataset = $_GET['dataset'] ?? '';
$nextPageScript = 'assets/js/snapshots.js';

if ($dataset) {
    $nextPageTitle = $dataset;
    $nextPageTitleHtml = '<span id="snapshots-dataset-name">' . htmlspecialchars($dataset) . '</span>';
    $nextPageTitleBadgeHtml = '<span class="zss-badge zss-badge-muted" id="snapshots-dataset-status">' . htmlspecialchars(zss_t('common.loading')) . '</span>';
    $nextPageSubtitleHtml = '<span class="zss-dataset-crumb" id="snapshots-dataset-crumb"></span>';
    $nextTopbarActionsHtml = '<select id="snapshot-dataset-select" class="zss-select" aria-label="' . htmlspecialchars(zss_t('snapshots.selector_label')) . '">'
        . '<option value="">' . htmlspecialchars(zss_t('snapshots.selector_all')) . '</option>'
        . '</select>'
        . '<button class="zss-btn zss-btn-primary" type="button" onclick="createSnapshot(this)">'
        . zss_next_icon('plus') . htmlspecialchars(zss_t('snapshots.create'))
        . '</button>';
} else {
    $nextPageTitle = zss_t('snapshots.title');
    $nextPageDescription = zss_t('snapshots.select_dataset');
    $nextTopbarActionsHtml = '<select id="snapshot-dataset-select" class="zss-select" aria-label="' . htmlspecialchars(zss_t('snapshots.selector_label')) . '">'
        . '<option value="">' . htmlspecialchars(zss_t('snapshots.selector_placeholder')) . '</option>'
        . '</select>';
}

require __DIR__ . '/layout/shell.php';
?>

<?php if ($dataset): ?>
    <section class="zss-context-strip zss-context-strip--snapshot" data-zss-entrance="0" aria-label="<?php echo htmlspecialchars(zss_t('snapshots.current_dataset')); ?>">
        <div class="zss-context-stat">
            <span><?php echo htmlspecialchars(zss_t('snapshots.context.retention')); ?></span>
            <strong id="snapshots-retention">-</strong>
        </div>
        <div class="zss-context-stat">
            <span><?php echo htmlspecialchars(zss_t('snapshots.context.protected')); ?></span>
            <strong id="snapshots-protected-count">-</strong>
        </div>
    </section>

    <section class="zss-panel" id="activity-panel" data-zss-entrance="1" hidden>
        <div class="zss-panel-header">
            <div class="zss-panel-header-main">
                <h2><?php echo htmlspecialchars(zss_t('snapshots.activity.title')); ?></h2>
            </div>
            <span class="zss-activity-legend" id="activity-legend"></span>
        </div>
        <div class="zss-activity-panel-body">
            <div class="zss-activity-strip" id="activity-strip"></div>
            <div class="zss-activity-axis"><span id="activity-axis-start"></span><span id="activity-axis-end"></span></div>
        </div>
    </section>

    <section class="zss-panel" data-zss-entrance="2">
        <div class="zss-panel-header zss-panel-header--inventory">
            <div class="zss-panel-header-main">
                <h2><?php echo htmlspecialchars(zss_t('snapshots.inventory.title')); ?></h2>
                <p class="zss-panel-caption"><?php echo htmlspecialchars(zss_t('snapshots.all_snapshots_notice')); ?></p>
            </div>
            <span class="zss-panel-count" id="snapshots-inventory-count">&mdash;</span>
        </div>
        <div class="zss-timeline-wrap">
            <div id="snapshots-timeline" class="zss-timeline">
                <p class="zss-timeline-message"><?php echo htmlspecialchars(zss_t('common.loading')); ?></p>
            </div>
        </div>
    </section>
<?php else: ?>
    <section class="zss-panel" data-zss-entrance="0">
        <div class="zss-panel-header zss-panel-header--inventory">
            <div class="zss-panel-header-main">
                <h2><?php echo htmlspecialchars(zss_t('overview.dataset_status')); ?></h2>
                <p class="zss-panel-caption"><?php echo htmlspecialchars(zss_t('snapshots.no_dataset_hint')); ?></p>
            </div>
        </div>
        <div class="zss-table-wrap">
            <table class="zss-table">
                <thead>
                    <tr id="snapshots-table-head"></tr>
                </thead>
                <tbody id="snapshots-table">
                    <tr><td class="zss-table-message"><?php echo htmlspecialchars(zss_t('common.loading')); ?></td></tr>
                </tbody>
            </table>
        </div>
    </section>
<?php endif; ?>

<script>
const dataset = <?php echo json_encode($dataset); ?>;
</script>

<?php require __DIR__ . '/layout/footer.php'; ?>
