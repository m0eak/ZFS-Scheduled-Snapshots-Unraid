let currentDatasets = [];

const monthlySelect = () => document.getElementById('config-day-monthly');
for (let i = 1; i <= 31; i++) {
    const option = document.createElement('option');
    option.value = i;
    option.textContent = ZSS_LOCALE === 'zh-CN' ? `${i} 号` : `${i}`;
    monthlySelect().appendChild(option);
}

document.getElementById('config-frequency').addEventListener('change', e => updateFieldVisibility(e.target.value));
document.getElementById('new-dataset-mount').addEventListener('change', e => {
    const mountpoint = document.getElementById('new-dataset-mountpoint');
    mountpoint.disabled = e.target.value === 'no';
    if (mountpoint.disabled) mountpoint.value = '';
    updateDefaultMountpointHint();
});
document.getElementById('new-dataset-parent').addEventListener('change', updateDefaultMountpointHint);
document.getElementById('new-dataset-child').addEventListener('input', updateDefaultMountpointHint);

function updateFieldVisibility(frequency) {
    const timeRow = document.getElementById('row-time');
    const dayRow = document.getElementById('row-day');
    const weeklySelect = document.getElementById('config-day-weekly');
    const monthlySelectEl = document.getElementById('config-day-monthly');
    const dayLabel = document.getElementById('label-day');
    timeRow.style.display = ['daily', 'weekly', 'monthly'].includes(frequency) ? 'grid' : 'none';
    dayRow.style.display = ['weekly', 'monthly'].includes(frequency) ? 'grid' : 'none';
    if (frequency === 'weekly') {
        dayLabel.textContent = t('datasets.fields.weekday', 'Weekday');
        weeklySelect.style.display = 'block';
        monthlySelectEl.style.display = 'none';
    } else if (frequency === 'monthly') {
        dayLabel.textContent = t('datasets.fields.day', 'Day');
        weeklySelect.style.display = 'none';
        monthlySelectEl.style.display = 'block';
    }
}

let createDatasetPending = false;

async function createDataset(button = null) {
    if (createDatasetPending) return;
    createDatasetPending = true;
    const restoreButton = zssSetButtonBusy(button, t('datasets.create.action', 'Create dataset'));
    const parent = document.getElementById('new-dataset-parent').value;
    const childInput = document.getElementById('new-dataset-child');
    const child = childInput.value.trim().replace(/^\/+|\/+$/g, '');
    const payload = {
        parent,
        child,
        mount: document.getElementById('new-dataset-mount').value,
        mountpoint: document.getElementById('new-dataset-mountpoint').value.trim(),
        atime: document.getElementById('new-dataset-atime').value,
        casesensitivity: document.getElementById('new-dataset-casesensitivity').value,
        compression: document.getElementById('new-dataset-compression').value,
        quota: document.getElementById('new-dataset-quota').value.trim(),
        quota_unit: document.getElementById('new-dataset-quota-unit').value,
    };
    try {
        if (!parent || !child) {
            zssToast({
                type: 'error',
                title: t('datasets.create.failed', 'Dataset creation failed'),
                message: t('datasets.create.name_required', 'Dataset name is required'),
            });
            return;
        }
        const confirmed = await zssConfirmAction({
            opener: button,
            title: t('datasets.create.title', 'Create dataset'),
            message: t('datasets.create.confirm', 'Create dataset {name}?', { name: `${parent}/${child}` }),
            detail: `${parent}/${child}`,
            confirmText: t('datasets.create.action', 'Create dataset'),
        });
        if (!confirmed) return;

        const result = await postJson('../api/dataset-create.php', payload);
        if (result.ok) {
            childInput.value = '';
            document.getElementById('new-dataset-mountpoint').value = '';
            document.getElementById('new-dataset-quota').value = '';
            updateDefaultMountpointHint();
            closeCreateDrawer();
            invalidateDatasetsCache();
            zssInvalidateDataCache();
            await loadDatasets();
            if (typeof window.refreshResourceTree === 'function') window.refreshResourceTree();
            zssToast({ type: 'success', title: t('datasets.create.success', 'Dataset created') });
        } else {
            zssToast({
                type: 'error',
                title: t('datasets.create.failed', 'Dataset creation failed'),
                message: result.error?.message || t('common.unknown_error', 'Unknown error'),
            });
        }
    } catch (error) {
        zssToast({ type: 'error', title: t('common.request_failed', 'Request failed'), message: error.message });
    } finally {
        restoreButton();
        createDatasetPending = false;
    }
}

function updateDatasetContext(datasets) {
    updateDatasetInventoryCount(datasets);
    const datasetCount = document.getElementById('ctx-dataset-count');
    const enabledCount = document.getElementById('ctx-enabled-count');
    const snapshotCount = document.getElementById('ctx-snapshot-count');
    if (!datasetCount || !enabledCount || !snapshotCount) return;
    datasetCount.textContent = datasets.length;
    enabledCount.textContent = datasets.filter(ds => ds.enabled).length;
    snapshotCount.textContent = datasets.reduce((sum, ds) => sum + (ds.snapshot_count || 0), 0);
}

function updateDatasetInventoryCount(datasets) {
    const el = document.getElementById('datasets-inventory-count');
    if (!el) return;
    const visible = datasets.length;
    const enabled = datasets.filter(ds => ds.enabled).length;
    const total = datasets.reduce((sum, ds) => sum + (ds.snapshot_count || 0), 0);
    el.textContent = t('datasets.inventory.count', '{visible} visible · {enabled} enabled · {total} snapshots', {
        visible,
        enabled,
        total,
    });
}

async function loadDatasets(options = {}) {
    // Paint the previous page's payload first so the table never flashes an
    // empty/Loading state, then replace it with the fresh response.
    const epochAtStart = zssCacheEpochValue();
    const cached = zssCacheGet('datasets');
    if (cached && cached.ok) {
        // Cached rows are read-only until the refresh confirms them: opening
        // the edit form from a stale payload could overwrite a schedule that
        // changed elsewhere in the meantime.
        renderDatasetsTable(cached, { stale: true });
    }

    const data = await fetchDatasetsShared();
    // A write may have invalidated the payloads while this request was in
    // flight. Its response can predate the write, so never paint or cache it.
    if (zssCacheEpochValue() !== epochAtStart) {
        return;
    }
    if (!data || !data.ok) {
        if (!(cached && cached.ok)) {
            if (!options.preserveDisplayed) {
                renderTableMessage('datasets-table', `${t('common.load_failed', 'Load failed')}: ${data?.error?.message || t('common.api_error', 'API error')}`, 6);
            }
        } else {
            zssNotifyStale(data?.error);
            zssMarkStale('datasets');
        }
        return;
    }

    zssMarkFresh('datasets');
    zssCacheSet('datasets', data);
    renderDatasetsTable(data);
    return data;
}

window.zssStaleRetryHandlers.datasets = () => zssStaleKeys.has('datasets')
    ? loadDatasets({ preserveDisplayed: true })
    : Promise.resolve();

// Complete payload identity: every field the table, the edit form, and the
// create-parent picker read. A partial key would misjudge "same rows" when a
// schedule changed (frequency, keep, readonly, retain_days) and then unlock
// the edit action while currentDatasets still holds the old schedule.
function datasetsPayloadKey(datasets) {
    return JSON.stringify(datasets);
}

let datasetsRenderState = { key: '', stale: false };

function unlockDatasetEditActions(tbody) {
    tbody.querySelectorAll('button[data-action="edit-dataset"][disabled]').forEach(button => {
        button.disabled = false;
        button.removeAttribute('aria-disabled');
    });
}

function renderDatasetsTable(payload, options = {}) {
    const datasets = (payload && payload.data) || [];
    const tbody = document.getElementById('datasets-table');
    const key = datasetsPayloadKey(datasets);

    // The stale paint disabled every edit action. An identical confirmed
    // payload only needs the lock lifted, not a full table rebuild.
    if (tbody && !options.stale && datasetsRenderState.stale && datasetsRenderState.key === key) {
        currentDatasets = datasets;
        unlockDatasetEditActions(tbody);
        datasetsRenderState.stale = false;
        return;
    }

    currentDatasets = datasets;
    updateDatasetContext(currentDatasets);
    updateCreateParentOptions(currentDatasets);
    tbody.innerHTML = '';
    datasetsRenderState = { key, stale: !!options.stale };
    if (currentDatasets.length === 0) {
        renderTableMessage('datasets-table', t('datasets.empty', 'No datasets'), 6);
        return;
    }
    currentDatasets.forEach(ds => {
        const row = document.createElement('tr');
        const roBadge = ds.readonly
            ? `<span class="zss-badge zss-badge-info" title="${escapeHtml(t('datasets.fields.readonly', 'Automatically protect new scheduled snapshots'))}">${escapeHtml(t('datasets.readonly_short', 'RO'))}</span>`
            : '';
        const scheduleDetail = ds.enabled ? escapeHtml(frequencyLabel(ds.frequency)) : '&mdash;';
        const retainDays = Number(ds.retain_days);
        const retainSub = Number.isFinite(retainDays) && retainDays > 0
            ? `<span class="zss-retention-sub">&middot; ${renderReadonlyWindow(ds)}</span>`
            : '';
        const lastSnapSub = ds.latest_snapshot_at
            ? `<span class="zss-cell-sub" title="${escapeHtml(formatTimestamp(ds.latest_snapshot_at))}">&nbsp;&middot; ${escapeHtml(typeof formatRelativeTime === 'function' ? formatRelativeTime(ds.latest_snapshot_at) : formatTimestamp(ds.latest_snapshot_at))}</span>`
            : '';
        row.innerHTML = `
            <td><span class="zss-cell-stack"><a class="zss-dataset-link" href="${withLang(`snapshots.php?dataset=${encodeURIComponent(ds.name)}`)}">${escapeHtml(ds.name)}</a>${roBadge}</span></td>
            <td><span class="zss-cell-stack"><span class="zss-badge ${ds.enabled ? 'zss-badge-success' : 'zss-badge-muted'}">${escapeHtml(ds.enabled ? t('common.enabled', 'Enabled') : t('common.disabled', 'Disabled'))}</span><span class="zss-cell-sub">${scheduleDetail}</span></span></td>
            <td><span class="zss-cell-stack">${renderKeepGauge(ds)}${retainSub}</span></td>
            <td>${renderHeldBadge(Number(ds.held_snapshot_count) || 0)}</td>
            <td class="zss-num-col"><span class="zss-num">${escapeHtml(ds.snapshot_count ?? 0)}</span>${lastSnapSub}</td>
            <td><div class="zss-action-row"><button type="button" class="zss-btn zss-btn-secondary zss-btn-small" data-action="edit-dataset" data-name="${escapeHtml(JSON.stringify(ds.name))}" aria-label="${escapeHtml(`${t('datasets.actions.edit_schedule', 'Edit scheduled snapshots')}: ${ds.name}`)}"${options.stale ? ' disabled aria-disabled="true"' : ''}>${escapeHtml(t('common.edit', 'Edit'))}</button></div></td>
        `;
        tbody.appendChild(row);
    });
}

function renderKeepGauge(ds) {
    const keep = Number(ds.keep);
    const count = Number(ds.snapshot_count) || 0;

    // No retention quota configured (or invalid): fall back to a plain count.
    if (!Number.isFinite(keep) || keep <= 0) {
        return `<span class="zss-keep-count">${escapeHtml(String(count))}</span>`;
    }

    const percent = Math.min(100, Math.round((count / keep) * 100));
    const tier = count > keep ? 'high' : percent >= 80 ? 'mid' : 'ok';
    return `
        <span class="zss-keep-gauge">
            <span class="zss-bar"><span class="zss-bar-fill ${tier}" style="width:${percent}%"></span></span>
            <span class="zss-keep-count" title="${escapeHtml(`${percent}%`)}">${escapeHtml(t('datasets.keep_gauge.of', '{count} / {keep}', { count, keep }))}</span>
        </span>
    `;
}

function renderReadonlyWindow(ds) {
    const days = Number(ds.retain_days);
    return escapeHtml(
        Number.isFinite(days) && days > 0
            ? t('datasets.readonly_window.days', '{days} days', { days })
            : t('datasets.readonly_window.off', 'Off')
    );
}

function renderHeldBadge(heldCount) {
    const label = t('snapshots.context.protected', 'Protected');
    return heldCount > 0
        ? `<span class="zss-held-badge">${escapeHtml(label)} ${escapeHtml(String(heldCount))}</span>`
        : '<span class="zss-muted-dash">&mdash;</span>';
}

function updateCreateParentOptions(datasets) {
    const select = document.getElementById('new-dataset-parent');
    const previous = select.value;
    select.innerHTML = '';
    const rootDatasets = datasets.filter(ds => (!ds.type || ds.type === 'filesystem') && ds.is_root);
    rootDatasets.forEach(ds => {
        const option = document.createElement('option');
        option.value = ds.name;
        option.textContent = ds.name;
        select.appendChild(option);
    });
    if (previous && rootDatasets.some(ds => ds.name === previous)) select.value = previous;
    updateDefaultMountpointHint();
}

function updateDefaultMountpointHint() {
    const hint = document.getElementById('new-dataset-default-mountpoint');
    const mount = document.getElementById('new-dataset-mount').value;
    const parent = document.getElementById('new-dataset-parent').value;
    const child = document.getElementById('new-dataset-child').value.trim().replace(/^\/+|\/+$/g, '');
    if (mount === 'no') { hint.textContent = t('datasets.create.mountpoint_none', 'Mountpoint will be disabled.'); return; }
    if (!parent) { hint.textContent = t('datasets.create.mountpoint_default_empty', 'Leave empty to use the ZFS default mountpoint.'); return; }
    hint.textContent = t('datasets.create.mountpoint_default', 'Leave empty for default: /mnt/{path}', { path: `${parent}${child ? `/${child}` : '/<child>'}` });
}

let createDrawerTrigger = null;

function openCreateDrawer(opener = null) {
    const drawer = document.getElementById('create-dataset-drawer');
    if (!drawer) return;
    createDrawerTrigger = opener || document.activeElement;
    drawer.hidden = false;
    drawer.classList.add('is-open');
    const childInput = document.getElementById('new-dataset-child');
    if (childInput && typeof childInput.focus === 'function') {
        childInput.focus();
    }
}

function closeCreateDrawer() {
    const drawer = document.getElementById('create-dataset-drawer');
    if (!drawer || drawer.hidden) return;
    drawer.classList.remove('is-open');
    drawer.hidden = true;
    const trigger = createDrawerTrigger;
    createDrawerTrigger = null;
    if (trigger && typeof trigger.focus === 'function') {
        try { trigger.focus(); } catch (error) {}
    }
}

const createDrawerEl = document.getElementById('create-dataset-drawer');
if (createDrawerEl) {
    createDrawerEl.addEventListener('click', event => {
        if (event.target === createDrawerEl || (event.target && typeof event.target.closest === 'function' && event.target.closest('[data-zss-drawer-close]'))) {
            closeCreateDrawer();
        }
    });
}

document.addEventListener('keydown', event => {
    const drawer = document.getElementById('create-dataset-drawer');
    if (!drawer || drawer.hidden || !drawer.classList.contains('is-open')) return;
    if (event.key === 'Escape') {
        closeCreateDrawer();
        return;
    }
    if (event.key !== 'Tab') return;
    const focusable = Array.from(drawer.querySelectorAll('button, input, select, textarea, a[href], summary, [tabindex]:not([tabindex="-1"])'))
        .filter(element => !element.disabled
            && element.getAttribute('type') !== 'hidden'
            && (!element.getClientRects || element.getClientRects().length > 0));
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && (document.activeElement === first || !drawer.contains(document.activeElement))) {
        event.preventDefault();
        last.focus();
    } else if (!event.shiftKey && (document.activeElement === last || !drawer.contains(document.activeElement))) {
        event.preventDefault();
        first.focus();
    }
});

let editModalTrigger = null;
let editModalSession = null;

function openEdit(name) {
    const ds = currentDatasets.find(d => d.name === name);
    if (!ds) return;
    editModalSession = {};
    editModalTrigger = document.activeElement;
    document.getElementById('dataset-name').value = ds.name;
    const datasetLabel = document.getElementById('edit-modal-dataset-label');
    if (datasetLabel) datasetLabel.textContent = ds.name;
    document.getElementById('config-enabled').checked = !!ds.enabled;
    document.getElementById('config-frequency').value = ds.frequency;
    document.getElementById('config-keep').value = ds.keep;
    document.getElementById('config-time').value = ds.time || '00:00';
    document.getElementById('config-day-weekly').value = ds.day || 1;
    document.getElementById('config-day-monthly').value = ds.day || 1;
    document.getElementById('config-readonly').checked = !!ds.readonly;
    document.getElementById('config-retain-days').value = ds.retain_days;
    updateFieldVisibility(ds.frequency);
    document.getElementById('edit-modal').style.display = 'flex';
    const firstControl = document.getElementById('config-enabled');
    if (firstControl && typeof firstControl.focus === 'function') firstControl.focus();
}
function closeModal() {
    document.getElementById('edit-modal').style.display = 'none';
    editModalSession = null;
    const trigger = editModalTrigger;
    editModalTrigger = null;
    if (trigger && typeof trigger.focus === 'function') {
        try { trigger.focus(); } catch (error) {}
    }
}
window.addEventListener('click', event => { if (event.target === document.getElementById('edit-modal')) closeModal(); });
document.addEventListener('keydown', event => {
    const modal = document.getElementById('edit-modal');
    if (!modal || modal.style.display !== 'flex') return;
    if (event.key === 'Escape') {
        closeModal();
        return;
    }
    if (event.key !== 'Tab') return;
    const focusable = Array.from(modal.querySelectorAll('button, input, select, textarea, a[href], [tabindex]:not([tabindex="-1"])'))
        .filter(element => !element.disabled
            && element.getAttribute('type') !== 'hidden'
            && (!element.getClientRects || element.getClientRects().length > 0));
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && (document.activeElement === first || !modal.contains(document.activeElement))) {
        event.preventDefault();
        last.focus();
    } else if (!event.shiftKey && (document.activeElement === last || !modal.contains(document.activeElement))) {
        event.preventDefault();
        first.focus();
    }
});

let saveConfigPending = false;

function validateScheduleConfig(name, frequency, keep, time, day, retainDays) {
    if (!name.trim()) return t('datasets.validation.name', 'Enter a dataset name.');
    if (!['5min', '15min', 'hourly', 'daily', 'weekly', 'monthly'].includes(frequency)) {
        return t('datasets.validation.frequency', 'Choose a valid snapshot frequency.');
    }
    if (!/^\d+$/.test(keep.trim()) || Number(keep) < 1) {
        return t('datasets.validation.keep', 'Keep must be a whole number of at least 1.');
    }
    if (!/^\d+$/.test(retainDays.trim()) || Number(retainDays) < 0) {
        return t('datasets.validation.retain_days', 'Protection days must be a whole number of 0 or more.');
    }
    if (['daily', 'weekly', 'monthly'].includes(frequency)
        && !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) {
        return t('datasets.validation.time', 'Enter a valid time in HH:MM format.');
    }
    if (frequency === 'weekly' && (!/^\d+$/.test(day) || Number(day) < 1 || Number(day) > 7)) {
        return t('datasets.validation.weekly_day', 'Choose a weekday from 1 to 7.');
    }
    if (frequency === 'monthly' && (!/^\d+$/.test(day) || Number(day) < 1 || Number(day) > 31)) {
        return t('datasets.validation.monthly_day', 'Choose a day from 1 to 31.');
    }
    return '';
}

async function saveConfig(button = null) {
    if (saveConfigPending) return;
    const name = document.getElementById('dataset-name').value;
    const frequency = document.getElementById('config-frequency').value;
    const keep = document.getElementById('config-keep').value;
    const time = document.getElementById('config-time').value;
    const day = frequency === 'weekly' ? document.getElementById('config-day-weekly').value : frequency === 'monthly' ? document.getElementById('config-day-monthly').value : '1';
    const retainDays = document.getElementById('config-retain-days').value;
    const validationError = validateScheduleConfig(name, frequency, keep, time, day, retainDays);
    if (validationError) {
        zssToast({ type: 'error', title: t('datasets.save_failed', 'Save failed'), message: validationError });
        return;
    }

    saveConfigPending = true;
    const restoreButton = zssSetButtonBusy(button, t('common.loading', 'Loading...'));
    const payload = {
        enabled: document.getElementById('config-enabled').checked,
        frequency,
        keep: Number(keep),
        time,
        day: Number(day),
        readonly: document.getElementById('config-readonly').checked,
        retain_days: Number(retainDays),
    };
    try {
        const payloadWithName = { name, ...payload };
        const editSession = editModalSession;
        const result = await postJson('../api/dataset-update.php', payloadWithName);
        if (result.ok) {
            if (editSession && editModalSession === editSession) closeModal();
            invalidateDatasetsCache();
            zssInvalidateDataCache();
            await loadDatasets();
            if (typeof window.refreshResourceTree === 'function') window.refreshResourceTree();
            zssToast({ type: 'success', title: t('datasets.save_success', 'Saved successfully') });
        } else {
            zssToast({
                type: 'error',
                title: t('datasets.save_failed', 'Save failed'),
                message: result.error?.message || t('common.unknown_error', 'Unknown error'),
            });
        }
    } catch (error) {
        zssToast({ type: 'error', title: t('common.request_failed', 'Request failed'), message: error.message });
    } finally {
        restoreButton();
        saveConfigPending = false;
    }
}

document.addEventListener('DOMContentLoaded', loadDatasets);

// Delegated handler for the edit button in each dataset row; mirrors the
// snapshots timeline pattern (JSON-encoded names in data attributes, see
// renderSnapshotActions) instead of inline JSON onclick handlers.
document.getElementById('datasets-table').addEventListener('click', function(event) {
    const button = event.target.closest('button[data-action="edit-dataset"][data-name]');
    if (!button) {
        return;
    }

    let name = '';
    try {
        name = JSON.parse(button.dataset.name || '""');
    } catch (error) {
        name = '';
    }

    if (!name) {
        zssToast({
            type: 'error',
            title: t('common.request_failed', 'Request failed'),
            message: t('datasets.invalid_action_name', 'Invalid dataset name'),
        });
        return;
    }

    openEdit(name);
});
