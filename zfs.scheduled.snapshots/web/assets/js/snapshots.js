function snapshotOriginLabel(origin) {
    if (origin === 'autosnap') {
        return t('snapshots.origin_autosnap', 'Auto');
    }

    if (origin === 'plugin_manual') {
        return t('snapshots.origin_plugin_manual', 'Plugin manual');
    }

    return t('snapshots.origin_external', 'External');
}

function renderOriginTag(origin) {
    const modifier = origin === 'autosnap' ? 'is-auto' : origin === 'plugin_manual' ? 'is-manual' : '';
    return `<span class="zss-origin-tag ${modifier}">${escapeHtml(snapshotOriginLabel(origin))}</span>`;
}

function renderHoldTagChips(snap) {
    const holdTags = Array.isArray(snap.hold_tags) ? snap.hold_tags : [];
    if (holdTags.length === 0) {
        return '<span class="zss-hold-cell" aria-hidden="true"></span>';
    }

    if (holdTags.length === 1) {
        return `<span class="zss-hold-cell"><span class="zss-hold-tag" title="${escapeHtml(t('common.protected', 'Protected'))}">${escapeHtml(holdTags[0])}</span></span>`;
    }

    return `<span class="zss-hold-cell"><span class="zss-hold-tag" title="${escapeHtml(holdTags.join(', '))}">${escapeHtml(t('common.protected', 'Protected'))} ×${holdTags.length}</span></span>`;
}

function zssMoreIconSvg() {
    return '<svg class="zss-svg-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="5" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.5" fill="currentColor" stroke="none"/></svg>';
}

function renderSnapshotActions(snap, options = {}) {
    const actions = snap.actions || {};
    const encodedName = escapeHtml(JSON.stringify(snap.name));
    const escapedOrigin = escapeHtml(snap.origin || 'external');
    const escapedHoldTags = escapeHtml(JSON.stringify(snap.hold_tags || []));
    // A cached payload has not been confirmed against the live dataset yet:
    // delete / rollback / hold must stay inert until the refresh lands,
    // otherwise the operator acts on a snapshot list that may already be gone.
    const disabledAttr = options.stale ? ' disabled aria-disabled="true"' : '';
    let primaryButton = '';
    const menuItems = [];

    if (snap.operable === false) {
        return `<div class="zss-event-actions"><span class="zss-badge zss-badge-muted">${escapeHtml(t('snapshots.read_only_external', 'Read only'))}</span></div>`;
    }

    if (actions.release) {
        primaryButton = `<button type="button" class="zss-btn zss-btn-secondary zss-btn-small" data-action="release" data-name="${encodedName}" data-hold-tags="${escapedHoldTags}"${disabledAttr}>${escapeHtml(t('snapshots.release', 'Release hold'))}</button>`;
        if (actions.hold) {
            menuItems.push(`<button type="button" class="zss-menu-item" data-action="hold" data-name="${encodedName}"${disabledAttr}>${escapeHtml(t('snapshots.hold', 'Set read-only'))}</button>`);
        }
    } else if (actions.hold) {
        primaryButton = `<button type="button" class="zss-btn zss-btn-secondary zss-btn-small" data-action="hold" data-name="${encodedName}"${disabledAttr}>${escapeHtml(t('snapshots.hold', 'Set read-only'))}</button>`;
    }

    const destructiveItems = [];
    if (actions.rollback) {
        destructiveItems.push(`<button type="button" class="zss-menu-item zss-menu-item--warning" data-action="rollback" data-name="${encodedName}"${disabledAttr}>${escapeHtml(t('snapshots.rollback', 'Rollback'))}</button>`);
    }
    if (actions.delete) {
        destructiveItems.push(`<button type="button" class="zss-menu-item zss-menu-item--danger" data-action="delete" data-name="${encodedName}" data-origin="${escapedOrigin}"${disabledAttr}>${escapeHtml(t('common.delete', 'Delete'))}</button>`);
    }

    if (!primaryButton && menuItems.length === 0 && destructiveItems.length === 0) {
        return `<div class="zss-event-actions"><span class="zss-badge zss-badge-muted">${escapeHtml(t('common.none', 'None'))}</span></div>`;
    }

    const moreLabel = escapeHtml(t('snapshots.actions.more', 'More actions'));
    const hasMenu = menuItems.length > 0 || destructiveItems.length > 0;
    let html = '<div class="zss-action-row zss-risk-actions zss-event-actions">';
    if (primaryButton) {
        html += `<span class="zss-action-tier" role="group" aria-label="${escapeHtml(t('snapshots.actions.safe', 'Safe actions'))}">${primaryButton}</span>`;
    }
    if (hasMenu) {
        html += `<span class="zss-action-tier zss-tier-destructive" role="group" aria-label="${escapeHtml(t('snapshots.actions.destructive', 'Destructive actions'))}">`;
        html += `<details class="zss-action-menu">`;
        html += `<summary class="zss-btn zss-btn-secondary zss-btn-small zss-menu-trigger" aria-label="${moreLabel}" title="${moreLabel}">${zssMoreIconSvg()}</summary>`;
        html += `<div class="zss-menu-popover">${menuItems.join('')}${destructiveItems.join('')}</div>`;
        html += `</details></span>`;
    }
    html += '</div>';
    return html;
}

function renderDatasetListHead() {
    const head = document.getElementById('snapshots-table-head');
    if (head) {
        head.innerHTML = `
            <th>${escapeHtml(t('table.dataset', 'Dataset'))}</th>
            <th>${escapeHtml(t('table.snapshot_count', 'Snapshots'))}</th>
            <th>${escapeHtml(t('table.status', 'Status'))}</th>
            <th>${escapeHtml(t('table.actions', 'Actions'))}</th>
        `;
    }
}

function renderSnapshotListHead() {
    const head = document.getElementById('snapshots-table-head');
    if (head) {
        head.innerHTML = `
            <th>${escapeHtml(t('table.snapshot_name', 'Snapshot Name'))}</th>
            <th>${escapeHtml(t('snapshots.source', 'Source'))}</th>
            <th>${escapeHtml(t('table.created_at', 'Created At'))}</th>
            <th>${escapeHtml(t('common.protected', 'Protected'))}</th>
            <th>${escapeHtml(t('table.actions', 'Actions'))}</th>
        `;
    }
}

async function loadDatasetList(options = {}) {
    renderDatasetListHead();
    // The dataset list is the same payload the Overview and Datasets pages
    // cache, so entering Snapshots without a ?dataset= can paint it instantly
    // instead of waiting for a fresh datasets.php round trip.
    const epochAtStart = zssCacheEpochValue();
    const cached = zssCacheGet('datasets');
    if (cached && cached.ok) {
        renderDatasetList(cached);
    }

    const data = await fetchDatasetsShared();
    // A write may have invalidated the payloads while this request was in
    // flight; its response can predate the write, so never paint or cache it.
    if (zssCacheEpochValue() !== epochAtStart) {
        return;
    }
    if (!data || !data.ok) {
        if (!(cached && cached.ok)) {
            if (!options.preserveDisplayed) {
                renderTableMessage('snapshots-table', `${t('common.load_failed', 'Load failed')}: ${data?.error?.message || t('common.unknown_error', 'Unknown error')}`, 4);
            }
        } else {
            zssNotifyStale(data?.error);
            zssMarkStale('datasets');
        }
        return;
    }

    zssMarkFresh('datasets');
    zssCacheSet('datasets', data);
    renderDatasetList(data);
    return data;
}

function renderDatasetList(payload) {
    const datasets = (payload && payload.data) || [];
    const tbody = document.getElementById('snapshots-table');
    if (!tbody) return;

    tbody.innerHTML = '';

    if (datasets.length === 0) {
        renderTableMessage('snapshots-table', t('snapshots.dataset_empty', 'No datasets'), 4);
        return;
    }

    datasets.forEach(ds => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td><a class="zss-dataset-link" href="${withLang(`snapshots.php?dataset=${encodeURIComponent(ds.name)}`)}">${escapeHtml(ds.name)}</a></td>
            <td class="zss-num">${escapeHtml(ds.snapshot_count ?? 0)}</td>
            <td><span class="zss-badge ${ds.enabled ? 'zss-badge-success' : 'zss-badge-muted'}">${escapeHtml(ds.enabled ? t('common.enabled', 'Enabled') : t('common.disabled', 'Disabled'))}</span></td>
            <td><a class="zss-inline-link" href="${withLang(`snapshots.php?dataset=${encodeURIComponent(ds.name)}`)}">${escapeHtml(t('snapshots.view', 'View snapshots'))} <span aria-hidden="true">&rarr;</span></a></td>
        `;
        tbody.appendChild(row);
    });
}

function setTimelineMessage(message) {
    const timeline = document.getElementById('snapshots-timeline');
    if (timeline) {
        timeline.innerHTML = `<p class="zss-timeline-message">${escapeHtml(message)}</p>`;
    }
}

function groupSnapshotsByDay(snaps) {
    const groups = new Map();
    const formatter = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' });
    snaps.forEach(snap => {
        if (!snap.created_at) return;
        // en-CA yields the unambiguous YYYY-MM-DD key regardless of host locale.
        const dayKey = formatter.format(new Date(Number(snap.created_at) * 1000));
        if (!groups.has(dayKey)) {
            groups.set(dayKey, []);
        }
        groups.get(dayKey).push(snap);
    });
    return [...groups.entries()].sort((a, b) => b[0].localeCompare(a[0]));
}

function renderDayLabel(dayKey) {
    const todayKey = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    const yesterdayDate = new Date();
    yesterdayDate.setDate(yesterdayDate.getDate() - 1);
    const yesterdayKey = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(yesterdayDate);

    let name;
    const shortDate = dayKey.slice(5).replace('-', '/');
    if (dayKey === todayKey) {
        name = t('snapshots.timeline.today', 'Today');
    } else if (dayKey === yesterdayKey) {
        name = t('snapshots.timeline.yesterday', 'Yesterday');
    } else {
        name = shortDate;
    }

    const daysAgo = Math.max(0, Math.round((new Date(`${todayKey}T00:00:00`) - new Date(`${dayKey}T00:00:00`)) / 86400000));
    let sub;
    if (dayKey === todayKey || dayKey === yesterdayKey) {
        sub = shortDate;
    } else if (daysAgo === 1) {
        sub = t('snapshots.timeline.days_ago_one', '1 day ago');
    } else {
        sub = t('snapshots.timeline.days_ago', '{days} days ago', { days: daysAgo });
    }

    return `<b class="zss-day-name">${escapeHtml(String(name))}</b><span class="zss-day-sub">${escapeHtml(sub)}</span>`;
}

function renderEventTime(created_at) {
    if (!created_at) return '-';
    const date = new Date(Number(created_at) * 1000);
    if (Number.isNaN(date.getTime())) return '-';
    const pad = value => String(value).padStart(2, '0');
    return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function renderAgeBar(snap, oldestCreatedAt) {
    const created = Number(snap.created_at) || 0;
    const nowSeconds = Math.floor(Date.now() / 1000);
    const span = Math.max(1, nowSeconds - oldestCreatedAt);
    // Older snapshots fill further; the newest snapshot reads as nearly empty.
    const percent = Math.min(100, Math.max(2, Math.round(((nowSeconds - created) / span) * 100)));
    const tier = percent > 80 ? 'high' : percent >= 40 ? 'mid' : 'ok';
    return `<span class="zss-agebar"><span class="zss-bar"><span class="zss-bar-fill ${tier}" style="width:${percent}%"></span></span></span>`;
}

function renderSnapshotEvent(snap, oldestCreatedAt, options = {}) {
    return `
        <div class="zss-event">
            <span class="zss-event-time">${escapeHtml(renderEventTime(snap.created_at))}</span>
            <span class="zss-event-name" title="${escapeHtml(snap.name)}">${escapeHtml(snap.short_name || snap.name)}</span>
            <div class="zss-event-tags">
                ${renderOriginTag(snap.origin || 'external')}
                ${renderHoldTagChips(snap)}
            </div>
            ${renderAgeBar(snap, oldestCreatedAt)}
            ${renderSnapshotActions(snap, options)}
        </div>
    `;
}

function updateInventoryCount(snaps) {
    const el = document.getElementById('snapshots-inventory-count');
    if (!el) return;
    const held = snaps.filter(snap => snap.held).length;
    const external = snaps.filter(snap => (snap.origin || 'external') === 'external').length;
    el.textContent = t('snapshots.inventory.count', '{visible} visible · {held} protected · {external} external', {
        visible: snaps.length,
        held,
        external,
    });
}

function renderSnapshotTimeline(snaps, options = {}) {
    const timeline = document.getElementById('snapshots-timeline');
    if (!timeline) return;

    const withTime = snaps.filter(snap => snap.created_at);
    const oldestCreatedAt = withTime.length
        ? Math.min(...withTime.map(snap => Number(snap.created_at)))
        : 0;

    const groups = groupSnapshotsByDay(snaps);
    if (groups.length === 0) {
        updateInventoryCount([]);
        timeline.innerHTML = `<p class="zss-timeline-message">${escapeHtml(t('snapshots.empty', 'No snapshots'))}</p>`;
        return;
    }

    updateInventoryCount(snaps);

    timeline.innerHTML = groups.map(([dayKey, daySnaps]) => `
        <div class="zss-day">
            <div class="zss-day-label">${renderDayLabel(dayKey)}</div>
            <div class="zss-events">${daySnaps.map(snap => renderSnapshotEvent(snap, oldestCreatedAt, options)).join('')}</div>
        </div>
    `).join('');
}

/* ---- In-place dataset switching (no full page reload) ----
   The snapshots detail page keeps one mutable active dataset instead of the
   previous PHP-rendered constant. Tree clicks and the dataset selector call
   switchSnapshotDataset(), which only refetches snapshots.php?name=... and
   repaints the timeline/context strip in place. The shared datasets payload
   already in memory feeds the context strip and the tree highlight, so no
   extra datasets.php request is issued per switch. History entries keep
   ?dataset= deep links working (refresh/back/forward re-enter via PHP). */
let activeDataset = (typeof dataset === 'string' && dataset) ? dataset : '';
let cachedSnapshotDatasets = [];
let snapshotRequestSeq = 0;
let snapshotRequestController = null;
let snapshotSwitchBound = false;

function isSnapshotDetailPage() {
    return !!document.getElementById('snapshots-timeline');
}

function snapshotsUrlFor(name) {
    return name ? `snapshots.php?dataset=${encodeURIComponent(name)}` : 'snapshots.php';
}

function updateTreeHighlight(name) {
    const container = document.getElementById('zss-resource-tree');
    if (!container) return;
    container.querySelectorAll('.zss-tree-link.is-active').forEach(link => link.classList.remove('is-active'));
    const links = container.querySelectorAll('.zss-tree-link[href]');
    let activeLink = null;
    links.forEach(link => {
        let target = '';
        try {
            target = new URLSearchParams(new URL(link.href, window.location.href).search).get('dataset') || '';
        } catch (error) {
            target = '';
        }
        if (target === name) {
            link.classList.add('is-active');
            activeLink = link;
        }
    });
    if (!activeLink) return;
    // Expand collapsed ancestors so the new active node stays visible without
    // rebuilding the tree (which would lose scroll position and replay state).
    const collapsed = (typeof getCollapsedTreeNodes === 'function') ? getCollapsedTreeNodes() : new Set();
    let changed = false;
    let item = activeLink.closest('.zss-tree-item');
    while (item) {
        const parentItem = item.parentElement ? item.parentElement.closest('.zss-tree-item') : null;
        if (!parentItem) break;
        if (parentItem.classList.contains('is-collapsed')) {
            parentItem.classList.remove('is-collapsed');
            const toggle = parentItem.querySelector(':scope > .zss-tree-row .zss-tree-toggle[data-tree-name]');
            if (toggle) {
                toggle.setAttribute('aria-expanded', 'true');
                toggle.setAttribute('aria-label', t('tree.collapse', 'Collapse'));
                if (toggle.dataset.treeName && collapsed.has(toggle.dataset.treeName)) {
                    collapsed.delete(toggle.dataset.treeName);
                    changed = true;
                }
            }
        }
        item = parentItem;
    }
    if (changed && typeof saveCollapsedTreeNodes === 'function') saveCollapsedTreeNodes(collapsed);
}

function updateSnapshotHeading(name) {
    const titleEl = document.getElementById('snapshots-dataset-name');
    if (titleEl) titleEl.textContent = name;
    if (name && document.title.indexOf(' - ') !== -1) {
        const suffix = document.title.split(' - ').slice(1).join(' - ');
        document.title = suffix ? `${name} - ${suffix}` : name;
    }
}

function applySnapshotContextFromCache() {
    if (cachedSnapshotDatasets.length > 0) {
        updateSnapshotContext(cachedSnapshotDatasets);
    } else {
        applyContextStripFallback(t('common.loading', 'Loading...'));
    }
    updateSnapshotCrumb(activeDataset);
    updateSnapshotHeading(activeDataset);
}

async function switchSnapshotDataset(name, options = {}) {
    if (!isSnapshotDetailPage()) {
        window.location.href = withLang(snapshotsUrlFor(name));
        return;
    }
    if (!name || name === activeDataset) return;

    activeDataset = name;
    zssSetActiveSnapshotCacheKey(`snapshots:${name}`);
    if (options.push !== false) {
        try {
            window.history.pushState({ zssDataset: name }, '', withLang(snapshotsUrlFor(name)));
        } catch (error) {}
    }

    const select = document.getElementById('snapshot-dataset-select');
    if (select && select.value !== name) select.value = name;

    applySnapshotContextFromCache();
    updateTreeHighlight(name);

    if (snapshotRequestController) {
        try { snapshotRequestController.abort(); } catch (error) {}
    }
    snapshotRequestController = (typeof AbortController !== 'undefined') ? new AbortController() : null;
    const requestSeq = ++snapshotRequestSeq;
    setTimelineMessage(t('common.loading', 'Loading...'));
    hideActivityStrip();

    try {
        // Same stale-while-revalidate contract as the initial load: the cached
        // payload for this dataset paints first, then the network settles.
        // The sequence guard lives inside the render callback so a superseded
        // switch can never paint over a newer dataset.
        const result = await zssLoadCached(
            `../api/snapshots.php?name=${encodeURIComponent(name)}`,
            `snapshots:${name}`,
            (payload, meta) => {
                if (requestSeq !== snapshotRequestSeq) return;
                renderSnapshotPayload(payload, meta);
                zssSetDisplayedSnapshotCacheKey(`snapshots:${name}`);
            },
            snapshotRequestController ? { signal: snapshotRequestController.signal } : {}
        );
        if (requestSeq !== snapshotRequestSeq) return;
        if (!result.ok && !result.painted && !result.invalidated) {
            updateInventoryCount([]);
            setTimelineMessage(`${t('common.load_failed', 'Load failed')}: ${result.error?.message || t('common.unknown_error', 'Unknown error')}`);
            hideActivityStrip();
        } else if (!result.ok && !result.invalidated) {
            zssNotifyStale(result.error);
        }
    } catch (error) {
        if (error && error.name === 'AbortError') return;
        if (requestSeq !== snapshotRequestSeq) return;
        updateInventoryCount([]);
        setTimelineMessage(`${t('common.load_failed', 'Load failed')}: ${error.message || t('common.unknown_error', 'Unknown error')}`);
        hideActivityStrip();
    }
}

function bindSnapshotDatasetSwitching() {
    if (snapshotSwitchBound) return;
    snapshotSwitchBound = true;

    const treeContainer = document.getElementById('zss-resource-tree');
    if (treeContainer) {
        treeContainer.addEventListener('click', event => {
            if (!isSnapshotDetailPage()) return;
            // Modified clicks (non-primary button, meta/ctrl/shift/alt) keep
            // the native href deep link (new tab / background tab); only a
            // plain primary click performs the in-place dataset switch.
            if ((typeof event.button === 'number' && event.button !== 0)
                || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
                return;
            }
            const link = event.target.closest('.zss-tree-link[href]');
            if (!link || !treeContainer.contains(link)) return;
            let target = '';
            try {
                target = new URLSearchParams(new URL(link.href, window.location.href).search).get('dataset') || '';
            } catch (error) {
                return;
            }
            if (!target || target === activeDataset) {
                event.preventDefault();
                return;
            }
            event.preventDefault();
            switchSnapshotDataset(target);
        }, true);
    }

    window.addEventListener('popstate', event => {
        if (!isSnapshotDetailPage()) return;
        const fromState = event && event.state && event.state.zssDataset;
        const fromUrl = new URLSearchParams(window.location.search).get('dataset') || '';
        const name = fromState || fromUrl;
        if (!name) {
            // Backed out to the dataset list (different DOM shape): navigate.
            window.location.href = withLang(snapshotsUrlFor(''));
            return;
        }
        if (name === activeDataset) return;
        switchSnapshotDataset(name, { push: false });
    });
}

async function loadSnapshots(datasetName, options = {}) {
    zssSetActiveSnapshotCacheKey(`snapshots:${datasetName}`);
    renderSnapshotListHead();
    // The initial load shares the switch path's sequence and abort handle, so
    // entering A and immediately switching to B cannot let A's late response
    // repaint the timeline that now belongs to B.
    if (snapshotRequestController) {
        try { snapshotRequestController.abort(); } catch (error) {}
    }
    snapshotRequestController = (typeof AbortController !== 'undefined') ? new AbortController() : null;
    const requestSeq = ++snapshotRequestSeq;

    let result;
    try {
        result = await zssLoadCached(
            `../api/snapshots.php?name=${encodeURIComponent(datasetName)}`,
            `snapshots:${datasetName}`,
            (payload, meta) => {
                if (requestSeq !== snapshotRequestSeq) return;
                renderSnapshotPayload(payload, meta);
                zssSetDisplayedSnapshotCacheKey(`snapshots:${datasetName}`);
            },
            snapshotRequestController ? { signal: snapshotRequestController.signal } : {}
        );
    } catch (error) {
        if (error && error.name === 'AbortError') return;
        throw error;
    }
    if (requestSeq !== snapshotRequestSeq) return;

    // A cached paint already owns the timeline; never blank it on failure.
    if (!result.ok && !result.painted && !result.invalidated) {
        if (!options.preserveDisplayed) {
            updateInventoryCount([]);
            setTimelineMessage(`${t('common.load_failed', 'Load failed')}: ${result.error?.message || t('common.unknown_error', 'Unknown error')}`);
            hideActivityStrip();
        }
    } else if (!result.ok && !result.invalidated) {
        zssNotifyStale(result.error);
    }
}

window.zssStaleRetryHandlers.snapshots = () => {
    const dataset = activeDataset;
    const cacheKey = dataset ? `snapshots:${dataset}` : null;
    if (cacheKey && zssStaleKeys.has(cacheKey) && zssIsSnapshotCacheDisplayed(cacheKey)) {
        return loadSnapshots(dataset, { preserveDisplayed: true });
    }
    if (zssStaleKeys.has('datasets')) return loadDatasetList({ preserveDisplayed: true });
    return Promise.resolve();
};

// Complete payload identity: every field the timeline, the action row, and the
// activity strip read. A partial key (name + hold state only) would treat a
// delete-and-recreate with the same name as unchanged and keep the old
// timestamp on screen.
function snapshotPayloadKey(snapshots) {
    return JSON.stringify(snapshots);
}

// The cache key is part of the identity: two datasets can both render an empty
// list, so a key built only from the payload would treat "A empty" and "B
// empty" as the same paint and skip the rebuild that must clear B's Loading.
let snapshotsRenderState = { cacheKey: '', key: '', stale: false };

function unlockSnapshotActions(timeline) {
    timeline.querySelectorAll('[data-action][disabled]').forEach(button => {
        button.disabled = false;
        button.removeAttribute('aria-disabled');
    });
}

// Paints one snapshots payload (timeline + activity strip) from either the
// session cache or a fresh response. options.stale marks the cached paint, in
// which case every write action stays disabled until the refresh confirms it.
function renderSnapshotPayload(payload, options = {}) {
    const snapshots = (payload && payload.data) || [];
    const timeline = document.getElementById('snapshots-timeline');
    const key = snapshotPayloadKey(snapshots);
    const cacheKey = options.cacheKey || '';

    // The stale paint rendered every write action disabled. When the confirmed
    // payload is identical for the SAME dataset, lift the lock in place instead
    // of rebuilding the timeline (which would replay the entrance motion and
    // drop scroll).
    if (timeline && !options.stale && snapshotsRenderState.stale
        && snapshotsRenderState.cacheKey === cacheKey
        && snapshotsRenderState.key === key) {
        unlockSnapshotActions(timeline);
        snapshotsRenderState.stale = false;
        return;
    }

    if (snapshots.length === 0) {
        updateInventoryCount([]);
        setTimelineMessage(t('snapshots.empty', 'No snapshots'));
        hideActivityStrip();
        snapshotsRenderState = { cacheKey, key, stale: !!options.stale };
        return;
    }

    renderSnapshotTimeline(snapshots, options);
    renderActivityStrip(snapshots);
    snapshotsRenderState = { cacheKey, key, stale: !!options.stale };
}

function hideActivityStrip() {
    const panel = document.getElementById('activity-panel');
    if (panel) panel.hidden = true;
}

function aggregateActivityByDay(snaps) {
    const counts = new Map();
    const heldDays = new Set();
    const formatter = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' });
    snaps.forEach(snap => {
        if (!snap.created_at) return;
        const dayKey = formatter.format(new Date(Number(snap.created_at) * 1000));
        counts.set(dayKey, (counts.get(dayKey) || 0) + 1);
        if (snap.held) heldDays.add(dayKey);
    });
    return { counts, heldDays };
}

function renderActivityStrip(snaps) {
    const panel = document.getElementById('activity-panel');
    const strip = document.getElementById('activity-strip');
    const axisStart = document.getElementById('activity-axis-start');
    const axisEnd = document.getElementById('activity-axis-end');
    const legend = document.getElementById('activity-legend');
    if (!panel || !strip) return;

    const { counts, heldDays } = aggregateActivityByDay(snaps);
    const maxCount = Math.max(1, ...counts.values());
    const today = new Date();
    today.setHours(12, 0, 0, 0);

    const columns = [];
    for (let offset = 29; offset >= 0; offset--) {
        const date = new Date(today);
        date.setDate(date.getDate() - offset);
        const dayKey = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
        const count = counts.get(dayKey) || 0;
        const heightPercent = count === 0 ? 6 : 18 + Math.round((count / maxCount) * 82);
        columns.push(`<span class="zss-activity-col${count >= maxCount && count > 0 ? ' hot' : ''}${heldDays.has(dayKey) ? ' held' : ''}" style="height:${heightPercent}%" title="${escapeHtml(`${dayKey}: ${count}`)}"></span>`);
    }

    strip.innerHTML = columns.join('');

    // C · Column growth plays once per page load: the strip is flagged on
    // its first render (each column gets an 18ms stepped delay), while later
    // reloads see the flag and render columns directly at full height.
    if (strip.dataset.zssColsGrown) {
        strip.querySelectorAll('.zss-activity-col').forEach(col => col.style.animation = 'none');
    } else {
        strip.dataset.zssColsGrown = '1';
        strip.querySelectorAll('.zss-activity-col').forEach((col, index) => {
            col.style.setProperty('--zss-col-delay', `${index * 18}ms`);
        });
    }
    panel.hidden = false;

    if (axisStart) axisStart.textContent = t('snapshots.activity.range_start', '30 days ago');
    if (axisEnd) axisEnd.textContent = t('snapshots.activity.range_end', 'Today');
    if (legend) legend.textContent = t('snapshots.activity.legend', 'Bar height = snapshots created that day; ◆ marks days with held snapshots.');
}

let createSnapshotPending = false;

async function createSnapshot(button = null) {
    if (createSnapshotPending) return;
    createSnapshotPending = true;
    const restoreButton = zssSetButtonBusy(button, t('common.loading', 'Loading...'));
    const targetDataset = activeDataset;
    try {
        const confirmed = await zssConfirmAction({
            opener: button,
            title: t('snapshots.create', 'Create snapshot manually'),
            message: t('snapshots.confirm_create', 'Create a snapshot manually now?'),
            detail: targetDataset,
            confirmText: t('snapshots.create', 'Create snapshot manually'),
        });
        if (!confirmed) return;

        const result = await postJson('../api/snapshot-create.php', { name: targetDataset });

        if (result.ok) {
            zssToast({ type: 'success', title: t('snapshots.create_success', 'Snapshot created') });
            invalidateDatasetsCache();
            zssInvalidateDataCache();
            window.setTimeout(() => {
                if (activeDataset) loadSnapshots(activeDataset);
            }, 450);
        } else {
            zssToast({
                type: 'error',
                title: t('snapshots.create_failed', 'Create failed'),
                message: result.error?.message || t('common.unknown_error', 'Unknown error'),
            });
        }
    } catch (error) {
        zssToast({ type: 'error', title: t('common.request_failed', 'Request failed'), message: error.message });
    } finally {
        restoreButton();
        createSnapshotPending = false;
    }
}

async function deleteSnapshot(name, origin = '', button = null) {
    const confirmKey = origin === 'external' ? 'snapshots.confirm_delete_external' : 'snapshots.confirm_delete';
    const confirmFallback = origin === 'external'
        ? 'This snapshot was not created by the plugin. Delete external snapshot {name}?'
        : 'Delete snapshot {name}?';

    const confirmed = await zssConfirmAction({
        title: t('common.delete', 'Delete'),
        message: t(confirmKey, confirmFallback, { name }),
        detail: name,
        confirmText: t('common.delete', 'Delete'),
        danger: true,
    });
    if (!confirmed) return;

    const restoreButton = zssSetButtonBusy(button, t('snapshots.action_working', 'Working...'));

    try {
        const result = await postJson('../api/snapshot-delete.php', { name, confirm: name });

        if (result.ok) {
            zssFlashRow(button);
            zssToast({ type: 'success', title: t('snapshots.delete_success', 'Snapshot deleted') });
            invalidateDatasetsCache();
            zssInvalidateDataCache();
            window.setTimeout(() => loadSnapshots(activeDataset), 450);
        } else {
            zssToast({
                type: 'error',
                title: t('snapshots.delete_failed', 'Delete failed'),
                message: result.error?.message || t('common.unknown_error', 'Unknown error'),
            });
        }
    } catch (error) {
        zssToast({ type: 'error', title: t('common.request_failed', 'Request failed'), message: error.message });
    } finally {
        restoreButton();
    }
}

async function addHold(name, button = null) {
    const confirmed = await zssConfirmAction({
        title: t('snapshots.hold_dialog_title', 'Set read-only protection'),
        message: t('snapshots.hold_dialog_message', 'This will add the autosnap hold tag. The snapshot cannot be deleted until protection is released.'),
        detail: name,
        confirmText: t('snapshots.hold_dialog_confirm', 'Set read-only'),
    });
    if (!confirmed) return;

    const restoreButton = zssSetButtonBusy(button, t('snapshots.action_working', 'Working...'));

    try {
        const result = await postJson('../api/snapshot-hold.php', { name });

        if (result.ok) {
            zssFlashRow(button);
            zssToast({
                type: 'success',
                title: t('snapshots.hold_success', 'Protection enabled'),
                message: t('snapshots.hold_success_detail', 'Permanent manual hold tag zss_manual was added.'),
            });
            invalidateDatasetsCache();
            zssInvalidateDataCache();
            window.setTimeout(() => loadSnapshots(activeDataset), 450);
        } else {
            zssToast({
                type: 'error',
                title: t('snapshots.hold_failed', 'Failed to enable protection'),
                message: result.error?.message || t('common.unknown_error', 'Unknown error'),
            });
        }
    } catch (error) {
        zssToast({
            type: 'error',
            title: t('common.request_failed', 'Request failed'),
            message: error.message,
        });
    } finally {
        restoreButton();
    }
}

async function releaseHold(name, holdTags = [], button = null) {
    let tag = holdTags.length === 1 ? holdTags[0] : '';

    if (holdTags.length !== 1) {
        tag = await zssConfirmAction({
            title: t('snapshots.release', 'Release hold'),
            message: t('snapshots.release_hold_tag_prompt', 'Hold tags: {tags}\nEnter the hold tag to release:', { tags: holdTags.join(', ') }),
            detail: name,
            inputLabel: t('snapshots.release', 'Release hold'),
            inputValue: holdTags[0] || '',
            confirmText: t('snapshots.release', 'Release hold'),
        });
        if (tag === false) return;
    }

    if (!tag) {
        zssToast({
            type: 'error',
            title: t('snapshots.release_failed', 'Failed to release protection'),
            message: t('snapshots.release_hold_tag_required', 'Hold tag is required.'),
        });
        return;
    }

    const confirmed = await zssConfirmAction({
        title: t('snapshots.release', 'Release hold'),
        message: t('snapshots.confirm_release_tag', 'Release hold tag {tag} for snapshot {name}?', { name, tag }),
        detail: `${name}:${tag}`,
        confirmText: t('snapshots.release', 'Release hold'),
    });
    if (!confirmed) return;

    const restoreButton = zssSetButtonBusy(button, t('snapshots.action_working', 'Working...'));

    try {
        const result = await postJson('../api/snapshot-release.php', { name, tag, confirm: `${name}:${tag}` });

        if (result.ok) {
            zssFlashRow(button);
            zssToast({ type: 'success', title: t('snapshots.release_success', 'Protection released') });
            invalidateDatasetsCache();
            zssInvalidateDataCache();
            window.setTimeout(() => loadSnapshots(activeDataset), 450);
        } else {
            zssToast({
                type: 'error',
                title: t('snapshots.release_failed', 'Failed to release protection'),
                message: result.error?.message || t('common.unknown_error', 'Unknown error'),
            });
        }
    } catch (error) {
        zssToast({ type: 'error', title: t('common.request_failed', 'Request failed'), message: error.message });
    } finally {
        restoreButton();
    }
}

async function rollbackSnapshot(name, button = null) {
    const typedName = await zssConfirmAction({
        title: t('snapshots.rollback', 'Rollback'),
        message: t('snapshots.confirm_rollback', 'Rollback dataset to snapshot {name}? Changes after this snapshot may be lost.', { name }),
        detail: name,
        inputLabel: t('snapshots.confirm_rollback_input', 'Type the full snapshot name to confirm rollback:'),
        inputValue: '',
        confirmText: t('snapshots.rollback', 'Rollback'),
        danger: true,
    });
    if (typedName === false) return;

    if (typedName !== name) {
        zssToast({
            type: 'error',
            title: t('snapshots.rollback_failed', 'Rollback failed'),
            message: t('snapshots.rollback_confirm_mismatch', 'Snapshot name does not match. Rollback cancelled.'),
        });
        return;
    }

    const restoreButton = zssSetButtonBusy(button, t('snapshots.action_working', 'Working...'));

    try {
        const result = await postJson('../api/snapshot-rollback.php', { name, confirm: typedName });

        if (result.ok) {
            zssFlashRow(button);
            zssToast({ type: 'success', title: t('snapshots.rollback_success', 'Rollback completed') });
            invalidateDatasetsCache();
            zssInvalidateDataCache();
            window.setTimeout(() => loadSnapshots(activeDataset), 450);
        } else {
            zssToast({
                type: 'error',
                title: t('snapshots.rollback_failed', 'Rollback failed'),
                message: result.error?.message || t('common.unknown_error', 'Unknown error'),
            });
        }
    } catch (error) {
        zssToast({ type: 'error', title: t('common.request_failed', 'Request failed'), message: error.message });
    } finally {
        restoreButton();
    }
}

function updateSnapshotCrumb(name) {
    const crumb = document.getElementById('snapshots-dataset-crumb');
    if (!crumb) return;
    if (!name) {
        crumb.textContent = '';
        return;
    }
    const pool = name.split('/')[0] || '';
    crumb.textContent = pool
        ? `${pool} / ${t('snapshots.context.breadcrumb', 'snapshots')}`
        : t('snapshots.context.breadcrumb', 'snapshots');
}

function applyContextStripFallback(message) {
    const statusEl = document.getElementById('snapshots-dataset-status');
    const retentionEl = document.getElementById('snapshots-retention');
    const protectedEl = document.getElementById('snapshots-protected-count');
    if (statusEl) {
        statusEl.className = 'zss-badge zss-badge-muted';
        statusEl.textContent = message;
    }
    if (retentionEl) retentionEl.textContent = '-';
    if (protectedEl) protectedEl.textContent = '-';
}

function updateSnapshotContext(datasets) {
    cachedSnapshotDatasets = Array.isArray(datasets) ? datasets : [];
    const current = cachedSnapshotDatasets.find(ds => ds.name === activeDataset);
    const statusEl = document.getElementById('snapshots-dataset-status');
    const retentionEl = document.getElementById('snapshots-retention');
    const protectedEl = document.getElementById('snapshots-protected-count');
    if (!current) {
        applyContextStripFallback(t('snapshots.context.not_found', 'Dataset not found'));
        return;
    }
    if (statusEl) {
        statusEl.className = `zss-badge ${current.enabled ? 'zss-badge-success' : 'zss-badge-muted'}`;
        statusEl.textContent = current.enabled ? t('common.enabled', 'Enabled') : t('common.disabled', 'Disabled');
    }
    if (retentionEl) retentionEl.textContent = `${current.keep ?? '-'} · ${frequencyLabel(current.frequency)}`;
    if (protectedEl) protectedEl.textContent = current.held_snapshot_count ?? 0;
}

async function loadSnapshotDatasetSelector() {
    const select = document.getElementById('snapshot-dataset-select');
    if (!select) return;

    const data = await fetchDatasetsShared();
    if (!data || !data.ok) {
        applyContextStripFallback(t('common.load_failed', 'Load failed'));
        return;
    }

    const datasets = data.data || [];
    datasets.forEach(ds => {
        const option = document.createElement('option');
        option.value = ds.name;
        option.textContent = ds.name;
        select.appendChild(option);
    });

    if (activeDataset && datasets.some(ds => ds.name === activeDataset)) {
        select.value = activeDataset;
    }

    updateSnapshotContext(datasets);
    updateSnapshotCrumb(activeDataset);

    select.addEventListener('change', () => {
        // Stay on the detail page: push a history entry and repaint in place
        // instead of reloading. Selecting the placeholder returns to the
        // dataset list via a normal navigation (different DOM shape).
        if (select.value) {
            switchSnapshotDataset(select.value);
        } else {
            window.location.href = withLang(snapshotsUrlFor(''));
        }
    });
}

document.addEventListener('DOMContentLoaded', function() {
    loadSnapshotDatasetSelector();
    bindSnapshotDatasetSwitching();
    if (activeDataset) {
        loadSnapshots(activeDataset);
    } else {
        loadDatasetList();
    }
});

// Delegated handler for timeline action buttons. Buttons carry JSON-encoded
// snapshot names in data attributes; see renderSnapshotActions. Guarded so the
// dataset-list mode (no timeline element) does not throw on page load.
const snapshotsTimelineEl = document.getElementById('snapshots-timeline');
if (snapshotsTimelineEl) {
snapshotsTimelineEl.addEventListener('toggle', function(event) {
    const menu = event.target;
    if (!menu || !menu.classList || !menu.classList.contains('zss-action-menu')) return;
    if (!menu.open) {
        menu.classList.remove('is-up');
        return;
    }
    snapshotsTimelineEl.querySelectorAll('.zss-action-menu[open]').forEach(other => {
        if (other !== menu) {
            other.open = false;
            other.classList.remove('is-up');
        }
    });
    const popover = menu.querySelector('.zss-menu-popover');
    if (popover && typeof popover.getBoundingClientRect === 'function' && typeof window.innerHeight === 'number') {
        const rect = popover.getBoundingClientRect();
        if (rect.bottom > window.innerHeight - 16) {
            menu.classList.add('is-up');
        }
    }
}, true);

if (typeof document.addEventListener === 'function') {
    document.addEventListener('click', function(event) {
        if (event.target && typeof event.target.closest === 'function' && event.target.closest('.zss-action-menu')) return;
        snapshotsTimelineEl.querySelectorAll('.zss-action-menu[open]').forEach(menu => {
            menu.open = false;
            menu.classList.remove('is-up');
        });
    });
    document.addEventListener('keydown', function(event) {
        if (event.key !== 'Escape') return;
        snapshotsTimelineEl.querySelectorAll('.zss-action-menu[open]').forEach(menu => {
            menu.open = false;
            menu.classList.remove('is-up');
        });
    });
}

snapshotsTimelineEl.addEventListener('click', function(event) {
    const button = event.target.closest('button[data-action][data-name]');
    if (!button) {
        return;
    }
    const parentMenu = typeof button.closest === 'function' ? button.closest('.zss-action-menu') : null;
    if (parentMenu) {
        parentMenu.open = false;
        parentMenu.classList.remove('is-up');
    }

    const action = button.dataset.action;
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
            message: t('snapshots.invalid_action_name', 'Invalid snapshot name'),
        });
        return;
    }

    if (action === 'release') {
        let holdTags = [];
        try {
            holdTags = JSON.parse(button.dataset.holdTags || '[]');
        } catch (error) {
            holdTags = [];
        }
        releaseHold(name, holdTags, button);
        return;
    }

    if (action === 'hold') {
        addHold(name, button);
        return;
    }

    if (action === 'delete') {
        deleteSnapshot(name, button.dataset.origin || '', button);
        return;
    }

    if (action === 'rollback') {
        rollbackSnapshot(name, button);
    }
});
}
