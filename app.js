  const listEl = document.getElementById('list');
  const emptyMsg = document.getElementById('emptyMsg');
  const listHeader = document.getElementById('listHeader');
  const lhCompleted = document.getElementById('lhCompleted');
  const lhSleep = document.getElementById('lhSleep');
  const countLabel = document.getElementById('countLabel');
  const input = document.getElementById('newItem');
  const dueDateInput = document.getElementById('dueDateInput');
  const prioritySelect = document.getElementById('prioritySelect');
  const categorySelect = document.getElementById('categorySelect');
  const assigneeChecklist = document.getElementById('assigneeChecklist');
  const addBtn = document.getElementById('addBtn');
  const clearBtn = document.getElementById('clearBtn');
  const exportBtn = document.getElementById('exportBtn');
  const dateLabel = document.getElementById('dateLabel');
  const tabToday = document.getElementById('tabToday');
  const tabActive = document.getElementById('tabActive');
  const tabPending = document.getElementById('tabPending');
  const tabDone = document.getElementById('tabDone');
  const tabAll = document.getElementById('tabAll');
  const addRow = document.getElementById('addRow');
  const newSummaryInput = document.getElementById('newSummary');
  const newRemindInput = document.getElementById('newRemindAt');
  const newTaskBtn = document.getElementById('newTaskBtn');
  const newTaskOverlay = document.getElementById('newTaskOverlay');
  const taskEditOverlay = document.getElementById('taskEditOverlay');
  const taskEditBody = document.getElementById('taskEditBody');
  const taskEditTitle = document.getElementById('taskEditTitle');
  const taskEditFooter = document.getElementById('taskEditFooter');
  let lastEditedId = null;
  const sortSelect = document.getElementById('sortSelect');
  const repeatSelect = document.getElementById('repeatSelect');
  let selectMode = false;
  const selectedIds = new Set();
  const searchInput = document.getElementById('searchInput');
  let searchTerm = '';
  const cancelAddBtn = document.getElementById('cancelAddBtn');
  const settingsBtn = document.getElementById('settingsBtn');
  const settingsOverlay = document.getElementById('settingsOverlay');
  const closeSettingsBtn = document.getElementById('closeSettingsBtn');
  const categoryList = document.getElementById('categoryList');
  const newCategoryInput = document.getElementById('newCategoryInput');
  const addCategoryBtn = document.getElementById('addCategoryBtn');
  const assigneeList = document.getElementById('assigneeList');
  const newAssigneeInput = document.getElementById('newAssigneeInput');
  const addAssigneeBtn = document.getElementById('addAssigneeBtn');
  const assignedByListEl = document.getElementById('assignedByList');
  const newAssignedByInput = document.getElementById('newAssignedByInput');
  const addAssignedByBtn = document.getElementById('addAssignedByBtn');
  const assignedBySelect = document.getElementById('assignedBySelect');
  const exportAllBtn = document.getElementById('exportAllBtn');
  const reminderEmailInput = document.getElementById('reminderEmailInput');
  const emailPriorityBtn = document.getElementById('emailPriorityBtn');
  const reportBtn = document.getElementById('reportBtn');
  const lockBtn = document.getElementById('lockBtn');
  const lockOverlay = document.getElementById('lockOverlay');
  const passwordStatus = document.getElementById('passwordStatus');
  const newPasswordInput = document.getElementById('newPasswordInput');
  const setPasswordBtn = document.getElementById('setPasswordBtn');
  const removePasswordBtn = document.getElementById('removePasswordBtn');
  const unlockInput = document.getElementById('unlockInput');
  const unlockBtn = document.getElementById('unlockBtn');
  const unlockError = document.getElementById('unlockError');

  // the small version label under the date mirrors the one in Settings, so there's one place to change it
  document.getElementById('headerVersion').textContent = document.querySelector('.settings-version').textContent;
  dateLabel.textContent =new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });

  let todos = [];
  let categories = ['Work', 'Personal', 'Errands'];
  let assignees = [];
  let assignedByOptions = [];
  let selectedAddAssignees = [];
  let expandedIds = new Set();
  const subtaskDrafts = {};
  const addEntryTypeByItem = {};
  const subtaskDueDrafts = {};   // due date chosen for a subtask that is still being typed, per task
  let lastPointerType = 'mouse'; // 'mouse', 'touch' or 'pen': how the last press was made (set further down)

  // ---------- simple formatting for subtasks and notes (users listed in config.js richNotesUsers) ----------
  // Stored as plain text with light markers: **bold**, *italic*, and "- " at the start of a line for a bullet.
  // Shown formatted; web links become clickable. Plain text keeps sync, encryption, CSV and email unchanged.
  const richNotesOn = ((window.TODO_CONFIG && TODO_CONFIG.richNotesUsers) || [])
    .includes((new URLSearchParams(location.search).get('u') || '').toLowerCase());

  function inlineFormat(escaped) {
    return escaped
      .replace(/\*\*(?=\S)([\s\S]*?\S)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[^*\w])\*(?=\S)([^*]*?\S)\*(?!\w)/g, '$1<em>$2</em>')
      .replace(/\bhttps?:\/\/[^\s<]+[^\s<.,;:!?)\]'"]/g, url => '<a href="' + url + '" target="_blank" rel="noopener noreferrer">' + url + '</a>');
  }
  // text -> safe HTML (everything is escaped first, then only these few tags are added)
  function formatNoteHtml(text) {
    const lines = escapeHtml(String(text || '')).split('\n');
    let html = '', inList = false;
    lines.forEach((line, i) => {
      const bullet = /^\s*[-•]\s+(.*)$/.exec(line);
      if (bullet) {
        if (!inList) { html += '<ul class="note-bullets">'; inList = true; }
        html += '<li>' + inlineFormat(bullet[1]) + '</li>';
        return;
      }
      if (inList) { html += '</ul>'; inList = false; }
      html += inlineFormat(line) + (i < lines.length - 1 ? '<br>' : '');
    });
    if (inList) html += '</ul>';
    return html;
  }
  // the same text without the bold / italic markers, for emails and calendar invites
  function plainNoteText(text) {
    return String(text || '').replace(/\*\*(?=\S)([\s\S]*?\S)\*\*/g, '$1').replace(/(^|[^*\w])\*(?=\S)([^*]*?\S)\*(?!\w)/g, '$1$2');
  }
  // fills a subtask/note line: formatted for richNotes users, plain text for everyone else
  function setNoteContent(el, text) {
    if (richNotesOn) el.innerHTML = formatNoteHtml(text);
    else el.textContent = text;
  }

  // wrap the selected words in a marker (or drop an empty pair at the cursor)
  function wrapSelection(box, marker) {
    const s = box.selectionStart, e = box.selectionEnd, v = box.value;
    const picked = v.slice(s, e);
    const lead = picked.match(/^\s*/)[0], trail = picked.match(/\s*$/)[0];
    const core = picked.slice(lead.length, picked.length - trail.length);
    box.value = v.slice(0, s) + lead + marker + core + marker + trail + v.slice(e);
    const start = s + lead.length + marker.length;
    box.setSelectionRange(start, start + core.length);
  }
  // put "- " in front of each selected line (or take it off if they all have one)
  function toggleBullets(box) {
    const v = box.value;
    const from = v.lastIndexOf('\n', box.selectionStart - 1) + 1;
    let to = v.indexOf('\n', box.selectionEnd);
    if (to === -1) to = v.length;
    const lines = v.slice(from, to).split('\n');
    const allBulleted = lines.every(l => /^\s*[-•]\s+/.test(l));
    const changed = lines.map(l => allBulleted ? l.replace(/^\s*[-•]\s+/, '') : '- ' + l).join('\n');
    box.value = v.slice(0, from) + changed + v.slice(to);
    // keep those lines selected (a single line just gets the cursor at its end), so a second press undoes it
    if (lines.length > 1) box.setSelectionRange(from, from + changed.length);
    else box.setSelectionRange(from + changed.length, from + changed.length);
  }
  // B / I / • buttons for a typing box. Pressing them keeps the box focused, so an open edit isn't saved early.
  function buildFormatBar(box) {
    const bar = document.createElement('div');
    bar.className = 'format-bar';
    [['B', 'Bold (select words first)', () => wrapSelection(box, '**'), 'fmt-bold'],
     ['I', 'Italic (select words first)', () => wrapSelection(box, '*'), 'fmt-italic'],
     ['• List', 'Bullet points (one per line)', () => toggleBullets(box), 'fmt-list']]
      .forEach(([label, title, act, cls]) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'format-btn ' + cls;
        b.textContent = label;
        b.title = title;
        b.setAttribute('aria-label', title);
        b.addEventListener('pointerdown', e => e.preventDefault());
        b.addEventListener('mousedown', e => e.preventDefault());
        b.addEventListener('click', e => {
          e.preventDefault();
          e.stopPropagation();
          box.focus();
          act();
          box.dispatchEvent(new Event('input', { bubbles: true }));
        });
        bar.appendChild(b);
      });
    return bar;
  }
  // spell check on for a typing box. No language is forced: the browser uses the spell-check languages chosen
  // in its own settings (forcing en-GB left boxes with no dictionary at all where UK English isn't installed).
  function enableSpellcheck(box) {
    box.spellcheck = true;
  }

  // Runs cb(value) once a date has really been chosen in a date box. With a mouse that's the moment it changes.
  // On a touch screen (iPad) the box fills itself with today's date as soon as its calendar opens and reports
  // that as a change, so wait until the calendar is closed (the box loses focus) and take the date then.
  function whenDatePicked(box, cb) {
    let waiting = false;
    box.addEventListener('change', () => {
      if (lastPointerType === 'mouse') { cb(box.value); return; }
      waiting = true;
    });
    box.addEventListener('blur', () => {
      if (!waiting) return;
      waiting = false;
      cb(box.value);
    });
  }
  let confirmingSubtaskDelete = new Set();
  let confirmingTaskDelete = new Set();
  let page = 'active';
  let addFormOpen = false;
  let sortBy = 'priority';
  let filterMode = null;
  let hasExportedThisSession = false;
  const STORAGE_PREFIX = 'work_';
  const STORAGE_KEY = STORAGE_PREFIX + 'todos';
  const CATEGORIES_KEY = STORAGE_PREFIX + 'categories';
  const ASSIGNEES_KEY = STORAGE_PREFIX + 'assignees';
  const ASSIGNED_BY_KEY = STORAGE_PREFIX + 'assignedByOptions';
  const THEME_KEY = STORAGE_PREFIX + 'theme';
  const LAYOUT_KEY = STORAGE_PREFIX + 'layout';
  const LAYOUT_THEME_KEY = STORAGE_PREFIX + 'layoutTheme';
  const TASK_TEXT_SIZE_KEY = STORAGE_PREFIX + 'taskTextSize';
  const LOCAL_UPDATED_KEY = STORAGE_PREFIX + 'localDataUpdatedAt';
  let localDataUpdatedAt = 0;
  const LAST_EXPORT_KEY = STORAGE_PREFIX + 'lastExportAt';
  const REMINDER_EMAIL_KEY = STORAGE_PREFIX + 'reminderEmail';
  let lastExportAt = 0;
  const PASSWORD_HASH_KEY = STORAGE_PREFIX + 'appPasswordHash';
  let passwordHash = '';

  function sortAlpha(arr) {
    arr.sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
  }

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function formatDate(timestamp) {
    if (!timestamp) return '';
    // "YYYY-MM-DD" strings are read as local dates, not UTC midnight
    const d = typeof timestamp === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(timestamp) ? new Date(timestamp + 'T00:00:00') : new Date(timestamp);
    if (isNaN(d.getTime())) return '';
    // one style everywhere: "22 Oct", with the year only when it isn't this year
    const opts = { day: 'numeric', month: 'short' };
    if (d.getFullYear() !== new Date().getFullYear()) opts.year = 'numeric';
    return d.toLocaleDateString('en-GB', opts);
  }

  // due dates in words where that reads better: Today, Tomorrow, Overdue 3 days, else "22 Oct"
  function formatDue(dueDate) {
    const iso = toISODate(dueDate);
    if (!iso) return '';
    const today = todayDateString();
    if (iso === today) return 'Today';
    if (iso === addDaysToToday(1)) return 'Tomorrow';
    if (iso < today) {
      const days = Math.round((new Date(today + 'T00:00:00') - new Date(iso + 'T00:00:00')) / 86400000);
      return 'Overdue ' + days + (days === 1 ? ' day' : ' days');
    }
    return formatDate(iso);
  }

  const STALE_DAYS = 7;
  function isStale(t) {
    return !t.done && !t.pending && Date.now() - (t.updatedAt || t.createdAt || 0) > STALE_DAYS * 86400000;
  }

  // v12.80: the Untouched filter also works on the Pending and All tabs. Asleep tasks are left out there: they are
  // meant to sit untouched until their wake-up date. On the To-do tab this matches isStale.
  function lastTouched(t) { return t.updatedAt || t.createdAt || 0; }
  function isUntouched(t) {
    return !t.done && !(t.snoozeUntil && t.snoozeUntil > todayDateString()) && Date.now() - lastTouched(t) > STALE_DAYS * 86400000;
  }
  const STALE_PAGES = ['active', 'pending', 'all'];
  // v12.82: filters that stay on the To-do, Pending or All tab you are on (Due today and Overdue always use To-do)
  const TAB_FILTERS = ['stale', 'asleep'];
  function isAsleep(t) { return !t.done && !!t.snoozeUntil && t.snoozeUntil > todayDateString(); }
  function onTab(t, p) { return p === 'pending' ? !t.done && !!t.pending : p === 'all' ? !t.done : !t.done && !t.pending; }

  // the earliest due date among a task's open subtasks that are due today or overdue (null if none)
  function openSubtaskDue(t) {
    if (t.done) return null;
    const today = todayDateString();
    let earliest = null;
    (t.subtasks || []).forEach(s => {
      if (s.type === 'note' || s.done || !s.dueDate) return;
      const d = String(s.dueDate);
      if (d <= today && (!earliest || d < earliest)) earliest = d;
    });
    return earliest;
  }

  // the Today tab: overdue, due today, starred, or with a subtask that is due today or overdue
  function isTodayTask(t) {
    return !t.done && (!!t.starred || t.dueDate === todayDateString() || isPastDue(t.dueDate) || !!openSubtaskDue(t));
  }

  // subtasks that are due today or overdue, as rows for the Today pop-up and the briefing: each shows the
  // subtask under its task's name, and tapping it opens the task
  function getSubtasksDue() {
    const rows = [];
    todos.forEach(t => {
      if (t.done) return;
      (t.subtasks || []).forEach(s => {
        if (s.type !== 'note' && subtaskDueState(s)) rows.push({ id: t.id, text: s.text, summary: 'Part of: ' + t.text, dueDate: s.dueDate });
      });
    });
    return rows.sort((a, b) => String(a.dueDate).localeCompare(String(b.dueDate)));
  }

  function formatDateDDMM(timestamp) {
    return formatDate(timestamp);
  }

  // The date beside a subtask or note: click it to pick a different day (e.g. to log something done earlier).
  // A labelled date with an invisible date box laid over it, as for "Sleep until…" (works on iPad too).
  // The time of day is kept, so entries added on the same day stay in their order.
  function buildEntryDate(sub, fallback, onChanged) {
    const wrap = document.createElement('label');
    wrap.className = 'subtask-date subtask-date-edit';
    const shown = sub.createdAt || fallback;
    wrap.title = 'Date added: ' + formatDate(shown) + '. Click to change it.';
    const text = document.createElement('span');
    text.textContent = formatDateDDMM(shown);
    const box = document.createElement('input');
    box.type = 'date';
    box.value = toISODate(shown);
    box.max = todayDateString();
    box.setAttribute('aria-label', 'Change the date of this entry');
    whenDatePicked(box, value => {
      if (!value || value > box.max) { box.value = toISODate(shown); return; }
      if (value === toISODate(shown)) return;
      const p = value.split('-').map(Number);
      const old = new Date(shown || Date.now());
      sub.createdAt = new Date(p[0], p[1] - 1, p[2], old.getHours(), old.getMinutes(), old.getSeconds()).getTime();
      onChanged();
    });
    wrap.appendChild(text);
    wrap.appendChild(box);
    return wrap;
  }

  function formatFooterTimestamp(timestamp) {
    if (!timestamp) return 'never';
    const d = new Date(timestamp);
    if (isNaN(d.getTime())) return 'never';
    const time = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    return formatDate(timestamp) + ' ' + time;
  }

  function updateFooterStatus() {
    const syncLine = document.getElementById('lastSyncLine');
    const exportLine = document.getElementById('lastExportLine');
    if (exportLine) exportLine.textContent = 'Last export: ' + formatFooterTimestamp(lastExportAt);
  }

  function toISODate(value) {
    if (!value) return '';
    if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return value;
    }
    const d = new Date(value);
    if (isNaN(d.getTime())) return '';
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return year + '-' + month + '-' + day;
  }

  function toUKDateShort(value) {
    const iso = toISODate(value);
    return iso ? formatDate(iso) : '';
  }

  function isPastDue(dueDate) {
    if (!dueDate) return false;
    const due = new Date(dueDate);
    if (isNaN(due.getTime())) return false;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return due.getTime() < today.getTime();
  }

  function checkPendingDueDates() {
    const todayStr = todayDateString();
    let changed = false;
    todos.forEach(t => {
      if (!t.done && t.pending) {
        const stillSleeping = t.snoozeUntil && t.snoozeUntil > todayStr;
        if (t.snoozeUntil && t.snoozeUntil <= todayStr) {
          // Sleep timer has run out - wake it up, regardless of due date.
          t.pending = false;
          t.snoozeUntil = null;
          t.wokeUp = true;
          t.wokeAt = todayStr;
          changed = true;
        } else if (!stillSleeping && t.dueDate && t.dueDate <= todayStr &&
                   !(t.pendingSince && t.dueDate <= toISODate(t.pendingSince))) {
          // No active sleep timer - fall back to the normal due-date wake check.
          // v12.84: only when the due date arrives while the task is in Pending. A task that was already due or
          // overdue when it was moved to Pending was put there on purpose, so it stays.
          t.pending = false;
          changed = true;
        }
      }
    });
    return changed;
  }

  function addDaysToToday(days) {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + days);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return year + '-' + month + '-' + day;
  }

  function todayDateString() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return year + '-' + month + '-' + day;
  }

  const hasPlatformStorage = typeof window.storage !== 'undefined' && window.storage !== null;

  async function storageGet(key) {
    if (hasPlatformStorage) {
      try {
        return await window.storage.get(key, false);
      } catch (e) {
        // Expected the first time a key hasn't been saved yet (e.g. new install,
        // or a newly-added key like "categories") - not a real failure, so we
        // just quietly fall through to local storage instead of logging it.
      }
    }
    try {
      const raw = localStorage.getItem(key);
      return raw ? { key, value: raw, shared: false } : null;
    } catch (e) {
      console.error('Local storage read failed', e);
      return null;
    }
  }

  let writeQueue = Promise.resolve();

  function queuedStorageSet(key, value) {
    writeQueue = writeQueue
      .catch(() => {})
      .then(() => storageSetWithRetry(key, value));
    return writeQueue;
  }

  async function storageSetWithRetry(key, value) {
    if (hasPlatformStorage) {
      try {
        await window.storage.set(key, value, false);
        return;
      } catch (e) {
        try {
          await new Promise(r => setTimeout(r, 400));
          await window.storage.set(key, value, false);
          return;
        } catch (e2) {
          console.warn('Platform storage write failed twice, falling back to local storage', e2);
        }
      }
    }
    try {
      localStorage.setItem(key, value);
    } catch (e3) {
      console.error('Local storage write failed', e3);
    }
  }

  // trimmed to six well-tested themes; anyone on a removed one falls back to 'auto'
  const VALID_THEMES = ['auto', 'warm', 'warmdark', 'light', 'dark', 'bw', 'blue', 'navy', 'terminal'];
  const THEME_BAR_COLOURS = { terminal: '#000000', blue: '#1F5FBF', navy: '#1B3A6B' };

  let themeSetting = 'auto';
  const VALID_LAYOUTS = ['original', 'paper', 'sage', 'linen', 'pop', 'aurora', 'pinboard', 'arcade', 'tropical'];
  const LAYOUT_BAR_COLOURS = { paper: '#2563EB', sage: '#2E6A4F', linen: '#A84A28', pop: '#FFD60A', aurora: '#0E0828', pinboard: '#D9B382', arcade: '#0B0420', tropical: '#FF7E5F' };
  // only the chosen layout's fonts are downloaded
  const LAYOUT_FONTS = {
    paper: 'family=Inter:wght@400;500;600;700',
    sage: 'family=Plus+Jakarta+Sans:wght@400;500;600;700;800',
    linen: 'family=DM+Sans:wght@400;500;600;700&family=Fraunces:opsz,wght@9..144,500;9..144,600',
    pop: 'family=Space+Grotesk:wght@400;500;600;700&family=Archivo+Black',
    aurora: 'family=Outfit:wght@400;500;600;700',
    pinboard: 'family=Patrick+Hand&family=Caveat:wght@700',
    arcade: 'family=Space+Mono:wght@400;700&family=Silkscreen:wght@400;700',
    tropical: 'family=Fredoka:wght@400;500;600;700'
  };
  let layoutSetting = 'original';
  // the new layouts keep their own theme choice, so Original keeps its theme too;
  // 'layout' means the layout's own colours
  let layoutThemeSetting = 'layout';
  const darkQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  if (darkQuery && darkQuery.addEventListener) {
    darkQuery.addEventListener('change', () => { if (currentTheme() === 'auto') applyTheme(); });
  }

  function currentTheme() {
    return layoutSetting === 'original' ? themeSetting : layoutThemeSetting;
  }

  function userKey(name) {
    const u = (new URLSearchParams(location.search).get('u') || '').toLowerCase().replace(/[^a-z0-9_-]/g, '');
    return 'todo_' + name + '_' + u;
  }

  // with no argument, re-applies whatever theme the current layout uses
  function applyTheme(theme) {
    if (theme !== undefined) themeSetting = VALID_THEMES.includes(theme) ? theme : 'auto';
    const current = currentTheme();
    const shown = current === 'auto' ? ((darkQuery && darkQuery.matches) ? 'warmdark' : 'warm') : current;
    document.body.classList.remove('theme-warm', 'theme-warmdark', 'theme-dark', 'theme-colourful', 'theme-notebook', 'theme-forest', 'theme-ocean', 'theme-sunset', 'theme-slate', 'theme-bw', 'theme-wb', 'theme-blue', 'theme-navy', 'theme-terminal', 'layout-colours');
    // phones tint their address bar with this; Terminal keeps it black, the new layouts use their own accent
    const themeColour = document.querySelector('meta[name="theme-color"]');
    if (themeColour) themeColour.content = shown === 'layout' ? LAYOUT_BAR_COLOURS[layoutSetting] : (THEME_BAR_COLOURS[shown] || '#C96442');
    if (shown === 'layout') {
      document.body.classList.add('layout-colours');
    } else if (shown !== 'light') {
      document.body.classList.add('theme-' + shown);
    }
    document.querySelectorAll('.theme-option[data-theme]').forEach(btn => {
      btn.classList.toggle('selected', btn.dataset.theme === current);
    });
    // plain copies for the start-up script in app.html, which can't wait for (or decrypt) the synced data
    try {
      localStorage.setItem(userKey('theme'), themeSetting);
      localStorage.setItem(userKey('layouttheme'), layoutThemeSetting);
    } catch (e) {}
  }

  function applyLayoutTheme(theme) {
    layoutThemeSetting = (theme === 'layout' || VALID_THEMES.includes(theme)) ? theme : 'layout';
    applyTheme();
  }

  async function selectTheme(theme) {
    if (layoutSetting === 'original') {
      if (theme === 'layout') return;
      applyTheme(theme);
      await queuedStorageSet(THEME_KEY, theme);
    } else {
      applyLayoutTheme(theme);
      await queuedStorageSet(LAYOUT_THEME_KEY, layoutThemeSetting);
    }
  }

  document.querySelectorAll('.theme-option[data-theme]').forEach(btn => {
    btn.addEventListener('click', () => selectTheme(btn.dataset.theme));
  });

  // layouts: Original (the themes above) or one of the light designs
  function applyLayout(layout) {
    if (!VALID_LAYOUTS.includes(layout)) layout = 'original';
    layoutSetting = layout;
    VALID_LAYOUTS.forEach(l => document.body.classList.remove('layout-' + l));
    if (layout !== 'original') {
      document.body.classList.add('layout-' + layout);
      let link = document.getElementById('layoutFonts');
      if (!link) {
        link = document.createElement('link');
        link.id = 'layoutFonts';
        link.rel = 'stylesheet';
        document.head.appendChild(link);
      }
      link.href = 'https://fonts.googleapis.com/css2?' + LAYOUT_FONTS[layout] + '&display=swap';
    }
    document.querySelectorAll('.layout-option').forEach(btn => {
      btn.classList.toggle('selected', btn.dataset.layout === layout);
    });
    applyTheme();
    try { localStorage.setItem(userKey('layout'), layout); } catch (e) {}
  }

  async function selectLayout(layout) {
    applyLayout(layout);
    await queuedStorageSet(LAYOUT_KEY, layout);
  }

  document.querySelectorAll('.layout-option').forEach(btn => {
    btn.addEventListener('click', () => selectLayout(btn.dataset.layout));
  });

  // text size in the task window (A− / A+ in its title bar), saved and synced like the theme
  const TASK_TEXT_SIZES = [0.9, 1, 1.15, 1.3, 1.5, 1.75];
  let taskTextSize = 1;
  function applyTaskTextSize(size) {
    const n = Number(size);
    taskTextSize = TASK_TEXT_SIZES.includes(n) ? n : 1;
    document.querySelector('.task-edit-window').style.setProperty('--task-zoom', taskTextSize);
    document.getElementById('taskTextSmaller').disabled = taskTextSize === TASK_TEXT_SIZES[0];
    document.getElementById('taskTextLarger').disabled = taskTextSize === TASK_TEXT_SIZES[TASK_TEXT_SIZES.length - 1];
  }
  function stepTaskTextSize(step) {
    const i = TASK_TEXT_SIZES.indexOf(taskTextSize) + step;
    if (i < 0 || i >= TASK_TEXT_SIZES.length) return;
    applyTaskTextSize(TASK_TEXT_SIZES[i]);
    queuedStorageSet(TASK_TEXT_SIZE_KEY, String(taskTextSize));
  }
  document.getElementById('taskTextSmaller').addEventListener('click', () => stepTaskTextSize(-1));
  document.getElementById('taskTextLarger').addEventListener('click', () => stepTaskTextSize(1));

  // ---------- resizable windows (drag the right edge, bottom edge or corner) ----------
  // Used by the task window and the New Task window. Each size is remembered on this device only,
  // as screens differ. A window stays centred, so each edge moves twice as far as the pointer:
  // that keeps the edge under the pointer while you drag.
  function makeResizable(win, keyName, minW, minH) {
    const key = 'todo_' + keyName + '_' + (new URLSearchParams(location.search).get('u') || '').toLowerCase();
    let size = null;
    try { size = JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { /* default size */ }

    const apply = () => {
      win.classList.toggle('sized', !!size);
      win.style.width = size && size.w ? size.w + 'px' : '';
      win.style.height = size && size.h ? size.h + 'px' : '';
    };
    const set = (w, h, keep) => {
      const maxW = window.innerWidth - 32, maxH = window.innerHeight - 32;
      const s = Object.assign({}, size || {});
      if (w != null) s.w = Math.round(Math.max(minW, Math.min(maxW, w)));
      if (h != null) s.h = Math.round(Math.max(minH, Math.min(maxH, h)));
      size = s;
      apply();
      if (keep) { try { localStorage.setItem(key, JSON.stringify(s)); } catch (e) { /* this session only */ } }
    };
    const reset = () => {
      size = null;
      apply();
      try { localStorage.removeItem(key); } catch (e) { /* ignore */ }
    };

    win.querySelectorAll('.tw-resize').forEach(handle => {
      handle.addEventListener('pointerdown', e => {
        if (e.button !== 0) return;
        e.preventDefault();
        const axis = handle.dataset.resize;
        const box = win.getBoundingClientRect();
        const startX = e.clientX, startY = e.clientY;
        handle.setPointerCapture(e.pointerId);
        document.documentElement.classList.add('tw-resizing', 'tw-resizing-' + axis);
        const move = ev => set(
          axis.includes('x') ? box.width + 2 * (ev.clientX - startX) : null,
          axis.includes('y') ? box.height + 2 * (ev.clientY - startY) : null,
          false);
        const end = () => {
          handle.removeEventListener('pointermove', move);
          handle.removeEventListener('pointerup', end);
          handle.removeEventListener('pointercancel', end);
          document.documentElement.classList.remove('tw-resizing', 'tw-resizing-' + axis);
          if (size) set(size.w, size.h, true);
        };
        handle.addEventListener('pointermove', move);
        handle.addEventListener('pointerup', end);
        handle.addEventListener('pointercancel', end);
      });
      handle.addEventListener('dblclick', reset);
    });

    // the corner can be used from the keyboard too
    win.querySelector('.tw-resize-corner').addEventListener('keydown', e => {
      const box = win.getBoundingClientRect();
      const step = e.shiftKey ? 120 : 40;
      const moves = { ArrowRight: [step, 0], ArrowLeft: [-step, 0], ArrowDown: [0, step], ArrowUp: [0, -step] };
      if (moves[e.key]) {
        e.preventDefault();
        set(box.width + moves[e.key][0], box.height + moves[e.key][1], true);
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        reset();
      }
    });
    apply();
  }
  makeResizable(document.querySelector('.task-edit-window'), 'taskwin', 520, 360);
  makeResizable(document.querySelector('#newTaskOverlay .new-task-window'), 'newtaskwin', 420, 320);
  makeResizable(document.querySelector('#notepadOverlay .notepad-modal'), 'notepadwin', 420, 360);

  // Linen & Clay's summary cards just press the matching filter or tab
  document.querySelectorAll('.layout-card').forEach(card => {
    card.addEventListener('click', () => {
      const target = document.getElementById(card.dataset.click);
      if (target) target.click();
    });
  });

  // Stamp each task that changed since the last save, so sync can tell which edit is newest.
  const savedFingerprints = new Map();
  // the reference number is left out, so giving a task one doesn't count as an update
  function fingerprint(t) { return JSON.stringify(Object.assign({}, t, { updatedAt: 0, ref: 0 })); }

  // v12.83: reference numbers, on Nick's list only. The day the task was created (DDMM) and a running count that
  // never resets or reuses a number, e.g. 0801-042. Tasks without one get one in the order they were created.
  const LIST_USER = (new URLSearchParams(location.search).get('u') || '').toLowerCase();
  const TASK_REFS = LIST_USER === 'nick';
  function assignRefs() {
    if (!TASK_REFS) return false;
    let max = 0;
    todos.concat(archivedTasks || []).forEach(t => {
      const m = /-(\d+)$/.exec(t.ref || '');
      if (m) max = Math.max(max, parseInt(m[1], 10));
    });
    const missing = todos.filter(t => !t.ref).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
    const two = n => String(n).padStart(2, '0');
    missing.forEach(t => {
      max++;
      const d = new Date(t.createdAt || Date.now());
      t.ref = two(d.getDate()) + two(d.getMonth() + 1) + '-' + String(max).padStart(3, '0');
    });
    return missing.length > 0;
  }
  // the task window's title, with the reference in front on Nick's list
  function setEditTitle(item, text) {
    taskEditTitle.textContent = text;
    if (TASK_REFS && item.ref) {
      const r = document.createElement('span');
      r.className = 'task-ref task-ref-title';
      r.textContent = item.ref;
      taskEditTitle.prepend(r);
    }
  }
  function stampUpdated() {
    const now = Date.now();
    todos.forEach(t => {
      // note the day a task goes into Pending (whichever way it got there), and forget it when it leaves
      const prevFp = savedFingerprints.get(t.id);
      if (t.pending && !t.done) {
        if (!t.pendingSince) {
          let wasPending = false;
          try { wasPending = !!(prevFp && JSON.parse(prevFp).pending); } catch (e) {}
          if (!wasPending) t.pendingSince = now;
        }
      } else if (t.pendingSince) {
        delete t.pendingSince;
      }
      const fp = fingerprint(t);
      if (savedFingerprints.has(t.id) ? prevFp !== fp : !t.updatedAt) t.updatedAt = now;
      savedFingerprints.set(t.id, fp);
    });
  }
  // remember the list as it was loaded (or arrived from another device), so the first edit after that
  // is stamped too; without this, the first change in each session kept its old updated time
  function rememberFingerprints() {
    savedFingerprints.clear();
    todos.forEach(t => savedFingerprints.set(t.id, fingerprint(t)));
  }

  // ---------- toasts, undo and in-page confirm ----------
  const toastBox = document.getElementById('toastBox');
  let toastTimer = null;
  function showToast(message, undoFn, actionLabel) {
    toastBox.textContent = '';
    const msg = document.createElement('span');
    msg.textContent = message;
    toastBox.appendChild(msg);
    if (undoFn) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = actionLabel || 'Undo';
      b.addEventListener('click', () => { toastBox.classList.remove('show'); undoFn(); });
      toastBox.appendChild(b);
    }
    toastBox.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastBox.classList.remove('show'), undoFn ? 8000 : 4000);
  }

  function snapshotUndo(message) {
    const snap = JSON.stringify(todos);
    showToast(message, () => {
      todos = JSON.parse(snap);
      render();
      save();
      showToast('Restored.');
    });
  }

  // put a task to sleep until a date, then confirm it with a pop-up (with Undo)
  async function setSleepTimer(item, until) {
    // ask first: sleeping hides the task in Pending until that day
    if (!(await askConfirm('Put "' + item.text + '" to sleep until ' + toUKDateShort(until) + '? It will move to Pending and wake up on that day.', 'Sleep'))) return false;
    if (item.done) return false;
    const before = { pending: item.pending, wokeUp: item.wokeUp, snoozeUntil: item.snoozeUntil };
    item.pending = true;
    item.wokeUp = false;
    item.snoozeUntil = until;
    save();
    toggleExpanded(item.id);
    showToast('Sleep timer set: "' + item.text + '" wakes up on ' + toUKDateShort(until) + '.', () => {
      const t = todos.find(x => x.id === item.id);
      if (!t) return;
      Object.assign(t, before);
      render();
      save();
      showToast('Sleep timer removed.');
    });
    return true;
  }

  // clicking into a box near the bottom of a scrolling window only shows its top edge: scroll so the
  // whole box and its button below it are in view (again once a phone/iPad keyboard has opened)
  function revealOnFocus(box, lastEl) {
    const reveal = () => {
      if (document.activeElement !== box) return;
      const target = lastEl || box;
      if (target.offsetParent === null) return;
      target.scrollIntoView({ block: 'nearest' });
    };
    box.addEventListener('focus', () => {
      requestAnimationFrame(reveal);
      setTimeout(reveal, 400);
    });
  }

  const confirmOverlay = document.getElementById('confirmOverlay');
  function askConfirm(message, okLabel) {
    return new Promise(resolve => {
      document.getElementById('confirmText').textContent = message;
      const ok = document.getElementById('confirmOk');
      const cancel = document.getElementById('confirmCancel');
      ok.textContent = okLabel || 'OK';
      const done = v => {
        confirmOverlay.classList.remove('open');
        ok.removeEventListener('click', onOk);
        cancel.removeEventListener('click', onCancel);
        document.removeEventListener('keydown', onKey);
        resolve(v);
      };
      const onOk = () => done(true);
      const onCancel = () => done(false);
      const onKey = e => { if (e.key === 'Escape') done(false); };
      ok.addEventListener('click', onOk);
      cancel.addEventListener('click', onCancel);
      document.addEventListener('keydown', onKey);
      confirmOverlay.classList.add('open');
      cancel.focus();
    });
  }

  // ---------- recurring tasks ----------
  function nextDueDate(dateStr, repeat) {
    const p = dateStr.split('-').map(Number);
    const d = new Date(p[0], p[1] - 1, p[2]);
    if (repeat === 'daily') d.setDate(d.getDate() + 1);
    else if (repeat === 'weekly') d.setDate(d.getDate() + 7);
    else if (repeat === 'weekdays') { do { d.setDate(d.getDate() + 1); } while (d.getDay() === 0 || d.getDay() === 6); }
    else if (repeat === 'monthly') {
      const day = p[2];
      d.setDate(1);
      d.setMonth(d.getMonth() + 1);
      const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
      d.setDate(Math.min(day, last));
    } else return '';
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function spawnNextRepeat(item) {
    if (!item.repeat || !item.dueDate) return;
    let next = nextDueDate(item.dueDate, item.repeat);
    const today = todayDateString();
    while (next && next < today) next = nextDueDate(next, item.repeat);
    if (!next) return;
    const copy = JSON.parse(JSON.stringify(item));
    copy.id = uid();
    delete copy.ref;
    copy.done = false;
    copy.pending = false;
    copy.snoozeUntil = null;
    copy.wokeUp = false;
    copy.completedAt = null;
    copy.createdAt = Date.now();
    copy.dueDate = next;
    copy.remindAt = null;
    copy.subtasks = (item.subtasks || []).filter(x => x.type !== 'note').map(x => Object.assign({}, x, { id: uid(), done: false, dueDate: null }));
    todos.push(copy);
    return next;
  }

  const ARCHIVE_KEY = STORAGE_PREFIX + 'archive';
  let archivedTasks = [];

  // ---------- archiving old completed tasks (synced with the rest of your list) ----------
  const ARCHIVE_DAYS = 90;
  const archiveStatusEl = document.getElementById('archiveStatus');
  function archiveSay() {
    if (archiveStatusEl) archiveStatusEl.textContent = archivedTasks.length + ' task' + (archivedTasks.length === 1 ? '' : 's') + ' in the archive.';
  }

  async function archiveOldCompleted(manual) {
    const cutoff = Date.now() - ARCHIVE_DAYS * 86400000;
    const old = todos.filter(t => t.done && t.completedAt && t.completedAt < cutoff);
    if (!old.length) {
      if (manual) showToast('Nothing completed more than ' + ARCHIVE_DAYS + ' days ago.');
      return;
    }
    const have = new Set(archivedTasks.map(t => t.id));
    old.forEach(t => { if (!have.has(t.id)) archivedTasks.push(t); });
    const ids = new Set(old.map(t => t.id));
    todos = todos.filter(t => !ids.has(t.id));
    await queuedStorageSet(ARCHIVE_KEY, JSON.stringify(archivedTasks));
    render();
    save();
    archiveSay();
    showToast('Archived ' + old.length + ' completed task' + (old.length === 1 ? '' : 's') + ' older than ' + ARCHIVE_DAYS + ' days.');
  }

  async function restoreArchive() {
    if (!archivedTasks.length) { showToast('The archive is empty.'); return; }
    const have = new Set(todos.map(t => t.id));
    const n = archivedTasks.length;
    archivedTasks.forEach(t => { if (!have.has(t.id)) todos.push(t); });
    archivedTasks = [];
    await queuedStorageSet(ARCHIVE_KEY, JSON.stringify(archivedTasks));
    render();
    save();
    archiveSay();
    showToast('Restored ' + n + ' task' + (n === 1 ? '' : 's') + ' from the archive.');
  }

  document.getElementById('archiveNowBtn').addEventListener('click', () => archiveOldCompleted(true));
  document.getElementById('restoreArchiveBtn').addEventListener('click', restoreArchive);
  document.getElementById('settingsBtn').addEventListener('click', archiveSay);

  setTimeout(() => {
    try {
      const k = 'work_last_archive_run';
      if (Date.now() - (parseInt(localStorage.getItem(k), 10) || 0) < 86400000) return;
      localStorage.setItem(k, String(Date.now()));
    } catch (e) { /* storage unavailable: archive anyway */ }
    archiveOldCompleted(false);
  }, 8000);

  (function showWhoseList() {
    const u = (new URLSearchParams(location.search).get('u') || '').toLowerCase();
    const users = (window.TODO_CONFIG && TODO_CONFIG.users) || [];
    const me = users.find(x => x.id === u);
    const name = me ? me.name : u;
    if (!name) return;
    ['appLabelHeader', 'appLabelFooter'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.textContent = name;
    });
  })();

  window.addEventListener('todo-remote-update', async () => {
    try {
      const r = await storageGet(STORAGE_KEY);
      todos = r ? JSON.parse(r.value) : [];
      rememberFingerprints();
      const c = await storageGet(CATEGORIES_KEY);
      if (c) { const a = JSON.parse(c.value); if (Array.isArray(a)) categories = a; }
      const a2 = await storageGet(ASSIGNEES_KEY);
      if (a2) { const a = JSON.parse(a2.value); if (Array.isArray(a)) assignees = a; }
      const b = await storageGet(ASSIGNED_BY_KEY);
      if (b) { const a = JSON.parse(b.value); if (Array.isArray(a)) assignedByOptions = a; }
      const ar = await storageGet(ARCHIVE_KEY);
      if (ar) { const a = JSON.parse(ar.value); if (Array.isArray(a)) archivedTasks = a; }
      if (assignRefs()) save();
      populateCategorySelect(); renderCategoryList(); populateAssigneeChecklist(); renderAssigneeList(); populateAssignedBySelect(); renderAssignedByList();
      updateEncryptionUI();
      render();
    } catch (e) { /* keep what is on screen */ }
  });

  async function load() {
    try {
      const updatesResult = await storageGet(TASK_UPDATES_KEY);
      taskReminderUpdatesOn = !(updatesResult && updatesResult.value === 'off');
    } catch (e) { /* stays on */ }
    taskUpdatesToggle.checked = taskReminderUpdatesOn;
    try {
      const sizeResult = await storageGet(TASK_TEXT_SIZE_KEY);
      applyTaskTextSize(sizeResult ? sizeResult.value : 1);
    } catch (e) {
      applyTaskTextSize(1);
    }
    try {
      const layoutThemeResult = await storageGet(LAYOUT_THEME_KEY);
      const v = layoutThemeResult && layoutThemeResult.value;
      if (v === 'layout' || VALID_THEMES.includes(v)) layoutThemeSetting = v;
    } catch (e) { /* keep the layout's own colours */ }
    try {
      const layoutResult = await storageGet(LAYOUT_KEY);
      applyLayout(layoutResult && layoutResult.value ? layoutResult.value : 'original');
    } catch (e) {
      applyLayout('original');
    }
    try {
      const themeResult = await storageGet(THEME_KEY);
      applyTheme(themeResult && themeResult.value ? themeResult.value : 'auto');
    } catch (e) {
      applyTheme('auto');
    }
    try {
      const result = await storageGet(STORAGE_KEY);
      todos = result ? JSON.parse(result.value) : [];
    } catch (e) {
      todos = [];
    }
    rememberFingerprints();
    if (checkPendingDueDates()) {
      save();
    }
    try {
      const catResult = await storageGet(CATEGORIES_KEY);
      if (catResult) {
        const parsed = JSON.parse(catResult.value);
        if (Array.isArray(parsed)) categories = parsed;
      }
    } catch (e) {
      // keep default categories
    }
    sortAlpha(categories);
    try {
      const assigneeResult = await storageGet(ASSIGNEES_KEY);
      if (assigneeResult) {
        const parsed = JSON.parse(assigneeResult.value);
        if (Array.isArray(parsed)) assignees = parsed;
      }
    } catch (e) {
      // keep default assignees
    }
    sortAlpha(assignees);
    try {
      const assignedByResult = await storageGet(ASSIGNED_BY_KEY);
      if (assignedByResult) {
        const parsed = JSON.parse(assignedByResult.value);
        if (Array.isArray(parsed)) assignedByOptions = parsed;
      }
    } catch (e) {
      // keep default assignedByOptions
    }
    sortAlpha(assignedByOptions);
    try {
      const pwResult = await storageGet(PASSWORD_HASH_KEY);
      if (pwResult && pwResult.value) passwordHash = pwResult.value;
    } catch (e) {
      // no password set yet
    }
    try {
      const updatedResult = await storageGet(LOCAL_UPDATED_KEY);
      if (updatedResult && updatedResult.value) {
        localDataUpdatedAt = parseInt(updatedResult.value, 10) || 0;
      }
    } catch (e) {
      // no timestamp recorded yet
    }
    try {
      const lastExportResult = await storageGet(LAST_EXPORT_KEY);
      if (lastExportResult && lastExportResult.value) lastExportAt = parseInt(lastExportResult.value, 10) || 0;
    } catch (e) {
      // no export recorded yet
    }
    try {
      const reminderEmailResult = await storageGet(REMINDER_EMAIL_KEY);
      if (reminderEmailResult && reminderEmailResult.value) reminderEmailInput.value = reminderEmailResult.value;
    } catch (e) {
      // no saved email yet
    }
    try {
      const archResult = await storageGet(ARCHIVE_KEY);
      if (archResult && archResult.value) {
        const a = JSON.parse(archResult.value);
        if (Array.isArray(a)) archivedTasks = a;
      }
    } catch (e) {
      // no archive yet
    }
    if (assignRefs()) save();
    updateFooterStatus();
    populateCategorySelect();
    renderCategoryList();
    populateAssigneeChecklist();
    renderAssigneeList();
    populateAssignedBySelect();
    renderAssignedByList();
    updateSecurityUI();
    updateEncryptionUI();
    // the passphrase already guards an encrypted list, so don't ask for the password as well
    if (passwordHash && !encryptionOn()) {
      showLock();
    }
    render();
    document.documentElement.classList.remove('booting');
    if (!passwordHash || encryptionOn()) {
      maybeShowDueSummary();
    }
    startReminders();
  }

  async function saveCategories() {
    await queuedStorageSet(CATEGORIES_KEY, JSON.stringify(categories));
  }

  async function saveAssignees() {
    await queuedStorageSet(ASSIGNEES_KEY, JSON.stringify(assignees));
  }

  async function saveAssignedByOptions() {
    await queuedStorageSet(ASSIGNED_BY_KEY, JSON.stringify(assignedByOptions));
  }

  let saveInFlight = false;
  let savePending = false;

  async function save() {
    if (saveInFlight) {
      savePending = true;
      return;
    }
    saveInFlight = true;
    try {
      localDataUpdatedAt = Date.now();
      assignRefs();
      stampUpdated();
      await queuedStorageSet(STORAGE_KEY, JSON.stringify(todos));
      await queuedStorageSet(LOCAL_UPDATED_KEY, String(localDataUpdatedAt));
      showSavedNote();
    } finally {
      saveInFlight = false;
      if (savePending) {
        savePending = false;
        save();
      }
    }
  }

  // the task pop-up's "Saved" note; the element is rebuilt on every render, so look it up each time
  let savedNoteTimer = null;
  function showSavedNote() {
    const el = document.getElementById('savedNote');
    if (!el) return;
    el.textContent = '✓ Saved';
    el.classList.add('just-saved');
    clearTimeout(savedNoteTimer);
    savedNoteTimer = setTimeout(() => {
      const now = document.getElementById('savedNote');
      if (now) { now.textContent = '✓ Changes save automatically'; now.classList.remove('just-saved'); }
    }, 2000);
  }

  function debounce(fn, delay) {
    let timer = null;
    return (...args) => {
      clearTimeout(timer);
      timer = setTimeout(() => fn(...args), delay);
    };
  }

  const debouncedSave = debounce(save, 600);

  function getGroupInfo(item, sortField) {
    if (sortField === 'priority') {
      const p = item.priority || 'medium';
      return { key: p, label: p.charAt(0).toUpperCase() + p.slice(1) + ' Priority' };
    }
    if (sortField === 'category') {
      const c = item.category || '';
      return { key: c, label: c || 'No Category' };
    }
    if (sortField === 'due') {
      const d = item.dueDate || '';
      return { key: d, label: d ? formatDate(d) : 'No Due Date' };
    }
    if (sortField === 'assignee') {
      const list = item.assignees || (item.assignedTo ? [item.assignedTo] : []);
      const a = list.join(', ');
      return { key: a, label: a || 'Unassigned' };
    }
    if (sortField === 'updated') {
      const days = Math.floor((Date.now() - lastTouched(item)) / 86400000);
      if (days >= 30) return { key: 'u30', label: 'Not touched in 30+ days' };
      if (days >= 14) return { key: 'u14', label: 'Not touched in 14–29 days' };
      if (days >= 7) return { key: 'u7', label: 'Not touched in 7–13 days' };
      return { key: 'u0', label: 'Updated in the last 7 days' };
    }
    return null;
  }

  function render() {
    assignRefs(); // a task just added shows its reference straight away (saved with the next save)
    listEl.innerHTML = '';
    const prevEditScroll = taskEditBody.scrollTop;
    taskEditBody.innerHTML = '';
    taskEditFooter.innerHTML = '';
    let editingItem = null;

    const priorityOrder = { high: 0, medium: 1, low: 2 };
    const sortComparators = {
      // within each priority: overdue (oldest first), then due today, then everything else as it was.
      // A task counts as overdue or due today when it is, or when one of its open subtasks is.
      priority: (a, b) => {
        const ownUrgency = t => {
          if (t.done || !t.dueDate) return 2;
          if (t.dueDate === todayStr) return 1;
          return isPastDue(t.dueDate) ? 0 : 2;
        };
        const urgency = t => {
          const sub = openSubtaskDue(t);
          return Math.min(ownUrgency(t), sub ? (sub === todayStr ? 1 : 0) : 2);
        };
        // for overdue tasks: the oldest overdue date, the task's own or a subtask's
        const overdueSince = t => {
          const own = ownUrgency(t) === 0 ? String(t.dueDate) : null;
          const sub = openSubtaskDue(t);
          const subOverdue = sub && sub < todayStr ? sub : null;
          return own && subOverdue ? (own < subOverdue ? own : subOverdue) : (own || subOverdue || '');
        };
        const byPriority = priorityOrder[a.priority || 'medium'] - priorityOrder[b.priority || 'medium'];
        if (byPriority) return byPriority;
        const byUrgency = urgency(a) - urgency(b);
        if (byUrgency) return byUrgency;
        return urgency(a) === 0 ? overdueSince(a).localeCompare(overdueSince(b)) : 0;
      },
      due: (a, b) => {
        if (!a.dueDate && !b.dueDate) return 0;
        if (!a.dueDate) return 1;
        if (!b.dueDate) return -1;
        return String(a.dueDate).localeCompare(String(b.dueDate));
      },
      category: (a, b) => {
        const catA = (a.category || '').toLowerCase();
        const catB = (b.category || '').toLowerCase();
        if (!catA && !catB) return 0;
        if (!catA) return 1;
        if (!catB) return -1;
        return catA.localeCompare(catB);
      },
      assignee: (a, b) => {
        const asA = ((a.assignees && a.assignees.join(', ')) || a.assignedTo || '').toLowerCase();
        const asB = ((b.assignees && b.assignees.join(', ')) || b.assignedTo || '').toLowerCase();
        if (!asA && !asB) return 0;
        if (!asA) return 1;
        if (!asB) return -1;
        return asA.localeCompare(asB);
      },
      name: (a, b) => String(a.text || '').toLowerCase().localeCompare(String(b.text || '').toLowerCase()),
      // longest untouched first
      updated: (a, b) => lastTouched(a) - lastTouched(b)
    };
    const todayStr = todayDateString();
    // the task open in its window stays on screen while you work on it, even once an edit means it no longer
    // matches the filter or search (adding a note to an "Untouched 7d+" task used to close it straight away)
    const keptOpen = t => expandedIds.has(t.id);
    const visible = todos
      .filter(t => {
        // Overdue/Due Today filters match by date alone, including tasks that
        // are currently pending or sleeping - being asleep doesn't make a
        // task any less overdue, so it shouldn't be hidden from this view.
        if (page === 'active' && filterMode === 'dueToday') return !t.done && (t.dueDate === todayStr || keptOpen(t));
        if (page === 'active' && filterMode === 'overdue') return !t.done && (isPastDue(t.dueDate) || keptOpen(t));
        if (filterMode === 'stale' && STALE_PAGES.includes(page)) return onTab(t, page) && (isUntouched(t) || keptOpen(t));
        if (filterMode === 'asleep' && STALE_PAGES.includes(page)) return isAsleep(t) || (keptOpen(t) && !t.done);
        if (page === 'today') return isTodayTask(t);
        if (page === 'done') return t.done;
        if (page === 'pending') return !t.done && t.pending;
        if (page === 'all') return !t.done;
        return !t.done && !t.pending;
      })
      .filter(t => {
        if (!searchTerm || keptOpen(t)) return true;
        const hay = [t.ref || '', t.text, t.summary, t.category, (t.assignees || []).join(' '), t.assignedTo, t.assignedBy,
          (t.subtasks || []).map(x => x.text).join(' ')].join(' ').toLowerCase();
        return searchTerm.split(/\s+/).every(w => hay.includes(w));
      })
      .sort(sortComparators[sortBy] || sortComparators.priority);

    const filterIndicator = document.getElementById('filterIndicator');
    const filterIndicatorText = document.getElementById('filterIndicatorText');
    if (filterMode && (page === 'active' || (TAB_FILTERS.includes(filterMode) && STALE_PAGES.includes(page)))) {
      filterIndicator.style.display = 'flex';
      const filterNames = { dueToday: 'Due today', overdue: 'Overdue', stale: 'Not touched in ' + STALE_DAYS + '+ days', asleep: 'Asleep' };
      const where = filterMode === 'stale' && page === 'pending' ? ' in Pending' : filterMode === 'stale' && page === 'all' ? ' in All' : '';
      filterIndicatorText.textContent = 'Showing: ' + filterNames[filterMode] + where + ' (' + visible.length + ')';
    } else {
      filterIndicator.style.display = 'none';
    }

    document.getElementById('dueTodayStat').classList.toggle('filter-active', filterMode === 'dueToday');
    document.getElementById('overdueStat').classList.toggle('filter-active', filterMode === 'overdue');
    document.getElementById('dueTodayTopTrigger').classList.toggle('filter-active', filterMode === 'dueToday');
    document.getElementById('overdueTopTrigger').classList.toggle('filter-active', filterMode === 'overdue');
    document.getElementById('staleTrigger').classList.toggle('filter-active', filterMode === 'stale');
    document.getElementById('asleepTrigger').classList.toggle('filter-active', filterMode === 'asleep');
    // tell screen readers these are on/off switches
    document.querySelectorAll('.toolbar-chips .filter-trigger').forEach(b => b.setAttribute('aria-pressed', b.classList.contains('filter-active') ? 'true' : 'false'));

    listHeader.style.display = visible.length === 0 ? 'none' : 'grid';
    listHeader.classList.toggle('grid-done', page === 'done');
    lhCompleted.style.display = page === 'done' ? 'block' : 'none';
    listHeader.classList.toggle('grid-pending', page === 'pending');
    lhSleep.style.display = page === 'pending' ? 'block' : 'none';

    if (visible.length === 0) {
      emptyMsg.textContent = searchTerm
        ? 'No tasks match "' + searchInput.value.trim() + '".'
        : page === 'today'
        ? 'Nothing overdue, due today or starred. Star a task (☆ in its window) to add it here, or see the To-do tab for everything else.'
        : page === 'active'
        ? (filterMode ? 'No tasks match this filter.' : 'Nothing on the list. Click + New Task (or press N) to add one.')
        : page === 'all'
          ? 'No open tasks. Click + New Task (or press N) to add one.'
        : page === 'pending'
          ? 'No pending tasks.'
          : 'No completed tasks yet.';
      emptyMsg.style.display = 'block';
    } else {
      emptyMsg.style.display = 'none';
      let previousGroupKey = null;
      visible.forEach((item, idx) => {
        const group = getGroupInfo(item, sortBy);
        if (group && group.key !== previousGroupKey) {
          const divider = document.createElement('li');
          divider.className = 'group-divider' + (idx === 0 ? ' first' : '');
          const dividerLabel = document.createElement('span');
          dividerLabel.textContent = group.label;
          divider.appendChild(dividerLabel);
          listEl.appendChild(divider);
          previousGroupKey = group.key;
        }

        const li = document.createElement('li');
        const isDueToday = !item.done && item.dueDate === todayDateString();
        const isRowOverdue = !item.done && isPastDue(item.dueDate);
        li.className = 'item prio-' + (item.priority || 'medium') + (item.done ? ' done' : '') + (isDueToday ? ' due-today' : '') + (isRowOverdue ? ' overdue-row' : '') +
          (selectMode && selectedIds.has(item.id) ? ' selected' : '');
        li.dataset.id = item.id;
        li.dataset.group = group ? String(group.key) : '';

        const box = document.createElement('div');
        box.className = 'box';
        box.innerHTML = '<svg viewBox="0 0 24 24"><polyline points="4 12 10 18 20 6"/></svg>';
        box.setAttribute('role', 'checkbox');
        box.setAttribute('aria-checked', item.done ? 'true' : 'false');
        box.setAttribute('aria-label', (item.done ? 'Mark not done: ' : 'Mark done: ') + item.text);
        box.addEventListener('click', () => (selectMode ? toggleSelected(item.id) : toggle(item.id)));

        const taskText = document.createElement('div');
        taskText.className = 'task-text' + (item.priority === 'high' ? ' high-priority' : '');
        if (TASK_REFS && item.ref) {
          const refTag = document.createElement('span');
          refTag.className = 'task-ref';
          refTag.textContent = item.ref;
          refTag.title = 'Reference: created ' + formatDate(item.createdAt);
          taskText.appendChild(refTag);
        }
        if (item.starred && !item.done) {
          const star = document.createElement('span');
          star.className = 'star-mark';
          star.textContent = '★ ';
          star.title = 'Starred for Today';
          taskText.appendChild(star);
        }
        if (item.remindAt && !item.done) {
          const bell = document.createElement('span');
          bell.className = 'reminder-mark';
          bell.textContent = '🔔 ';
          bell.title = 'Reminder: ' + formatReminder(item.remindAt);
          taskText.appendChild(bell);
        }
        const taskTextLabel = document.createElement('span');
        taskTextLabel.textContent = item.text;
        taskText.appendChild(taskTextLabel);
        const realSubtasks = (item.subtasks || []).filter(s => s.type !== 'note');
        if (realSubtasks.length) {
          const doneCount = realSubtasks.filter(s => s.done).length;
          const progress = document.createElement('span');
          // the pill turns red or blue when an open subtask is overdue or due today
          const subStates = realSubtasks.map(subtaskDueState);
          const subFlag = subStates.includes('overdue') ? 'overdue' : subStates.includes('today') ? 'today' : '';
          progress.className = 'subtask-progress' + (doneCount === realSubtasks.length ? ' all-done' : '') + (subFlag ? ' sub-' + subFlag : '');
          progress.textContent = '✓ ' + doneCount + '/' + realSubtasks.length;
          progress.title = doneCount + ' of ' + realSubtasks.length + ' subtasks done' +
            (subFlag === 'overdue' ? ', and a subtask is overdue' : subFlag === 'today' ? ', and a subtask is due today' : '');
          taskText.appendChild(progress);
        }

        const tagPieces = (tag, pieces) => {
          pieces.filter(Boolean).forEach((p, i) => {
            if (i) tag.appendChild(document.createTextNode(' '));
            const s = document.createElement('span');
            s.className = 'tag-piece';
            s.textContent = p;
            tag.appendChild(s);
          });
        };
        const categoryCell = document.createElement('div');
        categoryCell.className = 'cell cell-category';
        if (item.category) {
          const categoryTag = document.createElement('span');
          categoryTag.className = 'category-tag';
          categoryTag.textContent = item.category;
          categoryCell.appendChild(categoryTag);
        }
        if (!item.done && item.pending && (page === 'active' || page === 'today' || page === 'all')) {
          const sleepTag = document.createElement('span');
          sleepTag.className = 'category-tag sleep-tag';
          tagPieces(sleepTag, item.snoozeUntil ? ['\u263E Asleep till', toUKDateShort(item.snoozeUntil)] : ['\u23F8 Pending']);
          categoryCell.appendChild(sleepTag);
        }
        if (!item.done && !item.pending && item.wokeUp && (page === 'active' || page === 'today' || page === 'all')) {
          const wokeTag = document.createElement('span');
          wokeTag.className = 'category-tag woke-tag';
          // words kept in pieces that don't break, so a narrow column wraps it as "Woke up / 24 Nov"
          tagPieces(wokeTag, ['⏰ Woke up', item.wokeAt ? toUKDateShort(item.wokeAt) : '']);
          wokeTag.title = 'This task has woken up from sleep. Click to dismiss this marker.';
          wokeTag.addEventListener('click', e => {
            e.stopPropagation();
            item.wokeUp = false;
            save();
            render();
          });
          categoryCell.appendChild(wokeTag);
        }

        const itemAssignees = item.assignees || (item.assignedTo ? [item.assignedTo] : []);
        const assigneeCell = document.createElement('div');
        assigneeCell.className = 'cell cell-assignee';
        if (itemAssignees.length > 0) {
          const assigneeTag = document.createElement('span');
          assigneeTag.className = 'category-tag';
          assigneeTag.textContent = itemAssignees.join(', ');
          assigneeTag.title = itemAssignees.join(', ');
          assigneeCell.appendChild(assigneeTag);
        }

        const dueCell = document.createElement('div');
        dueCell.className = 'cell cell-due';
        if (item.dueDate) {
          const isOverdue = !item.done && isPastDue(item.dueDate);
          dueCell.className += ' created' + (isOverdue ? ' overdue' : '');
          dueCell.textContent = item.done ? formatDate(item.dueDate) : formatDue(item.dueDate);
        }

        const priorityTag = document.createElement('span');
        const priority = item.priority || 'medium';
        priorityTag.className = 'priority-tag ' + priority;
        priorityTag.textContent = priority;

        const stamp = document.createElement('div');
        stamp.className = 'stamp';
        stamp.textContent = 'done';

        const row = document.createElement('div');
        row.className = 'row';
        row.appendChild(box);
        row.appendChild(taskText);
        const summaryText = String(item.summary || '').trim();
        if (summaryText) {
          const summaryLine = document.createElement('div');
          summaryLine.className = 'task-summary';
          summaryLine.textContent = summaryText;
          summaryLine.title = summaryText;
          row.appendChild(summaryLine);
        }
        // small titles on the card's bottom line (shown in the Sage layout only)
        const cellTitle = text => {
          const s = document.createElement('span');
          s.className = 'cell-title';
          s.textContent = text + ' ';
          return s;
        };
        const categoryTagEl = categoryCell.querySelector('.category-tag:not(.sleep-tag):not(.woke-tag)');
        if (item.category && categoryTagEl) categoryCell.insertBefore(cellTitle('Category'), categoryTagEl);
        if (assigneeCell.firstChild) assigneeCell.insertBefore(cellTitle('Assigned to'), assigneeCell.firstChild);
        // dates sit in a small box (styled like the category tag in Sage; plain text elsewhere)
        const dateBox = text => {
          const s = document.createElement('span');
          s.className = 'cell-date';
          s.textContent = text;
          return s;
        };
        if (item.dueDate) {
          const dueText = dueCell.textContent;
          dueCell.textContent = '';
          dueCell.appendChild(cellTitle('Due'));
          dueCell.appendChild(dateBox(dueText));
        }
        const updatedCell = document.createElement('div');
        updatedCell.className = 'cell cell-updated';
        if (item.updatedAt) {
          updatedCell.appendChild(cellTitle('Last updated'));
          updatedCell.appendChild(dateBox(formatDate(item.updatedAt)));
        }
        // in Sage, anything not filled in shows as "N/A" (hidden in the other layouts)
        const markNA = (cell, title) => {
          cell.classList.add('cell-na');
          const na = dateBox('N/A');
          na.classList.add('na-box');
          cell.insertBefore(na, cell.firstChild);
          cell.insertBefore(cellTitle(title), na);
        };
        if (!item.category) markNA(categoryCell, 'Category');
        if (!itemAssignees.length) markNA(assigneeCell, 'Assigned to');
        if (!item.dueDate) markNA(dueCell, 'Due');
        if (!item.updatedAt) markNA(updatedCell, 'Last updated');

        row.appendChild(categoryCell);
        row.appendChild(assigneeCell);
        row.appendChild(dueCell);
        row.appendChild(updatedCell);

        if (page === 'done') {
          row.classList.add('grid-done');
          const completedCell = document.createElement('div');
          completedCell.className = 'cell cell-completed';
          if (item.done && item.completedAt) {
            completedCell.className += ' created';
            completedCell.textContent = 'Done ' + formatDate(item.completedAt);
          }
          row.appendChild(completedCell);
        }

        if (page === 'pending') {
          row.classList.add('grid-pending');
          const sleepCell = document.createElement('div');
          sleepCell.className = 'cell cell-sleep' + (item.snoozeUntil ? '' : ' no-timer');
          if (item.snoozeUntil) {
            // "Wakes up on" labels the date wherever the column title isn't on screen (narrow windows, Sage, Pinboard)
            const wakeLabel = document.createElement('span');
            wakeLabel.className = 'sleep-label';
            wakeLabel.textContent = 'Wakes up on ';
            sleepCell.appendChild(wakeLabel);
            sleepCell.appendChild(document.createTextNode(toUKDateShort(item.snoozeUntil)));
            sleepCell.title = 'Wakes up on ' + toUKDateShort(item.snoozeUntil);
          } else {
            sleepCell.textContent = 'No timer';
          }
          row.appendChild(sleepCell);
        }

        row.appendChild(priorityTag);
        row.appendChild(stamp);
        if (page === 'pending' && item.pendingSince) {
          const sinceLine = document.createElement('div');
          sinceLine.className = 'pending-since';
          const sinceLabel = document.createElement('span');
          sinceLabel.className = 'pending-since-label';
          sinceLabel.textContent = 'Moved to Pending ';
          sinceLine.appendChild(sinceLabel);
          sinceLine.appendChild(document.createTextNode(formatDate(item.pendingSince)));
          row.appendChild(sinceLine);
        }
        li.appendChild(row);

        // a click anywhere on the row opens the task (or selects it in select mode);
        // the tick box and the small "Woke up" marker keep their own clicks
        li.addEventListener('click', e => {
          if (e.target.closest('.box, .woke-tag, button, a, input, select, textarea')) return;
          if (selectMode) toggleSelected(item.id); else toggleExpanded(item.id);
        });

        if (expandedIds.has(item.id)) {
          const panel = document.createElement('div');
          panel.className = 'notes-panel';

          const editFields = document.createElement('div');
          editFields.className = 'edit-fields';

          const editName = document.createElement('input');
          editName.type = 'text';
          editName.className = 'edit-name';
          editName.value = item.text;
          editName.maxLength = 280;
          editName.addEventListener('input', () => {
            item.text = editName.value;
            taskTextLabel.textContent = editName.value;
            setEditTitle(item, editName.value);
            debouncedSave();
          });

          const editSummary = document.createElement('input');
          editSummary.type = 'text';
          editSummary.className = 'edit-summary';
          editSummary.value = item.summary || '';
          editSummary.maxLength = 120;
          editSummary.placeholder = 'One line on what this task is about (optional)';
          editSummary.addEventListener('input', () => {
            item.summary = editSummary.value;
            debouncedSave();
          });

          const editRemind = document.createElement('input');
          editRemind.type = 'datetime-local';
          editRemind.className = 'edit-due edit-remind';
          editRemind.value = item.remindAt || '';
          const calendarBtn = document.createElement('button');
          calendarBtn.type = 'button';
          calendarBtn.className = 'star-toggle reminder-calendar-btn';
          calendarBtn.textContent = 'Add to calendar';
          calendarBtn.title = 'Save a calendar file for this reminder. Your calendar can alert you even when this app is closed.';
          calendarBtn.disabled = !item.remindAt;
          calendarBtn.addEventListener('click', () => downloadCalendarFile(item));
          // no re-render here: the box changes while a time is still being typed into it
          editRemind.addEventListener('change', () => {
            item.remindAt = editRemind.value || null;
            calendarBtn.disabled = !item.remindAt;
            if (item.remindAt) askNotificationPermission();
            save();
          });

          const editMetaRow = document.createElement('div');
          editMetaRow.className = 'edit-meta-row';

          const editDue = document.createElement('input');
          editDue.type = 'date';
          editDue.className = 'edit-due';
          editDue.value = item.dueDate || '';
          editDue.addEventListener('change', () => {
            item.dueDate = editDue.value || '';
            save();
            render();
          });

          const editPriority = document.createElement('select');
          editPriority.className = 'edit-priority';
          ['high', 'medium', 'low'].forEach(p => {
            const opt = document.createElement('option');
            opt.value = p;
            opt.textContent = p.charAt(0).toUpperCase() + p.slice(1);
            if ((item.priority || 'medium') === p) opt.selected = true;
            editPriority.appendChild(opt);
          });
          editPriority.addEventListener('change', () => {
            item.priority = editPriority.value;
            save();
            render();
          });

          const editCategory = document.createElement('select');
          editCategory.className = 'edit-category';
          const noCatOpt = document.createElement('option');
          noCatOpt.value = '';
          noCatOpt.textContent = 'No category';
          if (!item.category) noCatOpt.selected = true;
          editCategory.appendChild(noCatOpt);
          categories.forEach(cat => {
            const opt = document.createElement('option');
            opt.value = cat;
            opt.textContent = cat;
            if (item.category === cat) opt.selected = true;
            editCategory.appendChild(opt);
          });
          editCategory.addEventListener('change', () => {
            item.category = editCategory.value;
            save();
            render();
          });

          if (!item.assignees) {
            item.assignees = item.assignedTo ? [item.assignedTo] : [];
          }

          const editAssigneeField = document.createElement('div');
          editAssigneeField.className = 'assignee-field';

          const editAssigneeLabel = document.createElement('div');
          editAssigneeLabel.className = 'assignee-field-label';
          editAssigneeLabel.textContent = 'Assigned to';

          const editAssigneeChecklist = document.createElement('div');
          editAssigneeChecklist.className = 'assignee-checklist';

          if (assignees.length === 0) {
            const noneMsg = document.createElement('div');
            noneMsg.className = 'assignee-checklist-empty';
            noneMsg.textContent = 'No one added yet (Settings \u2192 Assigned To).';
            editAssigneeChecklist.appendChild(noneMsg);
          }

          assignees.forEach(person => {
            const label = document.createElement('label');
            label.className = 'assignee-checkbox-row';

            const checkbox = document.createElement('input');
            checkbox.type = 'checkbox';
            checkbox.checked = item.assignees.includes(person);
            checkbox.addEventListener('change', () => {
              if (checkbox.checked) {
                if (!item.assignees.includes(person)) item.assignees.push(person);
              } else {
                item.assignees = item.assignees.filter(p => p !== person);
              }
              item.assignedTo = item.assignees[0] || '';
              save();
              render();
            });

            const nameSpan = document.createElement('span');
            nameSpan.textContent = person;

            label.appendChild(checkbox);
            label.appendChild(nameSpan);
            editAssigneeChecklist.appendChild(label);
          });

          editAssigneeField.appendChild(editAssigneeLabel);
          editAssigneeField.appendChild(editAssigneeChecklist);

          const editAssignedByField = document.createElement('div');
          editAssignedByField.className = 'assignee-field';

          const editAssignedByLabel = document.createElement('div');
          editAssignedByLabel.className = 'assignee-field-label';
          editAssignedByLabel.textContent = 'Assigned by / from';

          const editAssignedBy = document.createElement('select');
          editAssignedBy.className = 'edit-category';
          const noAssignedByOpt = document.createElement('option');
          noAssignedByOpt.value = '';
          noAssignedByOpt.textContent = 'Unassigned';
          if (!item.assignedBy) noAssignedByOpt.selected = true;
          editAssignedBy.appendChild(noAssignedByOpt);
          assignedByOptions.forEach(person => {
            const opt = document.createElement('option');
            opt.value = person;
            opt.textContent = person;
            if (item.assignedBy === person) opt.selected = true;
            editAssignedBy.appendChild(opt);
          });
          editAssignedBy.addEventListener('change', () => {
            item.assignedBy = editAssignedBy.value;
            save();
            render();
          });

          editAssignedByField.appendChild(editAssignedByLabel);
          editAssignedByField.appendChild(editAssignedBy);

          const editRepeat = document.createElement('select');
          editRepeat.className = 'edit-category';
          [['', 'No repeat'], ['daily', 'Daily'], ['weekdays', 'Weekdays'], ['weekly', 'Weekly'], ['monthly', 'Monthly']].forEach(([v, label]) => {
            const opt = document.createElement('option');
            opt.value = v;
            opt.textContent = label;
            if ((item.repeat || '') === v) opt.selected = true;
            editRepeat.appendChild(opt);
          });
          editRepeat.title = 'Repeating tasks need a due date';
          editRepeat.addEventListener('change', () => {
            item.repeat = editRepeat.value;
            if (item.repeat && !item.dueDate) showToast('Add a due date so the repeat knows when the next one is due.');
            save();
            render();
          });

          const starBtn = document.createElement('button');
          starBtn.type = 'button';
          starBtn.className = 'star-toggle' + (item.starred ? ' on' : '');
          starBtn.textContent = item.starred ? '★ Starred for Today' : '☆ Star for Today';
          starBtn.setAttribute('aria-pressed', item.starred ? 'true' : 'false');
          starBtn.addEventListener('click', () => {
            item.starred = !item.starred;
            save();
            render();
          });

          // every field gets a visible label. The wrapper is a div, not a <label>: some browsers turn a
          // click inside a label-wrapped date box into two clicks, opening and instantly closing the calendar.
          const field = (labelText, el) => {
            const wrap = document.createElement('div');
            wrap.className = 'field';
            const cap = document.createElement('label');
            cap.className = 'field-label';
            cap.textContent = labelText;
            if (!el.id) el.id = 'f' + uid();
            cap.htmlFor = el.id;
            wrap.appendChild(cap);
            wrap.appendChild(el);
            return wrap;
          };

          editMetaRow.appendChild(field('Due date', editDue));
          editMetaRow.appendChild(field('Priority', editPriority));
          editMetaRow.appendChild(field('Category', editCategory));
          editMetaRow.appendChild(field('Repeat', editRepeat));

          const nameRow = document.createElement('div');
          nameRow.className = 'edit-name-row';
          nameRow.appendChild(field('Task', editName));
          nameRow.appendChild(starBtn);
          if (emailTaskOn) nameRow.appendChild(buildEmailMenu(item));
          // send another account holder a message about this task
          if (((window.TODO_CONFIG && TODO_CONFIG.users) || []).length > 1) {
            const messageBtn = document.createElement('button');
            messageBtn.type = 'button';
            messageBtn.className = 'star-toggle task-message-btn';
            messageBtn.textContent = '💬 Message';
            messageBtn.title = 'Send someone a message about this task';
            messageBtn.addEventListener('click', () => { if (window.startTaskMessage) window.startTaskMessage(item); });
            nameRow.appendChild(messageBtn);
          }

          editFields.appendChild(nameRow);
          editFields.appendChild(field('Summary', editSummary));
          editFields.appendChild(editMetaRow);
          const remindRow = document.createElement('div');
          remindRow.className = 'edit-name-row';
          remindRow.appendChild(field('Remind me', editRemind));
          remindRow.appendChild(calendarBtn);
          editFields.appendChild(remindRow);
          editFields.appendChild(editAssigneeField);
          editFields.appendChild(editAssignedByField);

          if (!item.subtasks) {
            item.subtasks = item.notesList
              ? item.notesList.map(n => ({ id: uid(), text: n.text, done: false, createdAt: n.createdAt || item.createdAt }))
              : (item.notes ? [{ id: uid(), text: item.notes, done: false, createdAt: item.createdAt }] : []);
          }

          const subtaskListTitle = document.createElement('div');
          subtaskListTitle.className = 'subtask-list-title';
          subtaskListTitle.textContent = 'Subtasks / Notes';

          const subtaskList = document.createElement('div');
          subtaskList.className = 'subtask-list';

          item.subtasks.forEach(sub => {
            const isNote = sub.type === 'note';
            const subRow = document.createElement('div');
            subRow.className = 'subtask-item' + (sub.done ? ' done' : '') + (isNote ? ' note-entry' : '');

            let subBox = null;
            if (isNote) {
              subBox = document.createElement('div');
              subBox.className = 'subtask-note-icon';
              subBox.textContent = 'NOTE';
              subBox.title = 'This is a note (no checkbox)';
            } else {
              subBox = document.createElement('div');
              subBox.className = 'subtask-box';
              subBox.innerHTML = '<svg viewBox="0 0 24 24"><polyline points="4 12 10 18 20 6"/></svg>';
              subBox.addEventListener('click', () => {
                sub.done = !sub.done;
                save();
                render();
              });
            }

            const subText = document.createElement('div');
            subText.className = 'subtask-text';
            setNoteContent(subText, sub.text);
            subText.title = 'Click to edit';
            subText.addEventListener('click', e => {
              if (e.target.closest('a')) return;   // a link opens the page, not the editor
              const editInput = document.createElement('textarea');
              editInput.className = 'subtask-edit-input';
              editInput.maxLength = 5000;
              editInput.rows = 3;
              editInput.value = sub.text;
              enableSpellcheck(editInput);
              if (richNotesOn) {
                const editWrap = document.createElement('div');
                editWrap.className = 'subtask-edit-wrap';
                editWrap.appendChild(buildFormatBar(editInput));
                editWrap.appendChild(editInput);
                subRow.replaceChild(editWrap, subText);
              } else {
                subRow.replaceChild(editInput, subText);
              }
              editInput.focus();
              editInput.select();

              const commit = () => {
                const value = editInput.value.trim();
                if (value) sub.text = value;
                save();
                render();
              };
              editInput.addEventListener('blur', commit);
              editInput.addEventListener('keydown', e => {
                if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); editInput.blur(); }
                if (e.key === 'Escape') { e.stopPropagation(); editInput.value = sub.text; editInput.blur(); }
              });
            });

            const subDate = buildEntryDate(sub, item.createdAt, () => {
              save();
              render();
              showToast('Date changed to ' + formatDate(sub.createdAt) + '.');
            });

            const isConfirming = confirmingSubtaskDelete.has(sub.id);

            const subTypeToggle = document.createElement('button');
            subTypeToggle.type = 'button';
            subTypeToggle.className = 'subtask-type-toggle';
            subTypeToggle.title = isNote ? 'Change to Subtask (adds a checkbox)' : 'Change to Note (removes the checkbox)';
            subTypeToggle.textContent = isNote ? '\u2192 Subtask' : '\u2192 Note';
            subTypeToggle.addEventListener('click', () => {
              sub.type = isNote ? 'subtask' : 'note';
              if (sub.type === 'note') { sub.done = false; sub.dueDate = null; }
              save();
              render();
            });
            const subDue = isNote ? null : buildSubtaskDue(sub, () => { save(); render(); });

            const subDelete = document.createElement('button');
            subDelete.type = 'button';
            subDelete.className = 'subtask-delete' + (isConfirming ? ' confirming' : '');
            subDelete.setAttribute('aria-label', isConfirming ? 'Confirm delete subtask' : 'Delete subtask');
            subDelete.title = isConfirming ? 'Click again to delete' : 'Delete subtask';
            subDelete.textContent = isConfirming ? 'Confirm?' : '\u2715';
            subDelete.addEventListener('click', () => {
              if (confirmingSubtaskDelete.has(sub.id)) {
                item.subtasks = item.subtasks.filter(s => s.id !== sub.id);
                confirmingSubtaskDelete.delete(sub.id);
                save();
                render();
              } else {
                confirmingSubtaskDelete.add(sub.id);
                render();
              }
            });

            let subCancel = null;
            if (isConfirming) {
              subCancel = document.createElement('button');
              subCancel.type = 'button';
              subCancel.className = 'subtask-cancel-delete';
              subCancel.textContent = 'Cancel';
              subCancel.addEventListener('click', () => {
                confirmingSubtaskDelete.delete(sub.id);
                render();
              });
            }

            subRow.appendChild(subDate);
            subRow.appendChild(subBox);
            subRow.appendChild(subText);
            if (subDue) subRow.appendChild(subDue);
            subRow.appendChild(subTypeToggle);
            subRow.appendChild(subDelete);
            if (subCancel) subRow.appendChild(subCancel);
            subtaskList.appendChild(subRow);
          });

          if (item.subtasks.length === 0) {
            const emptySub = document.createElement('div');
            emptySub.className = 'subtask-empty';
            emptySub.textContent = 'No Subtasks / Notes yet.';
            subtaskList.appendChild(emptySub);
          }

          const addSubtaskRow = document.createElement('div');
          addSubtaskRow.className = 'add-subtask-row';

          const entryTypeRow = document.createElement('div');
          entryTypeRow.className = 'entry-type-row';

          const currentEntryType = addEntryTypeByItem[item.id] || 'subtask';

          const subtaskTypeBtn = document.createElement('button');
          subtaskTypeBtn.type = 'button';
          subtaskTypeBtn.className = 'entry-type-btn' + (currentEntryType === 'subtask' ? ' selected' : '');
          subtaskTypeBtn.textContent = 'Subtask';

          const noteTypeBtn = document.createElement('button');
          noteTypeBtn.type = 'button';
          noteTypeBtn.className = 'entry-type-btn' + (currentEntryType === 'note' ? ' selected' : '');
          noteTypeBtn.textContent = 'Note';

          // the due date for the subtask being typed (kept per task while the window re-draws)
          const draftDue = subtaskDueDrafts[item.id] || (subtaskDueDrafts[item.id] = { dueDate: null });
          const draftDueWrap = buildDraftDue(draftDue);
          draftDueWrap.hidden = currentEntryType === 'note';

          subtaskTypeBtn.addEventListener('click', () => {
            addEntryTypeByItem[item.id] = 'subtask';
            subtaskTypeBtn.classList.add('selected');
            noteTypeBtn.classList.remove('selected');
            draftDueWrap.hidden = false;
          });
          noteTypeBtn.addEventListener('click', () => {
            addEntryTypeByItem[item.id] = 'note';
            noteTypeBtn.classList.add('selected');
            subtaskTypeBtn.classList.remove('selected');
            draftDueWrap.hidden = true;
          });

          entryTypeRow.appendChild(subtaskTypeBtn);
          entryTypeRow.appendChild(noteTypeBtn);
          entryTypeRow.appendChild(draftDueWrap);

          const addSubtaskInput = document.createElement('textarea');
          addSubtaskInput.placeholder = 'Add a subtask or note... (Enter for a new line; press Add, or Ctrl+Enter, to add it)';
          addSubtaskInput.className = 'add-subtask-input';
          addSubtaskInput.maxLength = 5000;
          addSubtaskInput.rows = 4;
          addSubtaskInput.value = subtaskDrafts[item.id] || '';

          addSubtaskInput.addEventListener('input', () => {
            if (addSubtaskInput.value) {
              subtaskDrafts[item.id] = addSubtaskInput.value;
            } else {
              delete subtaskDrafts[item.id];
            }
          });

          const addSubtask = () => {
            const value = addSubtaskInput.value.trim();
            if (!value) return;
            const entryType = addEntryTypeByItem[item.id] || 'subtask';
            const entry = { id: uid(), text: value, done: false, type: entryType, createdAt: Date.now() };
            takeDraftDue(draftDue, entry, draftDueWrap);
            item.subtasks.push(entry);
            addSubtaskInput.value = '';
            delete subtaskDrafts[item.id];
            save();
            render();
          };

          addSubtaskInput.addEventListener('keydown', e => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
              e.preventDefault();
              addSubtask();
            }
          });

          enableSpellcheck(addSubtaskInput);
          if (richNotesOn) entryTypeRow.appendChild(buildFormatBar(addSubtaskInput));
          addSubtaskRow.appendChild(entryTypeRow);
          addSubtaskRow.appendChild(addSubtaskInput);
          // Enter makes a new line, so adding is a button (or Ctrl+Enter)
          const addEntryBtn = document.createElement('button');
          addEntryBtn.type = 'button';
          addEntryBtn.className = 'add-entry-btn';
          addEntryBtn.textContent = '+ Add';
          addEntryBtn.title = 'Add this subtask or note (Ctrl+Enter)';
          addEntryBtn.addEventListener('click', addSubtask);
          addSubtaskRow.appendChild(addEntryBtn);
          revealOnFocus(addSubtaskInput, addEntryBtn);

          const panelFooter = document.createElement('div');
          panelFooter.className = 'notes-footer';

          const isConfirmingTaskDelete = confirmingTaskDelete.has(item.id);

          const remove = document.createElement('button');
          remove.className = 'remove' + (isConfirmingTaskDelete ? ' confirming' : '');
          remove.setAttribute('aria-label', isConfirmingTaskDelete ? 'Confirm delete task' : 'Delete task');
          remove.title = isConfirmingTaskDelete ? 'Click again to delete' : 'Delete task';
          remove.textContent = isConfirmingTaskDelete ? 'Confirm?' : 'Delete task';
          remove.addEventListener('click', () => {
            if (confirmingTaskDelete.has(item.id)) {
              removeItem(item.id);
            } else {
              confirmingTaskDelete.add(item.id);
              render();
            }
          });

          let cancelTaskDeleteBtn = null;
          if (isConfirmingTaskDelete) {
            cancelTaskDeleteBtn = document.createElement('button');
            cancelTaskDeleteBtn.type = 'button';
            cancelTaskDeleteBtn.className = 'cancel-task-delete';
            cancelTaskDeleteBtn.textContent = 'Cancel';
            cancelTaskDeleteBtn.addEventListener('click', () => {
              confirmingTaskDelete.delete(item.id);
              render();
            });
          }

          // keep any typed-but-not-added subtask/note, then save
          const commitPending = () => {
            const pendingSubtask = addSubtaskInput.value.trim();
            if (pendingSubtask) {
              const entryType = addEntryTypeByItem[item.id] || 'subtask';
              const entry = { id: uid(), text: pendingSubtask, done: false, type: entryType, createdAt: Date.now() };
              takeDraftDue(draftDue, entry, draftDueWrap);
              item.subtasks.push(entry);
              addSubtaskInput.value = '';
              delete subtaskDrafts[item.id];
            }
            save();
          };

          // Save keeps the window open; Done saves and closes it
          const saveTaskBtn = document.createElement('button');
          saveTaskBtn.type = 'button';
          saveTaskBtn.className = 'save-only-task';
          saveTaskBtn.textContent = 'Save';
          saveTaskBtn.addEventListener('click', () => {
            commitPending();
            render();
            showSavedNote();
          });

          const doneTaskBtn = document.createElement('button');
          doneTaskBtn.type = 'button';
          doneTaskBtn.className = 'save-task';
          doneTaskBtn.textContent = 'Done';
          doneTaskBtn.addEventListener('click', () => {
            commitPending();
            expandedIds.clear();
            render();
          });

          const savedNote = document.createElement('span');
          savedNote.className = 'saved-note';
          savedNote.id = 'savedNote';
          savedNote.textContent = '✓ Changes save automatically';

          const spacer = document.createElement('span');
          spacer.className = 'footer-spacer';

          let pendingToggleBtn = null;
          let markCompleteBtn = null;
          let sleep1WeekBtn = null;
          let sleepUntilInput = null;
          let snoozeInfo = null;
          if (!item.done) {
            pendingToggleBtn = document.createElement('button');
            pendingToggleBtn.type = 'button';
            pendingToggleBtn.className = 'pending-toggle';
            pendingToggleBtn.textContent = item.pending ? 'Move to Active' : 'Move to Pending';
            pendingToggleBtn.addEventListener('click', () => {
              item.pending = !item.pending;
              item.wokeUp = false;
              if (!item.pending) item.snoozeUntil = null;
              save();
              toggleExpanded(item.id);
            });

            // Close task: every open subtask must be ticked first, then it asks "are you sure?"
            markCompleteBtn = document.createElement('button');
            markCompleteBtn.type = 'button';
            markCompleteBtn.className = 'mark-complete-btn';
            markCompleteBtn.textContent = '✓ Close task';
            markCompleteBtn.title = 'Mark this task as complete';
            markCompleteBtn.addEventListener('click', async () => {
              commitPending();
              const openSubtasks = (item.subtasks || []).filter(s => s.type !== 'note' && !s.done);
              if (openSubtasks.length > 0) {
                render();
                showToast('This task still has ' + openSubtasks.length + ' open subtask' + (openSubtasks.length === 1 ? '' : 's') + '. Complete them first.');
                return;
              }
              if (!(await askConfirm('Are you sure you want to close this task? It will move to Completed.', 'Close task'))) return;
              if (item.done) return;
              toggle(item.id);
            });

            if (item.pending) {
              if (item.snoozeUntil) {
                snoozeInfo = document.createElement('span');
                snoozeInfo.className = 'snooze-info';
                snoozeInfo.textContent = 'Sleeping till ' + toUKDateShort(item.snoozeUntil);
              }
            } else {
              sleep1WeekBtn = document.createElement('button');
              sleep1WeekBtn.type = 'button';
              sleep1WeekBtn.className = 'sleep-toggle';
              sleep1WeekBtn.textContent = 'Sleep 1 Week';
              sleep1WeekBtn.addEventListener('click', () => {
                setSleepTimer(item, addDaysToToday(7));
              });

              // a labelled "Sleep until…" button with the date box laid invisibly over it: an empty date box
              // shows no text at all on iPad, so it looked blank there
              sleepUntilInput = document.createElement('label');
              sleepUntilInput.className = 'sleep-until-input sleep-until-btn';
              sleepUntilInput.title = 'Sleep until a chosen date';
              const sleepUntilText = document.createElement('span');
              sleepUntilText.textContent = 'Sleep until…';
              const sleepUntilBox = document.createElement('input');
              sleepUntilBox.type = 'date';
              sleepUntilBox.min = addDaysToToday(1);
              sleepUntilBox.setAttribute('aria-label', 'Sleep until a chosen date');
              whenDatePicked(sleepUntilBox, value => {
                // only a day after today makes sense (iPad fills in today by itself when the calendar opens)
                if (!value || value < sleepUntilBox.min) { sleepUntilBox.value = ''; return; }
                setSleepTimer(item, value).then(ok => { if (!ok) sleepUntilBox.value = ''; });
              });
              sleepUntilInput.appendChild(sleepUntilText);
              sleepUntilInput.appendChild(sleepUntilBox);
            }
          }

          // pinned footer: Close task first, then Delete, task actions in the middle, Done on the right
          if (snoozeInfo) panelFooter.appendChild(snoozeInfo);
          if (markCompleteBtn) panelFooter.appendChild(markCompleteBtn);
          panelFooter.appendChild(remove);
          if (cancelTaskDeleteBtn) panelFooter.appendChild(cancelTaskDeleteBtn);
          panelFooter.appendChild(spacer);
          if (pendingToggleBtn) panelFooter.appendChild(pendingToggleBtn);
          if (sleep1WeekBtn) panelFooter.appendChild(sleep1WeekBtn);
          if (sleepUntilInput) panelFooter.appendChild(sleepUntilInput);
          panelFooter.appendChild(savedNote);
          panelFooter.appendChild(saveTaskBtn);
          panelFooter.appendChild(doneTaskBtn);

          panel.appendChild(editFields);
          panel.appendChild(subtaskListTitle);
          panel.appendChild(subtaskList);
          panel.appendChild(addSubtaskRow);
          taskEditBody.appendChild(panel);
          taskEditFooter.appendChild(panelFooter);
          editingItem = item;
          li.classList.add('editing-row');
        }

        listEl.appendChild(li);
      });
    }

    const remaining = todos.filter(t => !t.done && !t.pending).length;
    const pendingCount = todos.filter(t => !t.done && t.pending).length;
    const completed = todos.filter(t => t.done).length;
    const todayCount = todos.filter(isTodayTask).length;
    countLabel.textContent = page === 'today'
      ? todayCount + (todayCount === 1 ? ' item for today' : ' items for today')
      : page === 'all'
      ? (todos.length - completed) + ((todos.length - completed) === 1 ? ' open item' : ' open items')
      : page === 'active'
      ? remaining + (remaining === 1 ? ' item left' : ' items left')
      : page === 'pending'
        ? pendingCount + (pendingCount === 1 ? ' item pending' : ' items pending')
        : completed + (completed === 1 ? ' item completed' : ' items completed');

    const canAdd = page === 'active' || page === 'today' || page === 'all';
    newTaskOverlay.classList.toggle('open', canAdd && addFormOpen);
    if (editingItem) {
      setEditTitle(editingItem, editingItem.text);
      taskEditOverlay.classList.add('open');
      if (lastEditedId === editingItem.id) taskEditBody.scrollTop = prevEditScroll;
      lastEditedId = editingItem.id;
    } else {
      // the open task left this view (completed, deleted, or filtered out): forget it
      // so it doesn't pop up again later on another tab
      expandedIds.clear();
      taskEditOverlay.classList.remove('open');
      lastEditedId = null;
    }
    document.querySelector('.quick-add').style.display = canAdd ? 'flex' : 'none';
    updateBulkBar();
    clearBtn.style.display = page === 'done' && completed > 0 ? 'inline' : 'none';
    exportBtn.style.display = page === 'done' && completed > 0 ? 'inline' : 'none';

    updateSummary();
  }

  function updateSummary() {
    const openTasks = todos.filter(t => !t.done);
    const highCount = openTasks.filter(t => (t.priority || 'medium') === 'high').length;
    const mediumCount = openTasks.filter(t => (t.priority || 'medium') === 'medium').length;
    const lowCount = openTasks.filter(t => (t.priority || 'medium') === 'low').length;
    const today = todayDateString();
    const dueTodayCount = openTasks.filter(t => t.dueDate === today).length;
    const overdueCount = openTasks.filter(t => isPastDue(t.dueDate)).length;
    const pendingCount = openTasks.filter(t => t.pending).length;

    document.getElementById('highCount').textContent = highCount;
    document.getElementById('mediumCount').textContent = mediumCount;
    document.getElementById('lowCount').textContent = lowCount;
    document.getElementById('dueTodayCount').textContent = dueTodayCount;
    document.getElementById('dueTodayTopCount').textContent = dueTodayCount;
    document.getElementById('overdueCount').textContent = overdueCount;
    document.getElementById('overdueTopCount').textContent = overdueCount;
    document.getElementById('pendingSummaryCount').textContent = pendingCount;
    document.getElementById('pendingTopCount').textContent = pendingCount;
    document.getElementById('tabActiveCount').textContent = openTasks.length - pendingCount;
    document.getElementById('tabDoneCount').textContent = todos.length - openTasks.length;
    document.getElementById('tabAllCount').textContent = openTasks.length;
    document.getElementById('tabTodayCount').textContent = todos.filter(isTodayTask).length;
    document.getElementById('cardOverdueCount').textContent = overdueCount;
    document.getElementById('cardDueCount').textContent = dueTodayCount;
    document.getElementById('cardTodayCount').textContent = todos.filter(isTodayTask).length;
    const staleTab = STALE_PAGES.includes(page) ? page : 'active';
    const staleCount = todos.filter(t => onTab(t, staleTab) && isUntouched(t)).length;
    document.getElementById('staleCount').textContent = staleCount;
    document.getElementById('staleTrigger').style.display = staleCount || filterMode === 'stale' ? '' : 'none';
    const asleepCount = todos.filter(isAsleep).length;
    document.getElementById('asleepCount').textContent = asleepCount;
    document.getElementById('asleepTrigger').style.display = asleepCount || filterMode === 'asleep' ? '' : 'none';

    document.getElementById('dueTodayStat').classList.toggle('flash', dueTodayCount > 0);
    document.getElementById('overdueStat').classList.toggle('flash', overdueCount > 0);
    document.getElementById('dueTodayTopTrigger').classList.toggle('flash', dueTodayCount > 0);
    document.getElementById('overdueTopTrigger').classList.toggle('flash', overdueCount > 0);
  }

  function setPage(next) {
    page = next;
    if (page !== 'active' && !(TAB_FILTERS.includes(filterMode) && STALE_PAGES.includes(page))) filterMode = null;
    if (selectMode) exitSelectMode();
    tabToday.classList.toggle('active', page === 'today');
    tabActive.classList.toggle('active', page === 'active');
    tabPending.classList.toggle('active', page === 'pending');
    tabDone.classList.toggle('active', page === 'done');
    tabAll.classList.toggle('active', page === 'all');
    [tabToday, tabActive, tabPending, tabAll, tabDone].forEach(b => b.setAttribute('aria-selected', b.classList.contains('active') ? 'true' : 'false'));
    render();
  }

  function getDueSummaryData() {
    const todayStr = todayDateString();
    const todayTime = new Date(todayStr + 'T00:00:00').getTime();
    const weekEndTime = todayTime + 7 * 24 * 60 * 60 * 1000;

    const overdue = [];
    const dueToday = [];
    const dueThisWeek = [];

    todos.forEach(t => {
      if (t.done || !t.dueDate) return;
      if (t.dueDate === todayStr) {
        dueToday.push(t);
        return;
      }
      const d = new Date(t.dueDate + 'T00:00:00');
      if (isNaN(d.getTime())) return;
      if (d.getTime() < todayTime) {
        overdue.push(t);
      } else if (d.getTime() <= weekEndTime) {
        dueThisWeek.push(t);
      }
    });

    const byDue = (a, b) => String(a.dueDate || '').localeCompare(String(b.dueDate || ''));
    overdue.sort(byDue);
    dueThisWeek.sort(byDue);

    return { overdue, dueToday, dueThisWeek };
  }

  function buildDueSummarySection(title, items, extraClass) {
    if (items.length === 0) return '';
    const rows = items.map(t =>
      '<li data-id="' + escapeHtml(t.id) + '" tabindex="0" title="Open this task"><span class="due-summary-task">' + escapeHtml(t.text) + '</span>' +
      '<span class="due-summary-date">' + escapeHtml(t.dueDate ? formatDue(t.dueDate) : '') + '</span></li>'
    ).join('');
    return '<div class="due-summary-section' + (extraClass ? ' ' + extraClass : '') + '">' +
      '<div class="due-summary-title">' + title + ' (' + items.length + ')</div>' +
      '<ul class="due-summary-list">' + rows + '</ul>' +
      '</div>';
  }

  // the Today list as a pop-up every time the app opens (the app itself opens on To-do).
  // On Mondays, once, it also lists tasks nobody has touched for a while and nudges for a backup.
  // ---------- daily briefing (only for the users listed in config.js briefingUsers, for now) ----------
  // The first opening of each day shows the briefing in the Today pop-up's place; later openings show the usual Today pop-up.
  // It is built here in the browser from the list already open, so it works with encryption on and nothing leaves the device.
  const briefingUser = (new URLSearchParams(location.search).get('u') || '').toLowerCase();
  const briefingOn = ((window.TODO_CONFIG && TODO_CONFIG.briefingUsers) || []).includes(briefingUser);
  const briefingBtn = document.getElementById('briefingBtn');
  if (briefingOn) briefingBtn.hidden = false;

  // Settings → Daily Briefing → Task Reminder Updates: the briefing's weekly "Needs an update" list
  // (on unless turned off; saved and synced like the theme)
  const TASK_UPDATES_KEY = STORAGE_PREFIX + 'taskReminderUpdates';
  let taskReminderUpdatesOn = true;
  const taskUpdatesToggle = document.getElementById('taskReminderUpdatesToggle');
  if (briefingOn) document.getElementById('briefingSettings').hidden = false;
  taskUpdatesToggle.addEventListener('change', () => {
    taskReminderUpdatesOn = taskUpdatesToggle.checked;
    queuedStorageSet(TASK_UPDATES_KEY, taskReminderUpdatesOn ? 'on' : 'off');
  });

  // open To-do tasks (not pending) that nobody has changed for over a week, oldest first.
  // Any change counts, including adding a note or ticking a subtask. Used by the briefing.
  const lastChanged = t => t.updatedAt || t.createdAt || 0;
  function tasksNeedingUpdate() {
    return todos.filter(t => !t.done && !t.pending && Date.now() - lastChanged(t) > 7 * 86400000)
      .sort((a, b) => lastChanged(a) - lastChanged(b));
  }
  const daysSinceChange = t => {
    const days = Math.floor((Date.now() - lastChanged(t)) / 86400000);
    return days + ' days ago';
  };

  // if something in the list trips the briefing up, say so on screen (instead of silently doing nothing)
  // and fall back to the usual Today pop-up
  function tryBriefing(fallback) {
    try {
      showBriefing();
      return true;
    } catch (err) {
      console.error('Briefing failed', err);
      showToast('The briefing couldn\'t open (' + (err && err.message ? err.message : String(err)) + '). Please tell Claude this message.');
      if (fallback) fallback();
      return false;
    }
  }
  briefingBtn.addEventListener('click', () => tryBriefing());

  function briefingSection(title, items, extraClass, rightText, note) {
    if (!items.length) return '';
    const rows = items.map(t => {
      const summary = String(t.summary || '').trim();
      return '<li data-id="' + escapeHtml(t.id) + '" tabindex="0" title="Open this task"><span class="due-summary-task">' + escapeHtml(t.text) +
        (summary ? '<span class="briefing-summary">' + escapeHtml(summary) + '</span>' : '') + '</span>' +
        '<span class="due-summary-date">' + escapeHtml(rightText(t)) + '</span></li>';
    }).join('');
    return '<div class="due-summary-section' + (extraClass ? ' ' + extraClass : '') + '">' +
      '<div class="due-summary-title">' + title + ' (' + items.length + ')</div>' +
      (note ? '<p class="settings-hint">' + note + '</p>' : '') +
      '<ul class="due-summary-list">' + rows + '</ul></div>';
  }

  function showBriefing() {
    const todayStr = todayDateString();
    const yesterday = toISODate(Date.now() - 86400000);
    const { overdue, dueToday, dueThisWeek } = getDueSummaryData();
    const starred = todos.filter(t => !t.done && t.starred && !overdue.includes(t) && !dueToday.includes(t));
    const remindersToday = todos.filter(t => !t.done && t.remindAt && String(t.remindAt).slice(0, 10) === todayStr)
      .sort((a, b) => String(a.remindAt).localeCompare(String(b.remindAt)));
    const doneYesterday = todos.filter(t => t.done && t.completedAt && toISODate(t.completedAt) === yesterday);
    const subtasksDue = getSubtasksDue();
    // the weekly review: open To-do tasks (not pending) that haven't been changed for over a week, oldest first.
    // Any change to a task counts, including adding a note or ticking a subtask.
    const needsUpdate = !taskReminderUpdatesOn ? [] : tasksNeedingUpdate();

    // where to start: overdue high priority, then other overdue, then due today, then starred; ties by priority, then oldest due
    const rank = t => (overdue.includes(t) ? (t.priority === 'high' ? 0 : 1) : dueToday.includes(t) ? 2 : 3);
    const priorityRank = t => ({ high: 0, medium: 1, low: 2 })[t.priority] ?? 1;
    const focus = overdue.concat(dueToday, starred).slice().sort((a, b) =>
      rank(a) - rank(b) ||
      priorityRank(a) - priorityRank(b) ||
      String(a.dueDate || '9999').localeCompare(String(b.dueDate || '9999'))
    ).slice(0, 3);

    const hour = new Date().getHours();
    const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
    const me = ((window.TODO_CONFIG && TODO_CONFIG.users) || []).find(u => u.id === briefingUser);
    const plural = (n, word) => n + ' ' + word + (n === 1 ? '' : 's');
    const parts = [];
    if (overdue.length) parts.push(overdue.length + ' overdue');
    if (dueToday.length) parts.push(dueToday.length + ' due today');
    if (subtasksDue.length) parts.push(plural(subtasksDue.length, 'subtask') + ' due');
    if (needsUpdate.length) parts.push(needsUpdate.length + ' to update');
    if (remindersToday.length) parts.push(plural(remindersToday.length, 'reminder') + ' today');
    const opener = parts.length ? parts.join(', ') + '.' : 'Nothing overdue and nothing due today. A clear run.';

    const isMonday = new Date().getDay() === 1;
    const backupDays = lastExportAt ? Math.floor((Date.now() - lastExportAt) / 86400000) : null;
    const backupSection = isMonday && (backupDays === null || backupDays > 30)
      ? '<div class="due-summary-section backup-nudge"><div class="due-summary-title">Backup</div>' +
        '<p class="settings-hint">' + (backupDays === null ? 'You haven\'t saved a CSV backup yet.' : 'Your last CSV backup was ' + backupDays + ' days ago.') +
        (encryptionOn() ? ' Your list is encrypted, so a backup is the only way back if the passphrase is forgotten.' : '') +
        ' <button type="button" class="link-btn" id="summaryExportBtn">Export now</button></p></div>'
      : '';
    const daysAgo = daysSinceChange;

    const body = document.getElementById('dueSummaryBody');
    body.innerHTML =
      '<p class="briefing-opener">' + escapeHtml(opener) + '</p>' +
      briefingSection('Start with', focus, 'briefing-focus', t => t.dueDate ? formatDue(t.dueDate) : (t.starred ? '★ Starred' : '')) +
      briefingSection('Overdue', overdue, 'overdue', t => formatDue(t.dueDate)) +
      briefingSection('Due today', dueToday, 'due', () => 'Today') +
      briefingSection('Subtasks due', subtasksDue, 'overdue', t => formatDue(t.dueDate)) +
      briefingSection('Reminders today', remindersToday, '', t => String(t.remindAt).slice(11, 16)) +
      briefingSection('★ Starred', starred, '', t => t.dueDate ? formatDue(t.dueDate) : '') +
      briefingSection('Coming up this week', dueThisWeek, '', t => formatDue(t.dueDate)) +
      briefingSection('Finished yesterday', doneYesterday, 'briefing-done', () => '✓') +
      briefingSection('Needs an update', needsUpdate, 'briefing-update', daysAgo,
        'Open tasks not updated in the last 7 days, oldest first. Any change to a task counts: a note, a ticked subtask or a new date.') +
      backupSection;
    const exportNow = document.getElementById('summaryExportBtn');
    if (exportNow) exportNow.addEventListener('click', () => exportAllBtn.click());

    document.getElementById('dueSummaryHeading').firstChild.nodeValue = greeting + (me ? ', ' + me.name : '') + ' ';
    document.getElementById('dueSummaryDay').textContent = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' });
    try {
      localStorage.setItem('todo_briefing_' + briefingUser, todayStr);
      // the briefing already covers Monday's untouched-tasks review, so the Today pop-up needn't repeat it
      if (isMonday) localStorage.setItem('todo_monday_review_' + briefingUser, todayStr);
    } catch (e) { /* ignore */ }
    document.getElementById('dueSummaryOverlay').classList.add('open');
  }

  function maybeShowDueSummary() {
    const todayStr = todayDateString();
    if (briefingOn) {
      let shownToday = false;
      try { shownToday = localStorage.getItem('todo_briefing_' + briefingUser) === todayStr; } catch (e) { /* storage unavailable: show it */ }
      if (!shownToday && tryBriefing()) return;
    }
    document.getElementById('dueSummaryHeading').firstChild.nodeValue = 'Today ';
    const mondayKey = 'todo_monday_review_' + (new URLSearchParams(location.search).get('u') || '');
    let mondayShown = false;
    try { mondayShown = localStorage.getItem(mondayKey) === todayStr; } catch (e) { /* storage unavailable: show it */ }

    const { overdue, dueToday } = getDueSummaryData();
    const starred = todos.filter(t => !t.done && t.starred && !overdue.includes(t) && !dueToday.includes(t));
    const isMonday = new Date().getDay() === 1 && !mondayShown;
    const stale = isMonday ? todos.filter(isStale) : [];
    const backupDays = lastExportAt ? Math.floor((Date.now() - lastExportAt) / 86400000) : null;
    const needsBackup = isMonday && (backupDays === null || backupDays > 30);
    const subtasksDue = getSubtasksDue();
    if (!overdue.length && !dueToday.length && !subtasksDue.length && !starred.length && !stale.length && !needsBackup) return;

    const staleSection = stale.length
      ? '<div class="due-summary-section"><div class="due-summary-title">Not touched in ' + STALE_DAYS + '+ days (' + stale.length + ')</div>' +
        '<p class="settings-hint">Worth a quick look: finish, sleep or update these.</p>' +
        '<ul class="due-summary-list">' + stale.slice(0, 15).map(t => '<li><span class="due-summary-task">' + escapeHtml(t.text) + '</span>' +
        '<span class="due-summary-date">' + escapeHtml(formatDate(t.updatedAt || t.createdAt)) + '</span></li>').join('') + '</ul></div>'
      : '';
    const backupSection = needsBackup
      ? '<div class="due-summary-section backup-nudge"><div class="due-summary-title">Backup</div>' +
        '<p class="settings-hint">' + (backupDays === null ? 'You haven\'t saved a CSV backup yet.' : 'Your last CSV backup was ' + backupDays + ' days ago.') +
        (encryptionOn() ? ' Your list is encrypted, so a backup is the only way back if the passphrase is forgotten.' : '') +
        ' <button type="button" class="link-btn" id="summaryExportBtn">Export now</button></p></div>'
      : '';

    const body = document.getElementById('dueSummaryBody');
    body.innerHTML =
      buildDueSummarySection('Overdue', overdue, 'overdue') +
      buildDueSummarySection('Due today', dueToday, 'due') +
      briefingSection('Subtasks due', subtasksDue, 'overdue', t => formatDue(t.dueDate)) +
      buildDueSummarySection('★ Starred', starred) +
      staleSection + backupSection;
    const exportNow = document.getElementById('summaryExportBtn');
    if (exportNow) exportNow.addEventListener('click', () => exportAllBtn.click());

    if (isMonday) { try { localStorage.setItem(mondayKey, todayStr); } catch (e) { /* ignore */ } }
    document.getElementById('dueSummaryDay').textContent = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' });
    document.getElementById('dueSummaryOverlay').classList.add('open');
  }

  // tapping a task in the Today pop-up closes it and opens that task, on whichever tab it lives
  document.getElementById('dueSummaryBody').addEventListener('click', e => {
    const li = e.target.closest('li[data-id]');
    if (!li) return;
    const t = todos.find(x => x.id === li.dataset.id);
    if (!t) return;
    closeDueSummary();
    filterMode = null;
    setPage(t.done ? 'done' : t.pending ? 'pending' : 'active');
    toggleExpanded(t.id);
  });
  document.getElementById('dueSummaryBody').addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.matches('li[data-id]')) e.target.click();
  });
  document.getElementById('dueSummaryTodayBtn').addEventListener('click', () => {
    closeDueSummary();
    setPage('today');
  });

  // ---------- email a task (only for the users listed in config.js emailTaskUsers, for now) ----------
  // Opens a ready-made draft; nothing is ever sent without the person pressing Send in their email app.
  const emailTaskOn = ((window.TODO_CONFIG && TODO_CONFIG.emailTaskUsers) || [])
    .includes((new URLSearchParams(location.search).get('u') || '').toLowerCase());
  const MAILTO_LIMIT = 1700;   // longer mailto links can be cut off or refused by some email apps (about 2000 is the usual ceiling)

  function buildTaskEmail(t) {
    const cap = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
    const name = String(t.text || '').trim() || 'Untitled task';
    const lines = ['Task: ' + name];
    const summary = String(t.summary || '').trim();
    if (summary) lines.push(summary);
    lines.push('');
    lines.push('Status: ' + (t.done ? 'Completed' + (t.completedAt ? ' ' + formatDate(t.completedAt) : '')
      : t.pending ? 'Pending' + (t.snoozeUntil ? ' (sleeping until ' + formatDate(t.snoozeUntil) + ')' : '') : 'Open'));
    lines.push('Priority: ' + cap(t.priority || 'medium'));
    if (t.dueDate) lines.push('Due: ' + formatDate(t.dueDate) + (!t.done && isPastDue(t.dueDate) ? ' (overdue)' : ''));
    if (t.category) lines.push('Category: ' + t.category);
    const assigned = getAssigneesText(t).replace(/;\s*/g, ', ');
    if (assigned) lines.push('Assigned to: ' + assigned);
    if (t.assignedBy) lines.push('Assigned by / from: ' + t.assignedBy);
    if (t.repeat) lines.push('Repeats: ' + cap(t.repeat));
    if (t.remindAt && !t.done) lines.push('Reminder: ' + formatReminder(t.remindAt));
    const subs = (t.subtasks || []).filter(s => s.type !== 'note');
    const notes = (t.subtasks || []).filter(s => s.type === 'note');
    if (subs.length) {
      lines.push('', 'Subtasks (' + subs.filter(s => s.done).length + ' of ' + subs.length + ' done):');
      subs.forEach(s => lines.push((s.done ? '[x] ' : '[ ] ') + plainNoteText(s.text) +
        (s.dueDate ? ' (due ' + formatDate(s.dueDate) + (subtaskDueState(s) === 'overdue' ? ', overdue' : '') + ')' : '')));
    }
    if (notes.length) {
      lines.push('', 'Notes:');
      notes.forEach(s => lines.push('- ' + plainNoteText(s.text) + (s.createdAt ? ' (' + formatDate(s.createdAt) + ')' : '')));
    }
    return { subject: 'Task: ' + name, body: lines.join('\n') };
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    return new Promise((resolve, reject) => {
      const box = document.createElement('textarea');
      box.value = text;
      box.style.position = 'fixed';
      box.style.opacity = '0';
      document.body.appendChild(box);
      box.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(box);
      if (ok) resolve(); else reject(new Error('copy failed'));
    });
  }

  function openTaskEmail(t, how, made) {
    const { subject, body } = made || buildTaskEmail(t);
    const what = made && made.what ? made.what : 'task';
    const What = what.charAt(0).toUpperCase() + what.slice(1);
    const q = encodeURIComponent;
    if (how === 'copy') {
      copyText(body)
        .then(() => showToast(What + ' copied. Paste it into an email or message.'))
        .catch(() => showToast('Couldn\'t copy here. Try one of the email options instead.'));
      return;
    }
    if (how === 'share') {
      navigator.share({ title: subject, text: body }).catch(() => { /* closed without sharing */ });
      return;
    }
    if (how === 'gmail') {
      window.open('https://mail.google.com/mail/?view=cm&fs=1&su=' + q(subject) + '&body=' + q(body), '_blank', 'noopener');
      return;
    }
    if (how === 'outlook') {
      window.open('https://outlook.office.com/mail/deeplink/compose?subject=' + q(subject) + '&body=' + q(body), '_blank', 'noopener');
      return;
    }
    // the computer's own email app
    let mailBody = body.replace(/\n/g, '\r\n');
    let tooLong = false;
    while (('mailto:?subject=' + q(subject) + '&body=' + q(mailBody)).length > MAILTO_LIMIT && mailBody.length > 200) {
      tooLong = true;
      mailBody = mailBody.slice(0, Math.floor(mailBody.length * 0.85));
    }
    if (tooLong) {
      mailBody = mailBody.replace(/\s+\S*$/, '') + '\r\n\r\n[Shortened: the full ' + what + ' is on the clipboard, ready to paste]';
      copyText(body).catch(() => { /* the draft still opens */ });
      showToast('This ' + what + ' is long, so the draft is shortened. The full ' + what + ' is copied, ready to paste.');
    }
    const link = document.createElement('a');
    link.href = 'mailto:?subject=' + q(subject) + '&body=' + q(mailBody);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  // one listener for every email menu: a click anywhere outside an open menu closes it
  document.addEventListener('click', e => {
    document.querySelectorAll('.email-menu.open').forEach(menu => {
      if (menu.parentElement.contains(e.target)) return;
      menu.classList.remove('open');
      menu.previousElementSibling.setAttribute('aria-expanded', 'false');
    });
  });

  // makeEmail (optional): returns { subject, body, what } for something other than a task, e.g. the Notepad
  function buildEmailMenu(t, makeEmail) {
    const wrap = document.createElement('div');
    wrap.className = 'email-menu-wrap';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'star-toggle email-task-btn';
    btn.textContent = '✉ Email';
    btn.setAttribute('aria-haspopup', 'true');
    btn.setAttribute('aria-expanded', 'false');
    const menu = document.createElement('div');
    menu.className = 'email-menu';
    menu.setAttribute('role', 'menu');
    const options = [['app', 'Email app'], ['gmail', 'Gmail'], ['outlook', 'Outlook on the web'], ['copy', 'Copy']];
    const touch = window.matchMedia && matchMedia('(pointer: coarse)').matches;
    if (navigator.share && touch) options.unshift(['share', 'Share…']);
    const setOpen = open => {
      menu.classList.toggle('open', open);
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    };
    options.forEach(([how, label]) => {
      const item = document.createElement('button');
      item.type = 'button';
      item.setAttribute('role', 'menuitem');
      item.textContent = label;
      item.addEventListener('click', () => {
        setOpen(false);
        openTaskEmail(t, how, makeEmail ? makeEmail() : null);
      });
      menu.appendChild(item);
    });
    btn.addEventListener('click', e => {
      e.stopPropagation();
      setOpen(!menu.classList.contains('open'));
    });
    menu.addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); btn.focus(); }
    });
    wrap.appendChild(btn);
    wrap.appendChild(menu);
    return wrap;
  }

  // ---------- reminders ----------
  // item.remindAt is a local 'YYYY-MM-DDTHH:MM' time; dismissing a reminder clears it, so that syncs to other devices.
  // There is no server, so these only fire while the app is open; missed ones appear the next time it opens.
  const reminderOverlay = document.getElementById('reminderOverlay');
  const reminderBody = document.getElementById('reminderBody');
  const hiddenReminders = new Set();    // closed with the X: left alone until the app is next opened
  const notifiedReminders = new Set();  // desktop notification already sent
  let remindersStarted = false;
  let shownReminderKey = '';

  function reminderKey(t) { return t.id + '|' + t.remindAt; }

  function formatReminder(remindAt) {
    const d = new Date(remindAt);
    if (isNaN(d.getTime())) return remindAt;
    return d.toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  }

  function toReminderValue(d) {
    const p = n => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes());
  }

  function askNotificationPermission() {
    if (!('Notification' in window) || Notification.permission !== 'default') return;
    try { Notification.requestPermission(); } catch (e) { /* the pop-up in the app still works */ }
  }

  function sendReminderNotification(t) {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const title = 'Reminder: ' + t.text;
    const options = { body: (t.summary || '').trim() || formatReminder(t.remindAt), tag: t.id, icon: 'icon.svg', data: { url: location.href } };
    const fallback = () => { try { new Notification(title, options); } catch (e) { /* the pop-up in the app still works */ } };
    if (navigator.serviceWorker && navigator.serviceWorker.controller) {
      navigator.serviceWorker.ready.then(reg => reg.showNotification(title, options)).catch(fallback);
    } else {
      fallback();
    }
  }

  function renderReminderPopup(due) {
    reminderBody.innerHTML = '';
    due.forEach(t => {
      const row = document.createElement('div');
      row.className = 'reminder-row';
      const name = document.createElement('div');
      name.className = 'reminder-name';
      name.textContent = t.text;
      const when = document.createElement('div');
      when.className = 'reminder-when';
      when.textContent = formatReminder(t.remindAt);
      const actions = document.createElement('div');
      actions.className = 'reminder-actions';
      const later = (ms, d) => {
        t.remindAt = toReminderValue(d || new Date(Date.now() + ms));
        save();
        render();
        checkReminders();
      };
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      tomorrow.setHours(9, 0, 0, 0);
      [
        ['Open', () => {
          t.remindAt = null;
          save();
          closeReminderPopup();
          filterMode = null;
          setPage(t.done ? 'done' : t.pending ? 'pending' : 'active');
          toggleExpanded(t.id);
        }],
        ['In 1 hour', () => later(3600000)],
        ['Tomorrow 9am', () => later(0, tomorrow)],
        ['Dismiss', () => {
          t.remindAt = null;
          save();
          render();
          checkReminders();
        }]
      ].forEach(([label, onClick]) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = label;
        b.addEventListener('click', onClick);
        actions.appendChild(b);
      });
      row.appendChild(name);
      row.appendChild(when);
      row.appendChild(actions);
      reminderBody.appendChild(row);
    });
  }

  function closeReminderPopup() {
    shownReminderKey = '';
    reminderOverlay.classList.remove('open');
  }

  function checkReminders() {
    if (!remindersStarted || lockOverlay.classList.contains('open')) return;
    const now = toReminderValue(new Date());
    const due = todos.filter(t => !t.done && t.remindAt && t.remindAt <= now);

    // anything else open (a task being edited, Settings...) keeps the pop-up waiting, so typing isn't interrupted
    const otherOpen = !!document.querySelector('.modal-overlay.open:not(#reminderOverlay), .new-task-overlay.open');
    due.forEach(t => {
      const key = reminderKey(t);
      if (notifiedReminders.has(key)) return;
      notifiedReminders.add(key);
      if (document.hidden || !document.hasFocus() || otherOpen) sendReminderNotification(t);
    });

    const showing = due.filter(t => !hiddenReminders.has(reminderKey(t)));
    if (!showing.length) { closeReminderPopup(); return; }
    if (otherOpen) return;
    const key = showing.map(reminderKey).join(',');
    if (key !== shownReminderKey) {
      shownReminderKey = key;
      renderReminderPopup(showing);
    }
    reminderOverlay.classList.add('open');
  }

  function hideReminderPopup() {
    const now = toReminderValue(new Date());
    todos.forEach(t => { if (t.remindAt && t.remindAt <= now) hiddenReminders.add(reminderKey(t)); });
    closeReminderPopup();
  }

  function startReminders() {
    if (remindersStarted) return;
    remindersStarted = true;
    setInterval(checkReminders, 15000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) checkReminders(); });
    checkReminders();
  }

  document.getElementById('closeReminderBtn').addEventListener('click', hideReminderPopup);
  reminderOverlay.addEventListener('click', e => {
    if (e.target === reminderOverlay) hideReminderPopup();
  });

  // a calendar file with its own alert: the calendar can remind you even when this app is closed
  function downloadCalendarFile(t) {
    if (!t.remindAt) return;
    const start = new Date(t.remindAt);
    if (isNaN(start.getTime())) return;
    const p = n => String(n).padStart(2, '0');
    const stamp = d => d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + 'T' + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds());
    const utcNow = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    const esc = s => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
    const fold = line => {
      const parts = [];
      for (let i = 0; i < line.length; i += 70) parts.push((i ? ' ' : '') + line.slice(i, i + 70));
      return parts.join('\r\n');
    };
    const lines = [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//To-do//Reminders//EN', 'BEGIN:VEVENT',
      'UID:' + t.id + '-' + stamp(start) + '@todo',
      'DTSTAMP:' + utcNow,
      'DTSTART:' + stamp(start),
      'DTEND:' + stamp(new Date(start.getTime() + 1800000)),
      'SUMMARY:' + esc(t.text)
    ];
    // with the Email button on, the entry carries the same details as the email (minus the repeated task name);
    // otherwise just the summary
    const details = emailTaskOn
      ? buildTaskEmail(t).body.split('\n').slice(1).join('\n').replace(/^\n+/, '')
      : String(t.summary || '').trim();
    if (details) lines.push('DESCRIPTION:' + esc(details));
    lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc(t.text), 'TRIGGER:-PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR');
    const blob = new Blob([lines.map(fold).join('\r\n') + '\r\n'], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'reminder-' + (t.text.replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'task') + '.ics';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  // ---------- subtasks and notes typed into the New Task window, held here until the task is added ----------
  const newEntryList = document.getElementById('newEntryList');
  const newEntryInput = document.getElementById('newEntryInput');
  const newEntrySubtaskBtn = document.getElementById('newEntrySubtaskBtn');
  const newEntryNoteBtn = document.getElementById('newEntryNoteBtn');
  let newTaskEntries = [];
  let newEntryType = 'subtask';

  function setNewEntryType(type) {
    newEntryType = type;
    newEntrySubtaskBtn.classList.toggle('selected', type === 'subtask');
    newEntryNoteBtn.classList.toggle('selected', type === 'note');
    newEntryDueWrap.hidden = type === 'note';
  }

  // a subtask's own due date: a small chip ("+ Due", "Due tomorrow", "Overdue 2 days") with a date box
  // laid invisibly over it, so a click opens the calendar. Clearing the date in the calendar removes it.
  function subtaskDueState(sub) {
    if (sub.done || !sub.dueDate) return '';
    const today = todayDateString();
    return sub.dueDate < today ? 'overdue' : sub.dueDate === today ? 'today' : '';
  }

  function buildSubtaskDue(sub, onChange) {
    const chip = document.createElement('span');
    const state = subtaskDueState(sub);
    chip.className = 'subtask-due' + (sub.dueDate ? ' set' : '') + (state ? ' ' + state : '') + (sub.done ? ' done' : '');
    const label = document.createElement('span');
    if (sub.dueDate) {
      const f = formatDue(sub.dueDate);
      label.textContent = /^Overdue/.test(f) ? f : 'Due ' + (f === 'Today' || f === 'Tomorrow' ? f.toLowerCase() : f);
    } else {
      label.textContent = '+ Due';
    }
    const box = document.createElement('input');
    box.type = 'date';
    box.value = sub.dueDate || '';
    box.title = sub.dueDate ? 'Change or clear this subtask\'s due date' : 'Give this subtask a due date';
    box.setAttribute('aria-label', 'Subtask due date');
    whenDatePicked(box, value => {
      if ((value || null) === (sub.dueDate || null)) return;
      sub.dueDate = value || null;
      onChange();
    });
    chip.appendChild(label);
    chip.appendChild(box);
    return chip;
  }

  // a "+ Due" chip beside the Subtask / Note buttons, so a subtask can get its due date before it's added.
  // draft is { dueDate }; the chip repaints itself when the date changes, and hides while Note is chosen.
  function buildDraftDue(draft) {
    const wrap = document.createElement('span');
    wrap.className = 'draft-due';
    const paint = () => {
      wrap.textContent = '';
      const chip = buildSubtaskDue(draft, paint);
      chip.title = draft.dueDate ? 'Due date for the subtask you are adding (click to change or clear)' : 'Give the subtask you are adding a due date';
      wrap.appendChild(chip);
    };
    paint();
    wrap.repaint = paint;
    return wrap;
  }
  // gives a newly added subtask the chosen date, then clears the chip for the next one
  function takeDraftDue(draft, entry, wrap) {
    if (entry.type !== 'note' && draft.dueDate) entry.dueDate = draft.dueDate;
    draft.dueDate = null;
    if (wrap) wrap.repaint();
  }
  const newEntryDraftDue = { dueDate: null };
  const newEntryDueWrap = buildDraftDue(newEntryDraftDue);
  newEntryNoteBtn.parentNode.appendChild(newEntryDueWrap);
  if (richNotesOn) newEntryNoteBtn.parentNode.appendChild(buildFormatBar(newEntryInput));

  function renderNewEntries() {
    newEntryList.innerHTML = '';
    newTaskEntries.forEach(sub => {
      const isNote = sub.type === 'note';
      const subRow = document.createElement('div');
      subRow.className = 'subtask-item' + (sub.done ? ' done' : '') + (isNote ? ' note-entry' : '');

      const subDate = buildEntryDate(sub, Date.now(), renderNewEntries);

      const subBox = document.createElement('div');
      if (isNote) {
        subBox.className = 'subtask-note-icon';
        subBox.textContent = 'NOTE';
        subBox.title = 'This is a note (no checkbox)';
      } else {
        subBox.className = 'subtask-box';
        subBox.innerHTML = '<svg viewBox="0 0 24 24"><polyline points="4 12 10 18 20 6"/></svg>';
        subBox.addEventListener('click', () => {
          sub.done = !sub.done;
          renderNewEntries();
        });
      }

      const subText = document.createElement('div');
      subText.className = 'subtask-text';
      setNoteContent(subText, sub.text);
      subText.title = 'Click to edit';
      subText.addEventListener('click', e => {
        if (e.target.closest('a')) return;   // a link opens the page, not the editor
        const editInput = document.createElement('textarea');
        editInput.className = 'subtask-edit-input';
        editInput.maxLength = 5000;
        editInput.rows = 3;
        editInput.value = sub.text;
        enableSpellcheck(editInput);
        if (richNotesOn) {
          const editWrap = document.createElement('div');
          editWrap.className = 'subtask-edit-wrap';
          editWrap.appendChild(buildFormatBar(editInput));
          editWrap.appendChild(editInput);
          subRow.replaceChild(editWrap, subText);
        } else {
          subRow.replaceChild(editInput, subText);
        }
        editInput.focus();
        editInput.select();
        editInput.addEventListener('blur', () => {
          const value = editInput.value.trim();
          if (value) sub.text = value;
          renderNewEntries();
        });
        editInput.addEventListener('keydown', e => {
          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); editInput.blur(); }
          if (e.key === 'Escape') { e.stopPropagation(); editInput.value = sub.text; editInput.blur(); }
        });
      });

      const subTypeToggle = document.createElement('button');
      subTypeToggle.type = 'button';
      subTypeToggle.className = 'subtask-type-toggle';
      subTypeToggle.title = isNote ? 'Change to Subtask (adds a checkbox)' : 'Change to Note (removes the checkbox)';
      subTypeToggle.textContent = isNote ? '→ Subtask' : '→ Note';
      subTypeToggle.addEventListener('click', () => {
        sub.type = isNote ? 'subtask' : 'note';
        if (sub.type === 'note') { sub.done = false; sub.dueDate = null; }
        renderNewEntries();
      });
      const subDue = isNote ? null : buildSubtaskDue(sub, renderNewEntries);

      // nothing is saved yet, so removing one doesn't need a confirmation
      const subDelete = document.createElement('button');
      subDelete.type = 'button';
      subDelete.className = 'subtask-delete';
      subDelete.setAttribute('aria-label', 'Delete subtask');
      subDelete.title = 'Delete subtask';
      subDelete.textContent = '✕';
      subDelete.addEventListener('click', () => {
        newTaskEntries = newTaskEntries.filter(s => s !== sub);
        renderNewEntries();
      });

      subRow.appendChild(subDate);
      subRow.appendChild(subBox);
      subRow.appendChild(subText);
      if (subDue) subRow.appendChild(subDue);
      subRow.appendChild(subTypeToggle);
      subRow.appendChild(subDelete);
      newEntryList.appendChild(subRow);
    });

    if (newTaskEntries.length === 0) {
      const emptySub = document.createElement('div');
      emptySub.className = 'subtask-empty';
      emptySub.textContent = 'No Subtasks / Notes yet.';
      newEntryList.appendChild(emptySub);
    }
  }

  function addNewEntry() {
    const value = newEntryInput.value.trim();
    if (!value) return;
    const entry = { id: uid(), text: value, done: false, type: newEntryType, createdAt: Date.now() };
    takeDraftDue(newEntryDraftDue, entry, newEntryDueWrap);
    newTaskEntries.push(entry);
    newEntryInput.value = '';
    renderNewEntries();
  }

  function resetNewEntries() {
    newTaskEntries = [];
    newEntryInput.value = '';
    newEntryDraftDue.dueDate = null;
    newEntryDueWrap.repaint();
    setNewEntryType('subtask');
    renderNewEntries();
  }

  document.getElementById('newEntryAddBtn').addEventListener('click', () => { addNewEntry(); newEntryInput.focus(); });
  revealOnFocus(newEntryInput, document.getElementById('newEntryAddBtn'));
  newEntrySubtaskBtn.addEventListener('click', () => setNewEntryType('subtask'));
  newEntryNoteBtn.addEventListener('click', () => setNewEntryType('note'));
  newEntryInput.addEventListener('keydown', e => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      addNewEntry();
    }
  });
  renderNewEntries();

  function addItem() {
    const value = input.value.trim();
    if (!value) return;
    const summary = newSummaryInput.value.trim();
    const remindAt = newRemindInput.value || null;
    // anything still typed in the box counts too, as it does with Save in an open task
    addNewEntry();
    const priority = prioritySelect.value || 'medium';
    const dueDate = dueDateInput.value || '';
    const category = categorySelect.value || '';
    const taskAssignees = selectedAddAssignees.slice();
    const assignedTo = taskAssignees[0] || '';
    const assignedBy = assignedBySelect.value || '';
    const repeat = dueDate ? (repeatSelect.value || '') : '';
    // a new task added while looking at Today is starred, so it shows up there
    const starred = page === 'today';
    todos.push({ id: uid(), text: value, summary, remindAt, done: false, createdAt: Date.now(), priority, dueDate, category, assignedTo, assignees: taskAssignees, assignedBy, repeat, starred, subtasks: newTaskEntries });
    resetNewEntries();
    newSummaryInput.value = '';
    newRemindInput.value = '';
    repeatSelect.value = '';
    input.value = '';
    prioritySelect.value = 'medium';
    dueDateInput.value = '';
    categorySelect.value = '';
    selectedAddAssignees = [];
    populateAssigneeChecklist();
    assignedBySelect.value = '';
    addFormOpen = false;
    render();
    save();
  }

  // only one task is open (in the pop-up) at a time
  function toggleExpanded(id) {
    if (expandedIds.has(id)) {
      expandedIds.delete(id);
    } else {
      expandedIds.clear();
      expandedIds.add(id);
    }
    render();
  }

  function closeTaskEditWindow() {
    expandedIds.clear();
    render();
  }

  // ---------- select several tasks and act on them together ----------
  const bulkBar = document.getElementById('bulkBar');
  const selectBtn = document.getElementById('selectBtn');
  const bulkCategory = document.getElementById('bulkCategory');

  function toggleSelected(id) {
    if (selectedIds.has(id)) selectedIds.delete(id); else selectedIds.add(id);
    render();
  }

  function enterSelectMode() {
    selectMode = true;
    selectedIds.clear();
    expandedIds.clear();
    render();
  }

  function exitSelectMode() {
    selectMode = false;
    selectedIds.clear();
    render();
  }

  function updateBulkBar() {
    document.body.classList.toggle('select-mode', selectMode);
    selectBtn.textContent = selectMode ? 'Cancel' : 'Select';
    selectBtn.setAttribute('aria-pressed', selectMode ? 'true' : 'false');
    bulkBar.classList.toggle('open', selectMode);
    const n = selectedIds.size;
    document.getElementById('bulkCount').textContent = n ? n + ' selected' : 'Tap tasks to select them';
    bulkBar.querySelectorAll('button[data-bulk]').forEach(b => { if (b.dataset.bulk !== 'cancel') b.disabled = !n; });
    bulkCategory.disabled = !n;
    if (bulkCategory.options.length !== categories.length + 2) {
      bulkCategory.innerHTML = '<option value="">Set category…</option><option value="__none">No category</option>' +
        categories.map(c => '<option>' + escapeHtml(c) + '</option>').join('');
    }
  }

  function bulkApply(label, change) {
    const chosen = todos.filter(t => selectedIds.has(t.id));
    if (!chosen.length) return;
    const snap = JSON.stringify(todos);
    chosen.forEach(change);
    selectMode = false;
    selectedIds.clear();
    render();
    save();
    showToast(label + ' ' + chosen.length + ' task' + (chosen.length === 1 ? '' : 's') + '.', () => {
      todos = JSON.parse(snap);
      render();
      save();
      showToast('Restored.');
    });
  }

  selectBtn.addEventListener('click', () => (selectMode ? exitSelectMode() : enterSelectMode()));
  bulkBar.addEventListener('click', e => {
    const b = e.target.closest('button[data-bulk]');
    if (!b) return;
    const action = b.dataset.bulk;
    if (action === 'cancel') return exitSelectMode();
    if (action === 'done') bulkApply('Completed', t => { if (!t.done) { t.done = true; t.pending = false; t.completedAt = Date.now(); spawnNextRepeat(t); } });
    if (action === 'pending') bulkApply('Moved to Pending', t => { t.done = false; t.completedAt = null; t.pending = true; t.wokeUp = false; });
    if (action === 'active') bulkApply('Moved to To-do', t => { t.done = false; t.completedAt = null; t.pending = false; t.snoozeUntil = null; });
    if (action === 'star') bulkApply('Starred', t => { t.starred = true; });
  });
  bulkCategory.addEventListener('change', () => {
    const v = bulkCategory.value;
    if (!v) return;
    bulkApply('Updated the category of', t => { t.category = v === '__none' ? '' : v; });
    bulkCategory.value = '';
  });
  document.getElementById('taskEditClose').addEventListener('click', closeTaskEditWindow);
  taskEditOverlay.addEventListener('click', e => {
    if (e.target === taskEditOverlay) closeTaskEditWindow();
  });

  function toggle(id) {
    const item = todos.find(t => t.id === id);
    if (item) {
      if (!item.done) {
        const openSubtasks = (item.subtasks || []).filter(s => s.type !== 'note' && !s.done);
        if (openSubtasks.length > 0) {
          showToast('This task still has ' + openSubtasks.length + ' open subtask' + (openSubtasks.length === 1 ? '' : 's') + '. Complete them first.');
          return;
        }
      }
      // ticking is easy to do by accident, so completing offers Undo (which also removes a repeat's next copy)
      const snap = item.done ? null : JSON.stringify(todos);
      item.done = !item.done;
      item.completedAt = item.done ? Date.now() : null;
      if (item.done) {
        item.pending = false;
        const next = spawnNextRepeat(item);
        showToast('Marked done.' + (next ? ' Next one due ' + formatDate(next) + '.' : ''), () => {
          todos = JSON.parse(snap);
          render();
          save();
          showToast('Restored.');
        });
      }
    }
    render();
    save();
  }

  function removeItem(id) {
    snapshotUndo('Task deleted.');
    todos = todos.filter(t => t.id !== id);
    confirmingTaskDelete.delete(id);
    expandedIds.delete(id);
    delete subtaskDrafts[id];
    delete addEntryTypeByItem[id];
    render();
    save();
  }

  clearBtn.addEventListener('click', () => {
    const n = todos.filter(t => t.done).length;
    if (n) snapshotUndo('Cleared ' + n + ' completed task' + (n === 1 ? '' : 's') + '.');
    todos = todos.filter(t => !t.done);
    render();
    save();
  });

  function csvEscape(value) {
    const str = String(value == null ? '' : value);
    if (/[",\n]/.test(str)) {
      return '"' + str.replace(/"/g, '""') + '"';
    }
    return str;
  }

  function parseCsv(text) {
    const rows = [];
    let row = [];
    let field = '';
    let inQuotes = false;

    for (let i = 0; i < text.length; i++) {
      const char = text[i];
      if (inQuotes) {
        if (char === '"') {
          if (text[i + 1] === '"') {
            field += '"';
            i++;
          } else {
            inQuotes = false;
          }
        } else {
          field += char;
        }
      } else if (char === '"') {
        inQuotes = true;
      } else if (char === ',') {
        row.push(field);
        field = '';
      } else if (char === '\n') {
        row.push(field);
        field = '';
        rows.push(row);
        row = [];
      } else if (char === '\r') {
        // ignore, handled with the following \n
      } else {
        field += char;
      }
    }

    if (field.length > 0 || row.length > 0) {
      row.push(field);
      rows.push(row);
    }

    return rows.filter(r => !(r.length === 1 && r[0] === ''));
  }

  function parseISODateToTimestamp(value) {
    if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const t = new Date(value + 'T00:00:00').getTime();
    return isNaN(t) ? null : t;
  }

  function importTasksFromCsv(text) {
    const parsed = parseCsv(text);
    if (parsed.length < 2) {
      showImportStatus('No data found in that file.', 'error');
      return;
    }

    const headers = parsed[0].map(h => h.trim().toLowerCase());
    const idx = {
      task: headers.indexOf('task'),
      summary: headers.indexOf('summary'),
      remindAt: headers.indexOf('remind at'),
      status: headers.indexOf('status'),
      priority: headers.indexOf('priority'),
      category: headers.indexOf('category'),
      assignee: headers.indexOf('assigned to'),
      assignedBy: headers.indexOf('assigned by'),
      created: headers.indexOf('created'),
      due: headers.indexOf('due'),
      completed: headers.indexOf('completed'),
      subtasks: headers.indexOf('subtasks'),
      notes: headers.indexOf('notes'),
      waitingOn: headers.indexOf('waiting on'),
      repeat: headers.indexOf('repeat'),
      starred: headers.indexOf('starred')
    };

    // skip tasks already on the list (or archived), and repeats within the file: same name + created date
    const taskKey = (name, created) => name.trim().toLowerCase() + '|' + toISODate(created);
    const seen = new Set(todos.concat(archivedTasks).map(t => taskKey(t.text || '', t.createdAt)));
    let skippedCount = 0;

    if (idx.task === -1) {
      showImportStatus("That doesn't look like a file exported from this app.", 'error');
      return;
    }

    let importedCount = 0;
    let newCategoryAdded = false;
    let newAssigneeAdded = false;
    let newAssignedByAdded = false;

    for (let r = 1; r < parsed.length; r++) {
      const row = parsed[r];
      const text_ = (row[idx.task] || '').trim();
      if (!text_) continue;

      const hasStatusColumn = idx.status !== -1;
      const statusValue = hasStatusColumn ? (row[idx.status] || '').trim().toLowerCase() : '';
      const done = hasStatusColumn ? statusValue === 'completed' : true;
      const pending = hasStatusColumn ? statusValue === 'pending' : false;

      let priority = (idx.priority !== -1 ? row[idx.priority] : 'medium') || 'medium';
      priority = priority.trim().toLowerCase();
      if (!['high', 'medium', 'low'].includes(priority)) priority = 'medium';

      const category = idx.category !== -1 ? (row[idx.category] || '').trim() : '';
      const assigneesRaw = idx.assignee !== -1 ? (row[idx.assignee] || '').trim() : '';
      const importedAssignees = assigneesRaw
        ? assigneesRaw.split(/[;,]/).map(s => s.trim()).filter(Boolean)
        : [];
      const assignedTo = importedAssignees[0] || '';
      const assignedBy = idx.assignedBy !== -1 ? (row[idx.assignedBy] || '').trim() : '';
      const dueDate = idx.due !== -1 && /^\d{4}-\d{2}-\d{2}$/.test((row[idx.due] || '').trim())
        ? row[idx.due].trim()
        : '';
      const createdAt = idx.created !== -1
        ? (parseISODateToTimestamp((row[idx.created] || '').trim()) || Date.now())
        : Date.now();
      const key = taskKey(text_, createdAt);
      if (seen.has(key)) { skippedCount++; continue; }
      seen.add(key);
      const completedAt = done && idx.completed !== -1
        ? parseISODateToTimestamp((row[idx.completed] || '').trim())
        : null;
      let subtasks = [];
      if (idx.subtasks !== -1 && row[idx.subtasks]) {
        subtasks = row[idx.subtasks]
          .split('|')
          .map(s => s.trim())
          .filter(Boolean)
          .map(s => {
            const dateMatch = s.match(/\((\d{4}-\d{2}-\d{2})\)\s*$/);
            const subCreatedAt = dateMatch ? (parseISODateToTimestamp(dateMatch[1]) || createdAt) : createdAt;
            const withoutCreated = dateMatch ? s.slice(0, dateMatch.index).trim() : s;
            // a subtask's own due date is written as "(due YYYY-MM-DD)" just before the created date
            const dueMatch = withoutCreated.match(/\s*\(due (\d{4}-\d{2}-\d{2})\)\s*$/i);
            const subDue = dueMatch ? dueMatch[1] : null;
            const withoutDate = dueMatch ? withoutCreated.slice(0, dueMatch.index).trim() : withoutCreated;
            const noteMatch = withoutDate.match(/^\(note\)\s*(.*)$/i);
            if (noteMatch) {
              return { id: uid(), text: noteMatch[1], done: false, type: 'note', createdAt: subCreatedAt };
            }
            const match = withoutDate.match(/^\[([ x])\]\s*(.*)$/i);
            if (match) {
              return { id: uid(), text: match[2], done: match[1].toLowerCase() === 'x', type: 'subtask', createdAt: subCreatedAt, dueDate: subDue };
            }
            return { id: uid(), text: withoutDate, done: false, type: 'subtask', createdAt: subCreatedAt, dueDate: subDue };
          });
      } else if (idx.notes !== -1 && row[idx.notes]) {
        const notesRaw = row[idx.notes].trim();
        if (notesRaw) subtasks = [{ id: uid(), text: notesRaw, done: false, type: 'subtask', createdAt }];
      }

      todos.push({
        id: uid(),
        text: text_,
        summary: idx.summary !== -1 ? (row[idx.summary] || '').trim() : '',
        remindAt: idx.remindAt !== -1 && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test((row[idx.remindAt] || '').trim()) ? row[idx.remindAt].trim() : null,
        done,
        pending,
        createdAt,
        priority,
        dueDate,
        category,
        assignedTo,
        assignees: importedAssignees,
        assignedBy,
        subtasks,
        completedAt,
        waitingOn: idx.waitingOn !== -1 ? (row[idx.waitingOn] || '').trim() : '',
        repeat: idx.repeat !== -1 && ['daily', 'weekdays', 'weekly', 'monthly'].includes((row[idx.repeat] || '').trim()) && dueDate ? row[idx.repeat].trim() : '',
        starred: idx.starred !== -1 && /^(yes|true|1)$/i.test((row[idx.starred] || '').trim())
      });

      if (category && !categories.includes(category)) {
        categories.push(category);
        newCategoryAdded = true;
      }

      importedAssignees.forEach(person => {
        if (!assignees.includes(person)) {
          assignees.push(person);
          newAssigneeAdded = true;
        }
      });

      if (assignedBy && !assignedByOptions.includes(assignedBy)) {
        assignedByOptions.push(assignedBy);
        newAssignedByAdded = true;
      }

      importedCount++;
    }

    const skippedNote = skippedCount ? ' Skipped ' + skippedCount + ' already on your list (same name and created date).' : '';
    if (importedCount === 0) {
      showImportStatus(skippedCount ? 'Nothing new to import.' + skippedNote : 'No valid tasks found in that file.', skippedCount ? 'success' : 'error');
      return;
    }

    save();
    if (newCategoryAdded) {
      sortAlpha(categories);
      saveCategories();
      populateCategorySelect();
      renderCategoryList();
    }
    if (newAssigneeAdded) {
      sortAlpha(assignees);
      saveAssignees();
      populateAssigneeChecklist();
      renderAssigneeList();
    }
    if (newAssignedByAdded) {
      sortAlpha(assignedByOptions);
      saveAssignedByOptions();
      populateAssignedBySelect();
      renderAssignedByList();
    }
    render();
    showImportStatus('Imported ' + importedCount + (importedCount === 1 ? ' task.' : ' tasks.') + skippedNote, 'success');
  }

  function showImportStatus(message, type) {
    const el = document.getElementById('importStatus');
    el.textContent = message;
    el.className = 'import-status' + (type ? ' ' + type : '');
  }

  function downloadCsv(headers, rows, filename) {
    const csv = [headers, ...rows]
      .map(row => row.map(csvEscape).join(','))
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  function summarizeSubtasks(item) {
    if (item.subtasks && item.subtasks.length > 0) {
      return item.subtasks
        .map(s => {
          const isNote = s.type === 'note';
          const checkbox = isNote ? '(note)' : '[' + (s.done ? 'x' : ' ') + ']';
          const due = !isNote && s.dueDate ? ' (due ' + s.dueDate + ')' : '';
          return checkbox + ' ' + s.text + due + ' (' + toISODate(s.createdAt || item.createdAt) + ')';
        })
        .join(' | ');
    }
    return '';
  }

  function getAssigneesText(item) {
    const list = item.assignees || (item.assignedTo ? [item.assignedTo] : []);
    return list.join('; ');
  }

  function exportCompleted() {
    const completedItems = todos.filter(t => t.done);
    const headers = ['Task', 'Summary', 'Priority', 'Category', 'Assigned To', 'Assigned By', 'Created', 'Due', 'Completed', 'Subtasks'];
    if (TASK_REFS) headers.push('Ref');
    const rows = completedItems.map(item => [
      item.text,
      item.summary || '',
      item.priority || 'medium',
      item.category || '',
      getAssigneesText(item),
      item.assignedBy || '',
      toISODate(item.createdAt),
      toISODate(item.dueDate),
      toISODate(item.completedAt),
      summarizeSubtasks(item)
    ].concat(TASK_REFS ? [item.ref || ''] : []));

    downloadCsv(headers, rows, 'completed-tasks-' + todayDateString() + '.csv');
    hasExportedThisSession = true;
    lastExportAt = Date.now();
    queuedStorageSet(LAST_EXPORT_KEY, String(lastExportAt));
    updateFooterStatus();
  }

  function exportAllTasks() {
    const headers = ['Task', 'Summary', 'Status', 'Priority', 'Category', 'Assigned To', 'Assigned By', 'Created', 'Due', 'Completed', 'Subtasks', 'Waiting On', 'Repeat', 'Starred', 'Remind At'];
    if (TASK_REFS) headers.push('Ref');
    const rows = todos.map(item => [
      item.text,
      item.summary || '',
      item.done ? 'Completed' : (item.pending ? 'Pending' : 'Active'),
      item.priority || 'medium',
      item.category || '',
      getAssigneesText(item),
      item.assignedBy || '',
      toISODate(item.createdAt),
      toISODate(item.dueDate),
      toISODate(item.completedAt),
      summarizeSubtasks(item),
      item.waitingOn || '',
      item.repeat || '',
      item.starred ? 'yes' : '',
      item.remindAt || ''
    ].concat(TASK_REFS ? [item.ref || ''] : []));

    downloadCsv(headers, rows, 'all-tasks-' + todayDateString() + '.csv');
    hasExportedThisSession = true;
    lastExportAt = Date.now();
    queuedStorageSet(LAST_EXPORT_KEY, String(lastExportAt));
    updateFooterStatus();
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str == null ? '' : String(str);
    return div.innerHTML;
  }

  function generateReport() {
    const includeCompleted = document.getElementById('reportIncludeCompleted').checked;
    const active = todos.filter(t => !t.done && !t.pending);
    const pendingTasks = todos.filter(t => !t.done && t.pending);
    const completed = todos.filter(t => t.done);
    const priorityOrder = { high: 0, medium: 1, low: 2 };

    const priorityCounts = { high: 0, medium: 0, low: 0 };
    active.forEach(t => { priorityCounts[t.priority || 'medium']++; });

    const categoryCounts = {};
    active.forEach(t => {
      const cat = t.category || 'Uncategorized';
      categoryCounts[cat] = (categoryCounts[cat] || 0) + 1;
    });

    let totalSubtasks = 0;
    let doneSubtasks = 0;
    todos.forEach(t => {
      (t.subtasks || []).forEach(s => {
        totalSubtasks++;
        if (s.done) doneSubtasks++;
      });
    });

    const openPool = todos.filter(t => !t.done);
    const todayStrRpt = todayDateString();
    const todayTimeRpt = new Date(todayStrRpt + 'T00:00:00').getTime();
    const weekEndTimeRpt = todayTimeRpt + 7 * 24 * 60 * 60 * 1000;
    const nextWeekTasks = openPool
      .filter(t => {
        if (!t.dueDate) return false;
        const d = new Date(t.dueDate + 'T00:00:00');
        if (isNaN(d.getTime())) return false;
        return d.getTime() >= todayTimeRpt && d.getTime() <= weekEndTimeRpt;
      })
      .sort((a, b) => (a.dueDate || '').localeCompare(b.dueDate || ''));
    const urgentTasks = openPool
      .filter(t => isPastDue(t.dueDate) || (t.priority || 'medium') === 'high')
      .sort((a, b) => priorityOrder[a.priority || 'medium'] - priorityOrder[b.priority || 'medium']);

    function renderTaskBlock(t) {
      const subs = t.subtasks || [];
      const subsDone = subs.filter(s => s.done).length;
      const subtaskHtml = subs.length > 0
        ? '<ul class="rpt-subtasks">' + subs.map(s =>
            '<li class="' + (s.done ? 'rpt-sub-done' : '') + '">' +
            (s.done ? '\u2611' : '\u2610') + ' ' + escapeHtml(s.text) +
            '</li>'
          ).join('') + '</ul>'
        : '';

      return '<div class="rpt-task">' +
        '<div class="rpt-task-row">' +
          '<span class="rpt-task-name">' + escapeHtml(t.text) + '</span>' +
          '<span class="rpt-tag rpt-priority-' + (t.priority || 'medium') + '">' + (t.priority || 'medium') + '</span>' +
        '</div>' +
        '<div class="rpt-task-meta">' +
          ((t.summary || '').trim() ? '<span><em>' + escapeHtml(t.summary.trim()) + '</em></span>' : '') +
          (t.category ? '<span>Category: ' + escapeHtml(t.category) + '</span>' : '') +
          (getAssigneesText(t) ? '<span>Assigned: ' + escapeHtml(getAssigneesText(t).replace(/;/g, ',')) + '</span>' : '') +
          (t.assignedBy ? '<span>From: ' + escapeHtml(t.assignedBy) + '</span>' : '') +
          (t.dueDate ? '<span>Due: ' + escapeHtml(toISODate(t.dueDate)) + '</span>' : '') +
          (t.done && t.completedAt ? '<span>Completed: ' + escapeHtml(toISODate(t.completedAt)) + '</span>' : '') +
          (subs.length > 0 ? '<span>Subtasks: ' + subsDone + '/' + subs.length + '</span>' : '') +
        '</div>' +
        subtaskHtml +
        '</div>';
    }

    const activeSorted = active.slice().sort((a, b) => priorityOrder[a.priority || 'medium'] - priorityOrder[b.priority || 'medium']);
    const pendingSorted = pendingTasks.slice().sort((a, b) => priorityOrder[a.priority || 'medium'] - priorityOrder[b.priority || 'medium']);
    const completedSorted = completed.slice().sort((a, b) => (b.completedAt || 0) - (a.completedAt || 0));

    const now = new Date();
    const genDD = String(now.getDate()).padStart(2, '0');
    const genMM = String(now.getMonth() + 1).padStart(2, '0');
    const genYYYY = now.getFullYear();
    const genTime = now.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
    const generatedStr = genDD + '/' + genMM + '/' + genYYYY + ' ' + genTime;

    const html = '<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Summary Report</title><style>' +
      'body{font-family:Georgia,serif;color:#222;max-width:800px;margin:40px auto;padding:0 20px;}' +
      'h1{font-size:22px;margin-bottom:4px;}' +
      '.rpt-generated{color:#777;font-size:12px;margin-bottom:24px;}' +
      '.rpt-stats{display:grid;grid-template-columns:repeat(4,1fr);gap:16px 20px;padding:16px 0;border-top:2px solid #222;border-bottom:2px solid #222;margin-bottom:24px;}' +
      '.rpt-stat{font-size:12px;text-align:center;}' +
      '.rpt-stat b{display:block;font-size:19px;}' +
      'h2{font-size:16px;border-bottom:1px solid #ccc;padding-bottom:6px;margin-top:32px;}' +
      '.rpt-task{padding:12px 0;border-bottom:2px solid #999;}' +
      '.rpt-task-row{display:flex;justify-content:space-between;align-items:center;}' +
      '.rpt-task-name{font-weight:bold;font-size:14px;}' +
      '.rpt-tag{font-size:10px;text-transform:uppercase;letter-spacing:0.5px;padding:2px 7px;border-radius:3px;border:1px solid #999;}' +
      '.rpt-priority-high{color:#b33a3a;border-color:#b33a3a;}' +
      '.rpt-priority-medium{color:#96631e;border-color:#96631e;}' +
      '.rpt-priority-low{color:#3f6b4f;border-color:#3f6b4f;}' +
      '.rpt-task-meta{font-size:11px;color:#666;margin-top:4px;display:flex;gap:14px;flex-wrap:wrap;}' +
      '.rpt-task-meta span{margin-right:14px;}' +
      '.rpt-task-meta span:last-child{margin-right:0;}' +
      '.rpt-subtasks{margin:6px 0 0;padding-left:20px;font-size:12px;}' +
      '.rpt-subtasks li{margin-bottom:2px;}' +
      '.rpt-sub-done{color:#888;text-decoration:line-through;}' +
      '.rpt-empty{color:#999;font-style:italic;font-size:13px;}' +
      '.rpt-highlights{display:flex;flex-wrap:wrap;gap:24px;background:#f7f7f7;border:2px solid #000;border-radius:6px;padding:16px 18px;margin-bottom:28px;}' +
      '.rpt-highlights h2{width:100%;margin:0 0 12px;border:none;padding:0;font-size:15px;}' +
      '.rpt-highlight-col{flex:1 1 240px;min-width:0;}' +
      '.rpt-highlight-col h3{font-size:12px;text-transform:uppercase;letter-spacing:0.5px;color:#555;margin:0 0 8px;}' +
      '.rpt-highlight-list{list-style:none;margin:0;padding:0;}' +
      '.rpt-highlight-list li{padding:9px 0;border-bottom:1px solid #e5e5e5;}' +
      '.rpt-highlight-task{font-size:14px;line-height:1.5;color:#222;}' +
      '.rpt-highlight-meta{margin-top:3px;font-size:11px;letter-spacing:0.3px;color:#777;}' +
      '.rpt-highlight-date{font-weight:bold;color:#555;}' +
      '.rpt-highlight-no-date{font-style:italic;color:#999;}' +
      '.rpt-highlight-flag{display:inline-block;margin-top:5px;margin-right:5px;font-size:9px;font-weight:bold;letter-spacing:0.5px;padding:2px 6px;border-radius:3px;color:#fff;}' +
      '.rpt-flag-overdue{background:#b33a3a;}' +
      '.rpt-flag-high{background:#96631e;}' +
      '.rpt-print-btn{position:fixed;top:20px;right:20px;background:#222;color:#fff;border:none;padding:8px 16px;font-size:12px;letter-spacing:0.5px;cursor:pointer;border-radius:3px;}' +
      '@media print{.rpt-print-btn{display:none;}}' +
      '</style></head><body>' +
      '<button class="rpt-print-btn" onclick="window.print()">Print / Save as PDF</button>' +
      '<h1>Summary Report</h1>' +
      '<div class="rpt-generated">Generated ' + escapeHtml(generatedStr) + '</div>' +
      '<div class="rpt-stats">' +
        '<div class="rpt-stat"><b>' + todos.length + '</b>Total tasks</div>' +
        '<div class="rpt-stat"><b>' + active.length + '</b>Active</div>' +
        '<div class="rpt-stat"><b>' + pendingTasks.length + '</b>Pending</div>' +
        '<div class="rpt-stat"><b>' + completed.length + '</b>Completed</div>' +
        '<div class="rpt-stat"><b>' + priorityCounts.high + '</b>High priority</div>' +
        '<div class="rpt-stat"><b>' + priorityCounts.medium + '</b>Medium priority</div>' +
        '<div class="rpt-stat"><b>' + priorityCounts.low + '</b>Low priority</div>' +
        '<div class="rpt-stat"><b>' + doneSubtasks + '/' + totalSubtasks + '</b>Subtasks done</div>' +
      '</div>' +
      '<div class="rpt-highlights">' +
        '<h2>Highlights</h2>' +
        '<div class="rpt-highlight-col">' +
          '<h3>Due in the Next 7 Days (' + nextWeekTasks.length + ')</h3>' +
          (nextWeekTasks.length > 0
            ? '<ul class="rpt-highlight-list">' + nextWeekTasks.map(t =>
                '<li>' +
                  '<div class="rpt-highlight-task">' + escapeHtml(t.text) + '</div>' +
                  '<div class="rpt-highlight-meta">Due <span class="rpt-highlight-date">' + escapeHtml(toUKDateShort(t.dueDate)) + '</span></div>' +
                '</li>'
              ).join('') + '</ul>'
            : '<div class="rpt-empty">Nothing due in the next 7 days.</div>') +
        '</div>' +
        '<div class="rpt-highlight-col">' +
          '<h3>Overdue or High Priority (' + urgentTasks.length + ')</h3>' +
          (urgentTasks.length > 0
            ? '<ul class="rpt-highlight-list">' + urgentTasks.map(t =>
                '<li>' +
                  '<div class="rpt-highlight-task">' + escapeHtml(t.text) + '</div>' +
                  '<div class="rpt-highlight-meta">' +
                    (isPastDue(t.dueDate) ? '<span class="rpt-highlight-flag rpt-flag-overdue">OVERDUE</span>' : '') +
                    ((t.priority || 'medium') === 'high' ? '<span class="rpt-highlight-flag rpt-flag-high">HIGH</span>' : '') +
                    (t.dueDate ? ' Due <span class="rpt-highlight-date">' + escapeHtml(toUKDateShort(t.dueDate)) + '</span>' : ' <span class="rpt-highlight-no-date">No due date</span>') +
                  '</div>' +
                '</li>'
              ).join('') + '</ul>'
            : '<div class="rpt-empty">Nothing overdue or high priority.</div>') +
        '</div>' +
      '</div>' +
      '<h2>Active Tasks (' + active.length + ')</h2>' +
      (activeSorted.length > 0 ? activeSorted.map(renderTaskBlock).join('') : '<div class="rpt-empty">No active tasks.</div>') +
      '<h2>Pending Tasks (' + pendingTasks.length + ')</h2>' +
      (pendingSorted.length > 0 ? pendingSorted.map(renderTaskBlock).join('') : '<div class="rpt-empty">No pending tasks.</div>') +
      (includeCompleted
        ? '<h2>Completed Tasks (' + completed.length + ')</h2>' +
          (completedSorted.length > 0 ? completedSorted.map(renderTaskBlock).join('') : '<div class="rpt-empty">No completed tasks.</div>')
        : '') +
      '</body></html>';

    document.getElementById('reportFrame').srcdoc = html;
    document.getElementById('reportOverlay').classList.add('open');
    document.getElementById('reportClose').focus();
  }

  document.getElementById('reportClose').addEventListener('click', () => {
    document.getElementById('reportOverlay').classList.remove('open');
  });
  document.getElementById('reportPrint').addEventListener('click', () => {
    const f = document.getElementById('reportFrame');
    f.contentWindow.focus();
    f.contentWindow.print();
  });

  exportBtn.addEventListener('click', exportCompleted);
  exportAllBtn.addEventListener('click', exportAllTasks);
  reportBtn.addEventListener('click', generateReport);

  reminderEmailInput.addEventListener('change', () => {
    queuedStorageSet(REMINDER_EMAIL_KEY, reminderEmailInput.value.trim());
  });

  function emailPriorityTasks() {
    const to = reminderEmailInput.value.trim();
    const todayStr = todayDateString();

    const overdue = todos.filter(t => !t.done && isPastDue(t.dueDate));
    const dueToday = todos.filter(t => !t.done && t.dueDate === todayStr);
    const highPriority = todos.filter(t =>
      !t.done &&
      (t.priority || 'medium') === 'high' &&
      !isPastDue(t.dueDate) &&
      t.dueDate !== todayStr
    );

    if (overdue.length === 0 && dueToday.length === 0 && highPriority.length === 0) {
      showToast('Nothing overdue, due today, or high priority right now.');
      return;
    }

    const totalCount = overdue.length + dueToday.length + highPriority.length;
    const subject = 'Priority Tasks (' + totalCount + ') - ' + toUKDateShort(todayStr);

    const lines = [];
    if (overdue.length > 0) {
      lines.push('OVERDUE (' + overdue.length + ')');
      overdue.forEach(t => {
        lines.push('- ' + t.text + (t.dueDate ? ' (was due ' + toUKDateShort(t.dueDate) + ')' : ''));
      });
      lines.push('');
    }
    if (dueToday.length > 0) {
      lines.push('DUE TODAY (' + dueToday.length + ')');
      dueToday.forEach(t => lines.push('- ' + t.text));
      lines.push('');
    }
    if (highPriority.length > 0) {
      lines.push('HIGH PRIORITY (' + highPriority.length + ')');
      highPriority.forEach(t => {
        lines.push('- ' + t.text + (t.dueDate ? ' (due ' + toUKDateShort(t.dueDate) + ')' : ''));
      });
    }

    const includeReport = document.getElementById('emailReportOptionPdf').checked;
    if (includeReport) {
      lines.push('');
      lines.push('(A copy of the Summary Report has been opened in another tab \u2014 use "Print / Save as PDF" there, then attach it to this email before sending.)');
    }

    const body = lines.join('\n');
    const mailto = 'mailto:' + encodeURIComponent(to) +
      '?subject=' + encodeURIComponent(subject) +
      '&body=' + encodeURIComponent(body);

    if (includeReport) {
      generateReport();
    }

    window.location.href = mailto;
  }

  emailPriorityBtn.addEventListener('click', emailPriorityTasks);

  document.getElementById('importBtn').addEventListener('click', () => {
    const fileInput = document.getElementById('importFileInput');
    const file = fileInput.files && fileInput.files[0];
    if (!file) {
      showImportStatus('Choose a CSV file first.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => importTasksFromCsv(reader.result);
    reader.onerror = () => showImportStatus('Could not read that file.', 'error');
    reader.readAsText(file);
  });


  // ---------- Notepad: one scratch pad per list, kept (and synced) when closed ----------
  // Shown formatted; click the text to type. Saved a moment after each change, and on closing.
  const NOTEPAD_KEY = STORAGE_PREFIX + 'notepad';
  const notepadOverlay = document.getElementById('notepadOverlay');
  const notepadView = document.getElementById('notepadView');
  const notepadInput = document.getElementById('notepadInput');
  const notepadSaved = document.getElementById('notepadSaved');
  const notepadFooter = document.getElementById('notepadFooter');
  let notepadText = '';
  let notepadEditing = false;
  let notepadTimer = null;

  notepadInput.spellcheck = true;
  const notepadBar = buildFormatBar(notepadInput);
  // pressing B / I / List while reading switches to typing first
  notepadBar.addEventListener('pointerdown', () => { if (!notepadEditing) startNotepadEdit(); }, true);
  notepadBar.addEventListener('mousedown', () => { if (!notepadEditing) startNotepadEdit(); }, true);
  notepadFooter.insertBefore(notepadBar, notepadFooter.firstChild);
  // in the Notepad, Enter always starts a new line
  const notepadListBtn = notepadBar.querySelector('.fmt-list');
  notepadListBtn.title = 'Bullet points (one per line)';
  notepadListBtn.setAttribute('aria-label', notepadListBtn.title);
  // Select all: switches to typing (if reading) and highlights everything, ready to copy, format or replace
  const notepadSelectAll = document.createElement('button');
  notepadSelectAll.type = 'button';
  notepadSelectAll.className = 'format-btn fmt-select-all';
  notepadSelectAll.textContent = 'Select all';
  notepadSelectAll.title = 'Select all the text in the Notepad';
  // keep the typing box focused (pressing a button would otherwise end typing)
  notepadSelectAll.addEventListener('pointerdown', e => e.preventDefault());
  notepadSelectAll.addEventListener('mousedown', e => e.preventDefault());
  notepadSelectAll.addEventListener('click', () => {
    if (!notepadEditing) startNotepadEdit();
    notepadInput.focus();
    notepadInput.select();
    notepadInput.scrollTop = 0;
  });
  notepadBar.appendChild(notepadSelectAll);
  // Email the Notepad (same choices as a task's Email button; for users in config.js emailTaskUsers)
  if (emailTaskOn) {
    const notepadEmail = buildEmailMenu(null, () => {
      const text = notepadEditing ? notepadInput.value : notepadText;
      return {
        what: 'notepad',
        subject: 'Notepad, ' + new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }),
        body: plainNoteText(text).trim() || '(The Notepad is empty.)'
      };
    });
    notepadEmail.classList.add('notepad-email');
    notepadFooter.insertBefore(notepadEmail, document.getElementById('notepadDeleteAll'));
  }

  function renderNotepadView() {
    if (notepadText.trim()) {
      notepadView.innerHTML = formatNoteHtml(notepadText);
      notepadView.classList.remove('empty');
    } else {
      notepadView.textContent = 'Nothing here yet. Click to start typing.';
      notepadView.classList.add('empty');
    }
  }
  function saveNotepadNow() {
    clearTimeout(notepadTimer);
    notepadTimer = null;
    if (notepadEditing) notepadText = notepadInput.value;
    queuedStorageSet(NOTEPAD_KEY, notepadText);
    notepadSaved.textContent = '✓ Saved';
  }
  function startNotepadEdit() {
    if (notepadEditing) return;
    notepadEditing = true;
    notepadInput.value = notepadText;
    notepadView.hidden = true;
    notepadInput.hidden = false;
    notepadInput.focus();
    notepadInput.setSelectionRange(notepadInput.value.length, notepadInput.value.length);
  }
  function finishNotepadEdit() {
    if (!notepadEditing) return;
    if (notepadTimer || notepadInput.value !== notepadText) saveNotepadNow();
    notepadEditing = false;
    notepadInput.hidden = true;
    notepadView.hidden = false;
    renderNotepadView();
  }
  async function openNotepad() {
    try {
      const r = await storageGet(NOTEPAD_KEY);
      notepadText = r ? String(r.value) : '';
    } catch (e) { /* keep what we had */ }
    notepadSaved.textContent = '';
    notepadEditing = false;
    notepadInput.hidden = true;
    notepadView.hidden = false;
    renderNotepadView();
    notepadOverlay.classList.add('open');
    if (!notepadText.trim()) startNotepadEdit();
    else notepadView.focus();
  }
  function closeNotepad() {
    finishNotepadEdit();
    notepadOverlay.classList.remove('open');
    document.getElementById('notepadBtn').focus();
  }

  document.getElementById('notepadBtn').addEventListener('click', openNotepad);
  document.getElementById('closeNotepadBtn').addEventListener('click', closeNotepad);
  document.getElementById('notepadDone').addEventListener('click', closeNotepad);
  notepadOverlay.addEventListener('click', e => { if (e.target === notepadOverlay) closeNotepad(); });
  notepadView.addEventListener('click', e => {
    if (e.target.closest('a')) return;   // a link opens the page, not the editor
    startNotepadEdit();
  });
  notepadView.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.target.closest('a')) { e.preventDefault(); startNotepadEdit(); }
  });
  notepadInput.addEventListener('input', () => {
    notepadSaved.textContent = 'Saving…';
    clearTimeout(notepadTimer);
    notepadTimer = setTimeout(saveNotepadNow, 700);
  });
  // leaving the box shows the formatted text again (the format buttons keep the box focused, so they don't)
  notepadInput.addEventListener('blur', () => {
    setTimeout(() => { if (notepadOverlay.classList.contains('open') && document.activeElement !== notepadInput) finishNotepadEdit(); }, 0);
  });
  document.getElementById('notepadDeleteAll').addEventListener('click', async () => {
    const current = notepadEditing ? notepadInput.value : notepadText;
    if (!current.trim()) { showToast('The Notepad is already empty.'); return; }
    if (!(await askConfirm('Delete everything in your Notepad? This can\'t be undone.', 'Delete all'))) return;
    notepadInput.value = '';
    notepadText = '';
    clearTimeout(notepadTimer);
    notepadTimer = null;
    queuedStorageSet(NOTEPAD_KEY, '');
    notepadEditing = false;
    notepadInput.hidden = true;
    notepadView.hidden = false;
    renderNotepadView();
    notepadSaved.textContent = 'Notepad cleared';
  });
  // another device changed the Notepad: show it, unless it's being typed in here right now
  window.addEventListener('todo-remote-update', async () => {
    if (notepadEditing) return;
    try {
      const r = await storageGet(NOTEPAD_KEY);
      notepadText = r ? String(r.value) : '';
      if (notepadOverlay.classList.contains('open')) renderNotepadView();
    } catch (e) { /* keep what is on screen */ }
  });

  // ---------- keyboard shortcuts and focus return ----------
  // ---------- Messages between account holders ----------
  // Kept in one shared file on GitHub (data/messages.json, plain text, not encrypted), checked once a minute.
  const MSG_ME = (new URLSearchParams(location.search).get('u') || '').toLowerCase();
  const MSG_USERS = (window.TODO_CONFIG && TODO_CONFIG.users) || [];
  const msgName = id => (MSG_USERS.find(u => u.id === id) || {}).name || id;
  const messagesOverlay = document.getElementById('messagesOverlay');
  const messagesBtn = document.getElementById('messagesBtn');
  const messagesBadge = document.getElementById('messagesBadge');
  const msgList = document.getElementById('msgList');
  const msgCompose = document.getElementById('msgCompose');
  const msgTo = document.getElementById('msgTo');
  const msgText = document.getElementById('msgText');
  const msgAbout = document.getElementById('msgAbout');
  const msgStatus = document.getElementById('msgStatus');
  const msgSend = document.getElementById('msgSend');
  const msgNotice = document.getElementById('msgNotice');
  const MSG_CACHE = 'todo_msgs_' + MSG_ME;
  const MSG_POPPED = 'todo_msgs_popped_' + MSG_ME;
  let allMessages = [];
  let msgTab = 'inbox';
  let msgAboutTask = null;     // { id, text } when the message is about a task
  let msgLoading = false;
  let msgLastLoad = 0;
  const canMessage = () => !!(window.TodoGH && TodoGH.cfg && TodoGH.cfg().token);

  try { const c = JSON.parse(localStorage.getItem(MSG_CACHE) || '[]'); if (Array.isArray(c)) allMessages = c; } catch (e) { /* none yet */ }
  const msgPopped = new Set((() => { try { return JSON.parse(sessionStorage.getItem(MSG_POPPED) || '[]'); } catch (e) { return []; } })());
  function rememberPopped(ids) {
    ids.forEach(id => msgPopped.add(id));
    try { sessionStorage.setItem(MSG_POPPED, JSON.stringify([...msgPopped])); } catch (e) { /* fine */ }
  }

  MSG_USERS.filter(u => u.id !== MSG_ME).forEach(u => {
    const o = document.createElement('option');
    o.value = u.id;
    o.textContent = u.name;
    msgTo.appendChild(o);
  });
  if (!msgTo.options.length) messagesBtn.hidden = true;

  enableSpellcheck(msgText);
  if (richNotesOn) document.getElementById('msgFormatRow').appendChild(buildFormatBar(msgText));
  makeResizable(document.querySelector('#messagesOverlay .messages-modal'), 'messageswin', 380, 320);

  function formatWhen(ts) {
    const d = new Date(ts);
    const time = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    if (d.toDateString() === new Date().toDateString()) return 'Today ' + time;
    const y = new Date(); y.setDate(y.getDate() - 1);
    if (d.toDateString() === y.toDateString()) return 'Yesterday ' + time;
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' }) + ' ' + time;
  }
  const notDeleted = m => !(m.deletedBy || []).includes(MSG_ME);
  const myInbox = () => allMessages.filter(m => m.to === MSG_ME && notDeleted(m)).sort((a, b) => b.sentAt - a.sentAt);
  const mySent = () => allMessages.filter(m => m.from === MSG_ME && notDeleted(m)).sort((a, b) => b.sentAt - a.sentAt);
  const unreadMessages = () => myInbox().filter(m => !m.readAt);

  function keepMessages(list) {
    allMessages = list.filter(m => m.to === MSG_ME || m.from === MSG_ME);
    try { localStorage.setItem(MSG_CACHE, JSON.stringify(allMessages)); } catch (e) { /* storage full: fine */ }
    updateMessagesBadge();
    if (messagesOverlay.classList.contains('open') && msgTab !== 'new') renderMessages();
  }

  function updateMessagesBadge() {
    const n = unreadMessages().length;
    messagesBadge.textContent = n;
    messagesBadge.hidden = !n;
    messagesBtn.classList.toggle('has-unread', n > 0);
    messagesBtn.title = n ? n + ' unread message' + (n === 1 ? '' : 's') : 'Messages';
    const c = document.getElementById('msgInboxCount');
    c.textContent = n ? '(' + n + ')' : '';
  }

  // change the shared file (re-reading it first, so nobody's message is lost), showing the change here straight away
  async function changeMessages(mutate, failMsg) {
    const before = JSON.stringify(allMessages);
    const local = JSON.parse(before);
    mutate(local);
    keepMessages(local);
    try {
      const saved = await TodoGH.changeMessages(mutate);
      keepMessages(saved.messages);
      return true;
    } catch (e) {
      keepMessages(JSON.parse(before));
      showToast((failMsg || 'Could not update your messages') + ' (' + e.message + ').');
      return false;
    }
  }

  async function loadMessages(force) {
    if (!canMessage() || msgLoading) return;
    if (!force && Date.now() - msgLastLoad < 15000) return;
    msgLoading = true;
    try {
      keepMessages(await TodoGH.readMessages());
      msgLastLoad = Date.now();
      announceNewMessages();
    } catch (e) { /* offline: try again later */ }
    msgLoading = false;
  }

  // a new message pops up the Messages window, or (if something else is open or you're typing) a toast
  function announceNewMessages() {
    const fresh = unreadMessages().filter(m => !msgPopped.has(m.id));
    if (!fresh.length) return;
    rememberPopped(fresh.map(m => m.id));
    const busy = document.querySelector('.modal-overlay.open, .new-task-overlay.open') ||
      /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '');
    if (!busy) { openMessages('inbox'); return; }
    if (messagesOverlay.classList.contains('open')) return;
    const who = [...new Set(fresh.map(m => msgName(m.from)))].join(' and ');
    showToast(fresh.length === 1 ? 'New message from ' + who + '.' : fresh.length + ' new messages from ' + who + '.', () => openMessages('inbox'), 'Open');
  }

  function openTaskById(id) {
    const t = todos.find(x => x.id === id);
    if (!t) return;
    closeMessages();
    if (searchInput.value) { searchInput.value = ''; searchInput.dispatchEvent(new Event('input', { bubbles: true })); }
    filterMode = null;
    expandedIds.clear();
    expandedIds.add(id);
    setPage(t.done ? 'done' : t.pending ? 'pending' : 'active');
  }

  function msgButton(label, cls, onClick) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'msg-action ' + (cls || '');
    b.textContent = label;
    b.addEventListener('click', onClick);
    return b;
  }

  function renderMessages() {
    document.querySelectorAll('#messagesOverlay .msg-tab').forEach(b => {
      const on = b.dataset.tab === msgTab;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    msgNotice.hidden = canMessage();
    const composing = msgTab === 'new';
    msgCompose.hidden = !composing;
    msgList.hidden = composing;
    if (composing) {
      msgAbout.hidden = !msgAboutTask;
      msgAbout.textContent = '';
      if (msgAboutTask) {
        const label = document.createElement('span');
        label.textContent = 'About: ' + msgAboutTask.text;
        const x = document.createElement('button');
        x.type = 'button';
        x.className = 'msg-about-remove';
        x.textContent = '✕';
        x.title = 'Not about this task';
        x.setAttribute('aria-label', 'Remove the task from this message');
        x.addEventListener('click', () => { msgAboutTask = null; renderMessages(); });
        msgAbout.appendChild(label);
        msgAbout.appendChild(x);
      }
      msgSend.disabled = !canMessage();
      return;
    }
    const inbox = msgTab === 'inbox';
    const list = inbox ? myInbox() : mySent();
    msgList.textContent = '';
    if (!list.length) {
      const li = document.createElement('li');
      li.className = 'msg-empty';
      li.textContent = inbox ? 'No messages yet.' : 'You haven\'t sent any messages yet.';
      msgList.appendChild(li);
    }
    if (inbox && unreadMessages().length > 1) {
      const li = document.createElement('li');
      li.className = 'msg-bulk';
      li.appendChild(msgButton('Mark all as read', '', () => markRead(unreadMessages().map(m => m.id))));
      msgList.appendChild(li);
    }
    list.forEach(m => {
      const li = document.createElement('li');
      li.className = 'msg-card' + (inbox && !m.readAt ? ' unread' : '');
      const head = document.createElement('div');
      head.className = 'msg-head';
      const who = document.createElement('strong');
      who.textContent = inbox ? 'From ' + msgName(m.from) : 'To ' + msgName(m.to);
      const when = document.createElement('span');
      when.className = 'msg-when';
      when.textContent = formatWhen(m.sentAt);
      head.appendChild(who);
      head.appendChild(when);
      li.appendChild(head);
      if (m.about && m.about.text) {
        const about = document.createElement('div');
        about.className = 'msg-about';
        const t = document.createElement('span');
        t.textContent = 'About: ' + m.about.text;
        about.appendChild(t);
        if (todos.some(x => x.id === m.about.id)) about.appendChild(msgButton('Open task', 'msg-open-task', () => openTaskById(m.about.id)));
        li.appendChild(about);
      }
      const body = document.createElement('div');
      body.className = 'msg-text subtask-text';
      body.innerHTML = formatNoteHtml(m.text);
      li.appendChild(body);
      const actions = document.createElement('div');
      actions.className = 'msg-actions';
      if (inbox) {
        actions.appendChild(msgButton('Reply', 'msg-reply', () => {
          if (!m.readAt) markRead([m.id]);
          startMessage(m.from, m.about || null);
        }));
        if (!m.readAt) actions.appendChild(msgButton('Mark as read', 'msg-read', () => markRead([m.id])));
      } else {
        const seen = document.createElement('span');
        seen.className = 'msg-seen';
        seen.textContent = m.readAt ? '✓ Read ' + formatWhen(m.readAt) : 'Not read yet';
        actions.appendChild(seen);
      }
      actions.appendChild(msgButton('Delete', 'msg-delete', () => deleteMessage(m)));
      li.appendChild(actions);
      msgList.appendChild(li);
    });
  }

  function markRead(ids) {
    const now = Date.now();
    return changeMessages(all => all.forEach(m => { if (ids.includes(m.id) && m.to === MSG_ME && !m.readAt) m.readAt = now; }));
  }
  async function deleteMessage(m) {
    if (!(await askConfirm('Delete this message? It goes from your ' + (m.to === MSG_ME ? 'Inbox' : 'Sent messages') + ' only.', 'Delete'))) return;
    changeMessages(all => all.forEach(x => {
      if (x.id === m.id) { x.deletedBy = x.deletedBy || []; if (!x.deletedBy.includes(MSG_ME)) x.deletedBy.push(MSG_ME); }
    }), 'Could not delete the message');
  }

  function openMessages(tab) {
    msgTab = tab || 'inbox';
    msgStatus.textContent = '';
    renderMessages();
    messagesOverlay.classList.add('open');
    if (msgTab === 'new') msgText.focus();
    loadMessages(true);
  }
  function closeMessages() {
    messagesOverlay.classList.remove('open');
  }
  // write a new message, optionally to someone and about a task
  function startMessage(to, about) {
    if (to && [...msgTo.options].some(o => o.value === to)) msgTo.value = to;
    msgAboutTask = about ? { id: about.id, text: about.text } : null;
    openMessages('new');
  }
  window.startTaskMessage = item => startMessage(null, { id: item.id, text: item.text });

  async function sendMessage() {
    const text = msgText.value.trim();
    if (!text) { msgText.focus(); return; }
    if (!canMessage()) return;
    const to = msgTo.value;
    const msg = { id: uid(), from: MSG_ME, to, text, sentAt: Date.now() };
    if (msgAboutTask) msg.about = { id: msgAboutTask.id, text: msgAboutTask.text };
    msgSend.disabled = true;
    msgStatus.textContent = 'Sending…';
    const ok = await changeMessages(all => { if (!all.some(m => m.id === msg.id)) all.push(msg); }, 'Could not send the message');
    msgSend.disabled = false;
    msgStatus.textContent = '';
    if (!ok) return;
    msgText.value = '';
    msgAboutTask = null;
    showToast('Message sent to ' + msgName(to) + '.');
    msgTab = 'sent';
    renderMessages();
  }

  messagesBtn.addEventListener('click', () => openMessages(unreadMessages().length || msgTab === 'new' ? 'inbox' : msgTab));
  document.getElementById('closeMessagesBtn').addEventListener('click', closeMessages);
  messagesOverlay.addEventListener('click', e => { if (e.target === messagesOverlay) closeMessages(); });
  document.querySelectorAll('#messagesOverlay .msg-tab').forEach(b => b.addEventListener('click', () => {
    msgTab = b.dataset.tab;
    renderMessages();
    if (msgTab === 'new') msgText.focus();
  }));
  msgSend.addEventListener('click', sendMessage);
  msgText.addEventListener('keydown', e => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); sendMessage(); }
  });

  updateMessagesBadge();
  setTimeout(() => loadMessages(true), 2500);
  setInterval(() => loadMessages(true), 60000);
  window.addEventListener('focus', () => loadMessages(false));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') loadMessages(false); });

  // ---------- Meetings: regular meetings and the subjects to raise at them (users in config.js meetingsUsers) ----------
  // One synced list holds both kinds of item, { kind:'meeting' } and { kind:'subject', meetingId }, each with its own id,
  // so subjects added to the same meeting on two devices are both kept when the lists are merged.
  const MEETINGS_KEY = STORAGE_PREFIX + 'meetings';
  const meetingsOn = ((window.TODO_CONFIG && TODO_CONFIG.meetingsUsers) || []).includes(LIST_USER);
  const meetingsOverlay = document.getElementById('meetingsOverlay');
  const meetingsWindow = document.getElementById('meetingsWindow');
  const meetingTitle = document.getElementById('meetingTitle');
  const meetingDate = document.getElementById('meetingDate');
  const meetingRepeat = document.getElementById('meetingRepeat');
  const subjectNew = document.getElementById('subjectNew');
  let meetingItems = [];
  let openMeetingId = null;
  let editingSubjectId = null;
  let meetingsChain = Promise.resolve();
  makeResizable(meetingsWindow, 'meetingswin', 480, 380);

  async function readMeetings() {
    // straight from storage: storageGet turns a failed read into "nothing saved"
    const r = hasPlatformStorage ? await window.storage.get(MEETINGS_KEY, false) : await storageGet(MEETINGS_KEY);
    const a = r && r.value ? JSON.parse(r.value) : [];
    if (!Array.isArray(a)) throw new Error('unexpected meetings data');
    return a;
  }
  // Every change starts from the latest saved list (another device's changes may just have arrived), one at a time.
  // If the list can't be read, nothing is written, so it can't be replaced with an empty one.
  function changeMeetings(change) {
    meetingsChain = meetingsChain.then(async () => {
      const list = await readMeetings();
      meetingItems = change(list) || list;
      await queuedStorageSet(MEETINGS_KEY, JSON.stringify(meetingItems));
      renderMeetings();
      return true;
    }).catch(() => { showToast('That change to Meetings couldn\'t be saved. Please try again.'); return false; });
    return meetingsChain;
  }
  function changeMeetingItem(id, values) {
    return changeMeetings(list => {
      const x = list.find(i => i.id === id);
      if (x) Object.assign(x, values, { updatedAt: Date.now() });
    });
  }

  const meetingById = id => meetingItems.find(x => x.kind === 'meeting' && x.id === id);
  const byCreated = (a, b) => (a.createdAt || 0) - (b.createdAt || 0);
  const subjectsOf = id => meetingItems.filter(x => x.kind === 'subject' && x.meetingId === id && !x.clearedAt).sort(byCreated);
  function meetingDay(iso) {
    return iso ? new Date(iso + 'T00:00:00').toLocaleDateString('en-GB', { weekday: 'short' }) + ' ' + formatDate(iso) : '';
  }
  // the next date after `iso`; monthly keeps to the chosen day (the 31st goes to the 28th in February, then back to the 31st)
  function stepMeetingDate(iso, repeat, day) {
    if (repeat === 'weekly') return nextDueDate(iso, 'weekly');
    if (repeat === 'fortnightly') return nextDueDate(nextDueDate(iso, 'weekly'), 'weekly');
    if (repeat !== 'monthly') return '';
    const p = iso.split('-').map(Number);
    const last = new Date(p[0], p[1] + 1, 0).getDate();
    return toISODate(new Date(p[0], p[1], Math.min(day || p[2], last)).getTime());
  }
  function followingMeetingDate(m) {
    if (!m.repeat || !m.date) return '';
    let next = stepMeetingDate(m.date, m.repeat, m.day);
    const today = todayDateString();
    while (next && next < today) next = stepMeetingDate(next, m.repeat, m.day);
    return next;
  }

  function meetingButton(label, cls, title, onClick) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'subject-btn ' + (cls || '');
    b.textContent = label;
    b.title = title;
    b.addEventListener('click', onClick);
    return b;
  }

  function renderMeetingList() {
    const box = document.getElementById('meetingList');
    box.textContent = '';
    meetingItems.filter(x => x.kind === 'meeting')
      .sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999') || a.title.localeCompare(b.title))
      .forEach(m => {
        const n = subjectsOf(m.id).filter(s => !s.raised).length;
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'meeting-item' + (m.id === openMeetingId ? ' on' : '');
        if (m.id === openMeetingId) b.setAttribute('aria-current', 'true');
        const t = document.createElement('span');
        t.className = 'meeting-item-title';
        t.textContent = m.title;
        const s = document.createElement('span');
        s.className = 'meeting-item-meta';
        s.textContent = (m.date ? (m.date === todayDateString() ? 'Today' : meetingDay(m.date)) : 'No date') + ' · ' + (n ? n + ' to bring up' : 'nothing to bring up');
        b.append(t, s);
        b.addEventListener('click', () => showMeeting(m.id));
        box.appendChild(b);
      });
  }

  function renderSubject(s) {
    const row = document.createElement('div');
    row.className = 'subject-row' + (s.raised ? ' raised' : '');
    const tick = document.createElement('input');
    tick.type = 'checkbox';
    tick.checked = !!s.raised;
    tick.setAttribute('aria-label', 'Brought up: ' + s.text);
    tick.addEventListener('change', () => changeMeetingItem(s.id, { raised: tick.checked, raisedAt: tick.checked ? Date.now() : null }));
    row.appendChild(tick);

    if (editingSubjectId === s.id) {
      const box = document.createElement('input');
      box.type = 'text';
      box.className = 'subject-edit';
      box.maxLength = 280;
      box.lang = 'en-GB';
      box.spellcheck = true;
      box.value = s.text;
      box.setAttribute('aria-label', 'Edit subject');
      const finish = keep => {
        if (editingSubjectId !== s.id) return;
        editingSubjectId = null;
        const v = box.value.trim();
        if (keep && v && v !== s.text) changeMeetingItem(s.id, { text: v });
        else renderMeetings();
      };
      box.addEventListener('blur', () => finish(true));
      box.addEventListener('keydown', e => {
        if (e.key === 'Enter') { e.preventDefault(); finish(true); }
        else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(false); }
      });
      row.appendChild(box);
      return row;
    }

    const text = document.createElement('button');
    text.type = 'button';
    text.className = 'subject-text';
    text.textContent = s.text;
    text.title = 'Click to edit';
    text.addEventListener('click', () => {
      editingSubjectId = s.id;
      renderMeetings();
      const box = document.querySelector('.subject-edit');
      if (box) box.focus();
    });
    row.appendChild(text);

    const task = s.taskId && todos.find(t => t.id === s.taskId);
    row.appendChild(task
      ? meetingButton(task.done ? '✓ Task done' : 'Open task', 'has-task', 'Open the task made from this subject', () => { closeMeetings(); openTaskById(task.id); })
      : meetingButton('→ Task', '', 'Add this subject to your To-do list', () => subjectToTask(s)));
    row.appendChild(meetingButton('✕', 'subject-x', 'Delete this subject', () => deleteSubject(s)));
    return row;
  }

  // A redraw while the mouse button is down would replace the button being pressed and lose the click (e.g. editing one
  // subject, then ticking another), so it waits until the click is over.
  let meetingsPressed = false, meetingsRedraw = false;
  meetingsWindow.addEventListener('pointerdown', () => { meetingsPressed = true; }, true);
  const meetingsReleased = () => { meetingsPressed = false; if (meetingsRedraw) renderMeetings(); };
  meetingsWindow.addEventListener('click', () => { meetingsPressed = false; }, true); // the click has landed: its own redraw can go ahead
  ['pointerup', 'pointercancel'].forEach(t => document.addEventListener(t, () => setTimeout(meetingsReleased, 0), true));

  function renderMeetings() {
    if (!meetingsOverlay.classList.contains('open')) return;
    if (meetingsPressed) { meetingsRedraw = true; return; }
    meetingsRedraw = false;
    if (openMeetingId && !meetingById(openMeetingId)) openMeetingId = null; // deleted on another device
    renderMeetingList();
    const m = meetingById(openMeetingId);
    meetingsWindow.classList.toggle('showing-meeting', !!m);
    document.getElementById('meetingDetail').hidden = !m;
    const none = document.getElementById('meetingNone');
    none.hidden = !!m;
    none.textContent = meetingItems.some(x => x.kind === 'meeting')
      ? 'Choose a meeting to see what you want to bring up.'
      : 'No meetings yet. Type a title and press Add, then list what you want to bring up.';
    if (!m) return;

    // leave alone whatever is being typed in
    if (document.activeElement !== meetingTitle) meetingTitle.value = m.title;
    if (document.activeElement !== meetingDate) meetingDate.value = m.date || '';
    meetingRepeat.value = m.repeat || '';

    const subjects = subjectsOf(m.id);
    if (!(editingSubjectId && document.activeElement && document.activeElement.classList.contains('subject-edit'))) {
      const box = document.getElementById('subjectList');
      box.textContent = '';
      if (!subjects.length) {
        const p = document.createElement('p');
        p.className = 'meeting-hint';
        p.textContent = 'Nothing to bring up yet.';
        box.appendChild(p);
      }
      subjects.forEach(s => box.appendChild(renderSubject(s)));
    }

    const raised = subjects.filter(s => s.raised).length;
    const next = followingMeetingDate(m);
    const nextBtn = document.getElementById('meetingNext');
    nextBtn.textContent = m.repeat ? 'Ready for next meeting' : 'Clear ticked subjects';
    nextBtn.hidden = !raised && !next;
    document.getElementById('meetingNextHint').textContent = nextBtn.hidden ? ''
      : 'Clears the ticked subjects and keeps the rest' + (next ? ', then moves the date to ' + meetingDay(next) : '') + '.';

    const past = meetingItems.filter(x => x.kind === 'subject' && x.meetingId === m.id && x.clearedAt).sort((a, b) => b.clearedAt - a.clearedAt || byCreated(a, b));
    document.getElementById('meetingPast').hidden = !past.length;
    document.getElementById('meetingPastSummary').textContent = 'Already brought up (' + past.length + ')';
    const pastList = document.getElementById('meetingPastList');
    pastList.textContent = '';
    past.forEach(s => {
      const row = document.createElement('div');
      row.className = 'subject-row past';
      const t = document.createElement('span');
      t.className = 'subject-text';
      t.textContent = s.text;
      const d = document.createElement('span');
      d.className = 'subject-date';
      d.textContent = formatDate(s.meetingDate || s.raisedAt || s.clearedAt);
      row.append(d, t,
        meetingButton('Bring back', '', 'Put this back on the list for the next meeting', () => changeMeetingItem(s.id, { clearedAt: null, raised: false, raisedAt: null })),
        meetingButton('✕', 'subject-x', 'Delete this subject', () => deleteSubject(s)));
      pastList.appendChild(row);
    });
  }

  function showMeeting(id) {
    openMeetingId = id;
    editingSubjectId = null;
    subjectNew.value = '';
    document.getElementById('meetingPast').open = false;
    renderMeetings();
  }

  async function openMeetings() {
    try { meetingItems = await readMeetings(); }
    catch (e) { showToast('Your meetings couldn\'t be opened. Please try again.'); return; }
    meetingsOverlay.classList.add('open');
    // on a phone the list comes first; on a wider screen go straight to the last one looked at, or the next one due
    if (window.matchMedia('(max-width: 640px)').matches) openMeetingId = null;
    else if (!meetingById(openMeetingId)) {
      const first = meetingItems.filter(x => x.kind === 'meeting').sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999') || a.title.localeCompare(b.title))[0];
      openMeetingId = first ? first.id : null;
    }
    renderMeetings();
    // not after a tap: it would bring up the on-screen keyboard
    if (lastPointerType === 'mouse') (openMeetingId ? subjectNew : document.getElementById('meetingNewTitle')).focus({ preventScroll: true });
  }
  function closeMeetings() {
    if (document.activeElement && meetingsOverlay.contains(document.activeElement)) document.activeElement.blur(); // saves what is being edited
    meetingsOverlay.classList.remove('open');
  }

  function deleteSubject(s) {
    changeMeetings(list => list.filter(x => x.id !== s.id)).then(ok => ok &&
      showToast('Subject deleted.', () => changeMeetings(list => { if (!list.some(x => x.id === s.id)) list.push(Object.assign({}, s, { updatedAt: Date.now() })); })));
  }

  // add the subject to the To-do list as a task, with a note saying which meeting it came from
  function subjectToTask(s) {
    if (s.taskId && todos.some(t => t.id === s.taskId)) return;
    const m = meetingById(s.meetingId);
    const now = Date.now();
    const task = { id: uid(), text: s.text, summary: '', remindAt: null, done: false, createdAt: now, priority: 'medium', dueDate: '', category: '',
      assignedTo: '', assignees: [], assignedBy: '', repeat: '', starred: false,
      subtasks: [{ id: uid(), text: 'From meeting: ' + (m ? m.title : '') + (m && m.date ? ' (' + meetingDay(m.date) + ')' : ''), done: false, type: 'note', createdAt: now, dueDate: null }] };
    todos.push(task);
    s.taskId = task.id; // straight away, so a double click can't add it twice
    render();
    save();
    changeMeetingItem(s.id, { taskId: task.id });
    showToast('Added to your To-do list.', () => { closeMeetings(); openTaskById(task.id); }, 'Open');
  }

  if (meetingsOn) {
    const btn = document.getElementById('meetingsBtn');
    btn.hidden = false;
    btn.addEventListener('click', openMeetings);
    document.getElementById('closeMeetingsBtn').addEventListener('click', () => { closeMeetings(); btn.focus(); });
    meetingsOverlay.addEventListener('click', e => { if (e.target === meetingsOverlay) closeMeetings(); });
    document.getElementById('meetingBack').addEventListener('click', () => showMeeting(null));

    document.getElementById('meetingAddForm').addEventListener('submit', e => {
      e.preventDefault();
      const box = document.getElementById('meetingNewTitle');
      const title = box.value.trim();
      if (!title) { box.focus(); return; }
      const now = Date.now();
      const m = { id: uid(), kind: 'meeting', title, repeat: 'weekly', date: '', day: null, createdAt: now, updatedAt: now };
      box.value = '';
      changeMeetings(list => { list.push(m); }).then(() => { if (meetingById(m.id)) { showMeeting(m.id); subjectNew.focus(); } });
    });
    document.getElementById('subjectAddForm').addEventListener('submit', e => {
      e.preventDefault();
      const text = subjectNew.value.trim();
      const meetingId = openMeetingId;
      subjectNew.focus();
      if (!text || !meetingId) return;
      subjectNew.value = '';
      const now = Date.now();
      changeMeetings(list => { list.push({ id: uid(), kind: 'subject', meetingId, text, raised: false, createdAt: now, updatedAt: now }); }).then(ok => { if (!ok && !subjectNew.value) subjectNew.value = text; });
    });

    meetingTitle.addEventListener('change', () => {
      const v = meetingTitle.value.trim();
      const m = meetingById(openMeetingId);
      if (!m) return;
      if (v) changeMeetingItem(m.id, { title: v });
      else meetingTitle.value = m.title;
    });
    meetingTitle.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); meetingTitle.blur(); } });
    whenDatePicked(meetingDate, v => { if (openMeetingId) changeMeetingItem(openMeetingId, { date: v || '', day: v ? Number(v.slice(8)) : null }); });
    meetingRepeat.addEventListener('change', () => { if (openMeetingId) changeMeetingItem(openMeetingId, { repeat: meetingRepeat.value }); });

    document.getElementById('meetingNext').addEventListener('click', () => {
      const m = meetingById(openMeetingId);
      if (!m) return;
      const next = followingMeetingDate(m);
      const before = { date: m.date, day: m.day };
      const now = Date.now();
      let cleared = [];
      changeMeetings(list => {
        list.forEach(x => {
          if (x.kind === 'subject' && x.meetingId === m.id && x.raised && !x.clearedAt) {
            Object.assign(x, { clearedAt: now, meetingDate: before.date || '', updatedAt: now });
            cleared.push(x.id);
          } else if (x.id === m.id && next) Object.assign(x, { date: next, updatedAt: now });
        });
      }).then(ok => ok && showToast((cleared.length ? cleared.length + ' subject' + (cleared.length === 1 ? '' : 's') + ' cleared.' : 'Nothing was ticked, so everything stays on.') +
        (next ? ' Next meeting: ' + meetingDay(next) + '.' : ''), () => changeMeetings(list => {
        list.forEach(x => {
          if (cleared.includes(x.id)) Object.assign(x, { clearedAt: null, updatedAt: Date.now() });
          else if (x.id === m.id && next) Object.assign(x, before, { updatedAt: Date.now() });
        });
      })));
    });

    document.getElementById('meetingDelete').addEventListener('click', async () => {
      const m = meetingById(openMeetingId);
      if (!m) return;
      if (!(await askConfirm('Delete "' + m.title + '" and all its subjects? This can\'t be undone. Tasks made from them stay on your To-do list.', 'Delete meeting'))) return;
      openMeetingId = null;
      changeMeetings(list => list.filter(x => x.id !== m.id && x.meetingId !== m.id)).then(ok => ok && showToast('Meeting deleted.'));
    });

    // changes from another device
    window.addEventListener('todo-remote-update', () => {
      meetingsChain = meetingsChain.then(async () => { meetingItems = await readMeetings(); renderMeetings(); }).catch(() => { /* keep what is on screen */ });
    });
  }

  const overlayClosers = [
    ['messagesOverlay', 'closeMessagesBtn'],
    ['meetingsOverlay', 'closeMeetingsBtn'],
    ['notepadOverlay', 'closeNotepadBtn'],
    ['newTaskOverlay', 'newTaskWindowClose'],
    ['settingsOverlay', 'closeSettingsBtn'],
    ['reminderOverlay', 'closeReminderBtn'],
    ['dueSummaryOverlay', 'closeDueSummaryBtn'],
    ['reportOverlay', 'reportClose'],
    ['taskEditOverlay', 'taskEditClose']
  ];
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      for (const pair of overlayClosers) {
        const ov = document.getElementById(pair[0]);
        if (ov && ov.classList.contains('open')) { document.getElementById(pair[1]).click(); return; }
      }
      if (selectMode) { exitSelectMode(); return; }
      if (document.activeElement && document.activeElement.blur && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) document.activeElement.blur();
      return;
    }
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '') || (document.activeElement && document.activeElement.isContentEditable);
    if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
    if (document.querySelector('.modal-overlay.open, .new-task-overlay.open')) return;
    if (e.key === 'n') {
      e.preventDefault();
      if (page !== 'active' && page !== 'today' && page !== 'all') setPage('active');
      newTaskBtn.click();
    }
    else if (e.key === '/') { e.preventDefault(); searchInput.focus(); }
  });

  // a click anywhere in a date box opens the calendar, not just a click on its small icon
  // Mouse only: on touch screens (iPad, phones) a tap already opens the calendar, and calling showPicker
  // again straight after shut it again on iPad.
  document.addEventListener('pointerdown', e => { lastPointerType = e.pointerType || 'mouse'; }, true);
  document.addEventListener('click', e => {
    const el = e.target;
    if (lastPointerType !== 'mouse') return;
    if (!(el instanceof HTMLInputElement) || (el.type !== 'date' && el.type !== 'datetime-local') || el.disabled || typeof el.showPicker !== 'function') return;
    try { el.showPicker(); } catch (err) { /* already open, or not allowed here: the browser's own behaviour applies */ }
  });

  // spell check in every typing box (task name, summary, subtasks, notes...), never in password boxes.
  // Switched on when a box is first made or shown, not at the moment it's clicked, so the first word is checked too.
  if (richNotesOn) {
    const isTypingBox = el => (el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && (el.type === 'text' || el.type === 'search'))) &&
      !el.classList.contains('masked') && !el.classList.contains('password-input');
    const spellcheckAll = root => {
      if (isTypingBox(root)) root.spellcheck = true;
      if (root.querySelectorAll) root.querySelectorAll('textarea, input[type="text"], input[type="search"]').forEach(el => { if (isTypingBox(el)) el.spellcheck = true; });
    };
    spellcheckAll(document.body);
    new MutationObserver(list => list.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) spellcheckAll(n); })))
      .observe(document.body, { childList: true, subtree: true });
  }

  let lastOutsideFocus = null;
  document.addEventListener('focusin', e => {
    if (!e.target.closest || !e.target.closest('.modal-overlay, .new-task-overlay')) lastOutsideFocus = e.target;
  });
  // A click on a pop-up's dimmed backdrop closes it, but only when the press also started on the backdrop:
  // pressing inside (selecting text, dragging the resize corner) and letting go outside must not close it.
  let pressStartedOn = null;
  document.addEventListener('pointerdown', e => { pressStartedOn = e.target; }, true);
  document.addEventListener('click', e => {
    const t = e.target;
    if (t && t.classList && (t.classList.contains('modal-overlay') || t.classList.contains('new-task-overlay')) && pressStartedOn !== t) {
      e.stopPropagation();
    }
  }, true);

  // while any pop-up is open the page behind it is locked, so scrolling moves the pop-up, not the page
  function syncScrollLock() {
    document.documentElement.classList.toggle('overlay-open', !!document.querySelector('.modal-overlay.open, .new-task-overlay.open'));
  }
  document.querySelectorAll('.modal-overlay, .new-task-overlay').forEach(ov => {
    let wasOpen = false;
    new MutationObserver(() => {
      const isOpen = ov.classList.contains('open');
      if (wasOpen && !isOpen && lastOutsideFocus && document.contains(lastOutsideFocus)) lastOutsideFocus.focus();
      // a reminder held back while this pop-up was open can show now
      if (wasOpen && !isOpen && ov !== reminderOverlay) checkReminders();
      wasOpen = isOpen;
      syncScrollLock();
    }).observe(ov, { attributes: true, attributeFilter: ['class'] });
  });
  syncScrollLock();

  addBtn.addEventListener('click', addItem);
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter') addItem();
  });
  newSummaryInput.addEventListener('keydown', e => {
    if (e.key === 'Enter') addItem();
  });
  newRemindInput.addEventListener('change', () => {
    if (newRemindInput.value) askNotificationPermission();
  });

  newTaskBtn.addEventListener('click', () => {
    addFormOpen = true;
    render();
    addRow.scrollTop = 0;   // the form scrolls inside the window, so start at the top each time
    input.focus();
  });

  searchInput.addEventListener('input', () => {
    searchTerm = searchInput.value.trim().toLowerCase();
    render();
  });

  sortSelect.addEventListener('change', () => {
    sortBy = sortSelect.value;
    render();
  });

  function toggleFilter(mode) {
    filterMode = (filterMode === mode) ? null : mode;
    setPage(TAB_FILTERS.includes(mode) && STALE_PAGES.includes(page) ? page : 'active');
  }

  document.getElementById('dueTodayStat').addEventListener('click', () => toggleFilter('dueToday'));
  document.getElementById('overdueStat').addEventListener('click', () => toggleFilter('overdue'));
  document.getElementById('dueTodayTopTrigger').addEventListener('click', () => toggleFilter('dueToday'));
  document.getElementById('overdueTopTrigger').addEventListener('click', () => toggleFilter('overdue'));
  document.getElementById('pendingStat').addEventListener('click', () => setPage('pending'));
  document.getElementById('clearFilterBtn').addEventListener('click', () => {
    filterMode = null;
    render();
  });

  function closeNewTaskWindow() {
    resetNewEntries();
    newSummaryInput.value = '';
    newRemindInput.value = '';
    input.value = '';
    prioritySelect.value = 'medium';
    dueDateInput.value = '';
    categorySelect.value = '';
    repeatSelect.value = '';
    selectedAddAssignees = [];
    populateAssigneeChecklist();
    assignedBySelect.value = '';
    addFormOpen = false;
    render();
  }

  cancelAddBtn.addEventListener('click', closeNewTaskWindow);
  document.getElementById('newTaskWindowClose').addEventListener('click', closeNewTaskWindow);
  newTaskOverlay.addEventListener('click', e => {
    if (e.target === newTaskOverlay) closeNewTaskWindow();
  });

  tabActive.addEventListener('click', () => {
    // Clicking the main "To-do" tab always means "show me everything" -
    // clear any leftover Due Today/Overdue filter, even if we're already
    // technically on the active page (e.g. arrived here via a filter).
    filterMode = null;
    setPage('active');
  });
  tabToday.addEventListener('click', () => setPage('today'));
  tabPending.addEventListener('click', () => setPage('pending'));
  tabDone.addEventListener('click', () => setPage('done'));
  tabAll.addEventListener('click', () => setPage('all'));
  // v12.87: a tab's description shows while a mouse is over it. Goes by the pointer itself, not by what the device
  // says it has, because touchscreen laptops can report having no mouse. Finger taps don't show it.
  document.querySelectorAll('.tabs .tab').forEach(tab => {
    tab.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') tab.classList.add('tip-on'); });
    ['pointerleave', 'pointerdown', 'pointercancel'].forEach(t => tab.addEventListener(t, () => tab.classList.remove('tip-on')));
  });
  document.getElementById('staleTrigger').addEventListener('click', () => toggleFilter('stale'));
  document.getElementById('asleepTrigger').addEventListener('click', () => toggleFilter('asleep'));

  function populateCategorySelect() {
    const previousValue = categorySelect.value;
    categorySelect.innerHTML = '';

    const noneOpt = document.createElement('option');
    noneOpt.value = '';
    noneOpt.textContent = 'No category';
    categorySelect.appendChild(noneOpt);

    categories.forEach(cat => {
      const opt = document.createElement('option');
      opt.value = cat;
      opt.textContent = cat;
      categorySelect.appendChild(opt);
    });

    if (categories.includes(previousValue)) {
      categorySelect.value = previousValue;
    } else {
      categorySelect.value = '';
    }
  }

  function renderCategoryList() {
    categoryList.innerHTML = '';

    if (categories.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'category-empty';
      empty.textContent = 'No categories yet. Add one below.';
      categoryList.appendChild(empty);
      return;
    }

    categories.forEach((cat, index) => {
      const li = document.createElement('li');

      const nameInput = document.createElement('input');
      nameInput.type = 'text';
      nameInput.value = cat;
      nameInput.maxLength = 30;
      nameInput.addEventListener('change', () => {
        renameCategory(index, nameInput.value.trim());
      });

      const del = document.createElement('button');
      del.className = 'delete-category';
      del.textContent = 'Remove';
      del.addEventListener('click', () => removeCategory(index));

      li.appendChild(nameInput);
      li.appendChild(del);
      categoryList.appendChild(li);
    });
  }

  function renameCategory(index, newName) {
    if (!newName) {
      renderCategoryList();
      return;
    }
    const oldName = categories[index];
    if (newName === oldName) return;
    categories[index] = newName;
    todos.forEach(t => {
      if (t.category === oldName) t.category = newName;
    });
    sortAlpha(categories);
    saveCategories();
    save();
    populateCategorySelect();
    renderCategoryList();
    render();
  }

  function removeCategory(index) {
    const oldName = categories[index];
    categories.splice(index, 1);
    todos.forEach(t => {
      if (t.category === oldName) t.category = '';
    });
    saveCategories();
    save();
    populateCategorySelect();
    renderCategoryList();
    render();
  }

  function addCategory() {
    const name = newCategoryInput.value.trim();
    if (!name) return;
    if (categories.some(c => c.toLowerCase() === name.toLowerCase())) {
      newCategoryInput.value = '';
      return;
    }
    categories.push(name);
    sortAlpha(categories);
    newCategoryInput.value = '';
    saveCategories();
    populateCategorySelect();
    renderCategoryList();
  }

  function populateAssigneeChecklist() {
    assigneeChecklist.innerHTML = '';

    if (assignees.length === 0) {
      const emptyMsg = document.createElement('div');
      emptyMsg.className = 'assignee-checklist-empty';
      emptyMsg.textContent = 'No one added yet (Settings \u2192 Assigned To).';
      assigneeChecklist.appendChild(emptyMsg);
      return;
    }

    assignees.forEach(person => {
      const label = document.createElement('label');
      label.className = 'assignee-checkbox-row';

      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.checked = selectedAddAssignees.includes(person);
      checkbox.addEventListener('change', () => {
        if (checkbox.checked) {
          if (!selectedAddAssignees.includes(person)) selectedAddAssignees.push(person);
        } else {
          selectedAddAssignees = selectedAddAssignees.filter(p => p !== person);
        }
      });

      const nameSpan = document.createElement('span');
      nameSpan.textContent = person;

      label.appendChild(checkbox);
      label.appendChild(nameSpan);
      assigneeChecklist.appendChild(label);
    });
  }

  function renderAssigneeList() {
    assigneeList.innerHTML = '';

    if (assignees.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'category-empty';
      empty.textContent = 'No one added yet. Add a name below.';
      assigneeList.appendChild(empty);
      return;
    }

    assignees.forEach((person, index) => {
      const li = document.createElement('li');

      const nameInput = document.createElement('input');
      nameInput.type = 'text';
      nameInput.value = person;
      nameInput.maxLength = 30;
      nameInput.addEventListener('change', () => {
        renameAssignee(index, nameInput.value.trim());
      });

      const del = document.createElement('button');
      del.className = 'delete-category';
      del.textContent = 'Remove';
      del.addEventListener('click', () => removeAssignee(index));

      li.appendChild(nameInput);
      li.appendChild(del);
      assigneeList.appendChild(li);
    });
  }

  function renameAssignee(index, newName) {
    if (!newName) {
      renderAssigneeList();
      return;
    }
    const oldName = assignees[index];
    if (newName === oldName) return;
    assignees[index] = newName;
    todos.forEach(t => {
      if (t.assignees) {
        t.assignees = t.assignees.map(p => p === oldName ? newName : p);
      }
      if (t.assignedTo === oldName) t.assignedTo = newName;
    });
    sortAlpha(assignees);
    saveAssignees();
    save();
    populateAssigneeChecklist();
    renderAssigneeList();
    render();
  }

  function removeAssignee(index) {
    const oldName = assignees[index];
    assignees.splice(index, 1);
    todos.forEach(t => {
      if (t.assignees) {
        t.assignees = t.assignees.filter(p => p !== oldName);
      }
      if (t.assignedTo === oldName) t.assignedTo = '';
    });
    saveAssignees();
    save();
    populateAssigneeChecklist();
    renderAssigneeList();
    render();
  }

  function addAssignee() {
    const name = newAssigneeInput.value.trim();
    if (!name) return;
    if (assignees.some(p => p.toLowerCase() === name.toLowerCase())) {
      newAssigneeInput.value = '';
      return;
    }
    assignees.push(name);
    sortAlpha(assignees);
    newAssigneeInput.value = '';
    saveAssignees();
    populateAssigneeChecklist();
    renderAssigneeList();
  }

  function populateAssignedBySelect() {
    const previousValue = assignedBySelect.value;
    assignedBySelect.innerHTML = '';

    const noneOpt = document.createElement('option');
    noneOpt.value = '';
    noneOpt.textContent = 'Unassigned';
    assignedBySelect.appendChild(noneOpt);

    assignedByOptions.forEach(person => {
      const opt = document.createElement('option');
      opt.value = person;
      opt.textContent = person;
      assignedBySelect.appendChild(opt);
    });

    if (assignedByOptions.includes(previousValue)) {
      assignedBySelect.value = previousValue;
    } else {
      assignedBySelect.value = '';
    }
  }

  function renderAssignedByList() {
    assignedByListEl.innerHTML = '';

    if (assignedByOptions.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'category-empty';
      empty.textContent = 'No one added yet. Add a name below.';
      assignedByListEl.appendChild(empty);
      return;
    }

    assignedByOptions.forEach((person, index) => {
      const li = document.createElement('li');

      const nameInput = document.createElement('input');
      nameInput.type = 'text';
      nameInput.value = person;
      nameInput.maxLength = 30;
      nameInput.addEventListener('change', () => {
        renameAssignedBy(index, nameInput.value.trim());
      });

      const del = document.createElement('button');
      del.className = 'delete-category';
      del.textContent = 'Remove';
      del.addEventListener('click', () => removeAssignedBy(index));

      li.appendChild(nameInput);
      li.appendChild(del);
      assignedByListEl.appendChild(li);
    });
  }

  function renameAssignedBy(index, newName) {
    if (!newName) {
      renderAssignedByList();
      return;
    }
    const oldName = assignedByOptions[index];
    if (newName === oldName) return;
    assignedByOptions[index] = newName;
    todos.forEach(t => {
      if (t.assignedBy === oldName) t.assignedBy = newName;
    });
    sortAlpha(assignedByOptions);
    saveAssignedByOptions();
    save();
    populateAssignedBySelect();
    renderAssignedByList();
    render();
  }

  function removeAssignedBy(index) {
    const oldName = assignedByOptions[index];
    assignedByOptions.splice(index, 1);
    todos.forEach(t => {
      if (t.assignedBy === oldName) t.assignedBy = '';
    });
    saveAssignedByOptions();
    save();
    populateAssignedBySelect();
    renderAssignedByList();
    render();
  }

  function addAssignedBy() {
    const name = newAssignedByInput.value.trim();
    if (!name) return;
    if (assignedByOptions.some(p => p.toLowerCase() === name.toLowerCase())) {
      newAssignedByInput.value = '';
      return;
    }
    assignedByOptions.push(name);
    sortAlpha(assignedByOptions);
    newAssignedByInput.value = '';
    saveAssignedByOptions();
    populateAssignedBySelect();
    renderAssignedByList();
  }

  function openSettings() {
    renderCategoryList();
    renderAssigneeList();
    renderAssignedByList();
    updateEncryptionUI();
    settingsOverlay.classList.add('open');
  }

  function closeSettings() {
    settingsOverlay.classList.remove('open');
  }

  settingsBtn.addEventListener('click', openSettings);

  document.querySelectorAll('.accordion-header').forEach(header => {
    header.addEventListener('click', () => {
      const section = header.closest('.accordion-section');
      section.classList.toggle('open');
    });
  });
  // Settings -> Storage: each person's list (plus their archive), messages, the total, and the saved history
  function formatBytes(n) {
    if (n < 1024) return n + ' bytes';
    if (n < 1024 * 1024) return Math.round(n / 1024) + ' KB';
    if (n < 1024 * 1024 * 1024) return (n / 1024 / 1024).toFixed(1) + ' MB';
    return (n / 1024 / 1024 / 1024).toFixed(2) + ' GB';
  }
  async function loadStorage() {
    const box = document.getElementById('storageTable');
    const gh = window.TodoGH;
    if (!gh || !gh.storageInfo || !gh.cfg().repo) {
      box.innerHTML = '<p class="settings-hint">This list isn\'t connected to the online store, so it is only kept on this device.</p>';
      return;
    }
    box.innerHTML = '<p class="settings-hint">Checking&hellip;</p>';
    let info;
    try { info = await gh.storageInfo(); }
    catch (err) {
      box.innerHTML = '<p class="settings-hint">Couldn\'t reach the online store just now (' + escapeHtml(err.message) + '). Try again in a moment.</p>';
      return;
    }
    const users = (window.TODO_CONFIG && TODO_CONFIG.users) || [];
    const rows = users.map(u => ({ name: u.name || u.id, list: 0, archive: 0, id: u.id }));
    const rowFor = id => {
      let r = rows.find(x => x.id === id);
      if (!r) { r = { name: id.charAt(0).toUpperCase() + id.slice(1), list: 0, archive: 0, id }; rows.push(r); }
      return r;
    };
    let messages = 0, other = 0;
    info.files.forEach(f => {
      let m;
      if (f.name === 'messages.json') messages += f.size;
      else if ((m = f.name.match(/^(.+)-archive\.json$/))) rowFor(m[1]).archive += f.size;
      else if (f.name === 'users.json' || !(m = f.name.match(/^(.+)\.json$/))) other += f.size;
      else rowFor(m[1]).list += f.size;
    });
    const total = info.files.reduce((s, f) => s + f.size, 0);
    const line = (label, size, note, cls) => '<div class="storage-row' + (cls ? ' ' + cls : '') + '"><span>' + escapeHtml(label) +
      (note ? ' <small>' + escapeHtml(note) + '</small>' : '') + '</span><span>' + formatBytes(size) + '</span></div>';
    let html = '';
    rows.sort((a, b) => (b.list + b.archive) - (a.list + a.archive)).forEach(r => {
      html += line(r.name, r.list + r.archive, r.archive ? 'includes ' + formatBytes(r.archive) + ' archived' : '');
    });
    html += line('Messages', messages);
    if (other) html += line('Other settings', other);
    html += line('Total in use now', total, '', 'storage-total');
    if (info.history != null) {
      html += line('Including saved history', Math.max(info.history, total), 'every earlier version is kept', 'storage-history');
    }
    box.innerHTML = html;
  }
  document.getElementById('storageHeader').addEventListener('click', () => {
    if (document.getElementById('storageHeader').closest('.accordion-section').classList.contains('open')) loadStorage();
  });
  document.getElementById('storageRefreshBtn').addEventListener('click', loadStorage);

  closeSettingsBtn.addEventListener('click', closeSettings);
  document.getElementById('closeSettingsBottomBtn').addEventListener('click', closeSettings);
  settingsOverlay.addEventListener('click', e => {
    if (e.target === settingsOverlay) closeSettings();
  });
  addCategoryBtn.addEventListener('click', addCategory);
  newCategoryInput.addEventListener('keydown', e => {
    if (e.key === 'Enter') addCategory();
  });
  addAssigneeBtn.addEventListener('click', addAssignee);
  newAssigneeInput.addEventListener('keydown', e => {
    if (e.key === 'Enter') addAssignee();
  });
  addAssignedByBtn.addEventListener('click', addAssignedBy);
  newAssignedByInput.addEventListener('keydown', e => {
    if (e.key === 'Enter') addAssignedBy();
  });

  async function sha256(text) {
    const data = new TextEncoder().encode(text);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, '0')).join('');
  }

  function updateSecurityUI() {
    if (passwordHash) {
      passwordStatus.textContent = 'Password protection is ON';
      passwordStatus.className = 'password-status enabled';
      newPasswordInput.placeholder = 'New password (replaces current)';
      setPasswordBtn.textContent = 'Update Password';
      removePasswordBtn.style.display = 'block';
      lockBtn.style.display = 'flex';
    } else {
      passwordStatus.textContent = 'No password set';
      passwordStatus.className = 'password-status';
      newPasswordInput.placeholder = 'New password';
      setPasswordBtn.textContent = 'Set Password';
      removePasswordBtn.style.display = 'none';
      lockBtn.style.display = 'none';
    }
  }

  async function setPassword() {
    const value = newPasswordInput.value;
    if (!value) return;
    passwordHash = await sha256(value);
    newPasswordInput.value = '';
    await queuedStorageSet(PASSWORD_HASH_KEY, passwordHash);
    updateSecurityUI();
  }

  async function removePassword() {
    passwordHash = '';
    await queuedStorageSet(PASSWORD_HASH_KEY, '');
    updateSecurityUI();
  }

  function showLock() {
    setLockMode(false);
    unlockInput.value = '';
    unlockError.textContent = '';
    lockOverlay.classList.add('open');
    closeSettings();
  }

  function hideLock() {
    lockOverlay.classList.remove('open');
  }

  // ---------- data encryption (the work is done in gh-storage.js; this is the UI) ----------
  const ENC = window.TodoGH && window.TodoGH.encryption;
  const lockTitleEl = document.getElementById('lockTitle');
  const lockHintEl = document.getElementById('lockHint');
  let encUnlocking = false;   // the lock screen is asking for the passphrase, not the password

  function encryptionOn() {
    return !!ENC && ENC.state() === 'on';
  }

  function setLockMode(isEncryption, reason) {
    lockTitleEl.textContent = isEncryption ? 'Encrypted' : 'Locked';
    lockHintEl.textContent = !isEncryption
      ? 'Enter your password to view your to-do list.'
      : reason === 'changed'
        ? 'The passphrase for this list was changed on another device. Enter the new passphrase to keep syncing.'
        : 'Enter your passphrase to decrypt and open your to-do list.';
    unlockInput.placeholder = isEncryption ? 'Passphrase' : 'Password';
  }

  function promptForPassphrase() {
    if (encUnlocking) return;
    encUnlocking = true;
    setLockMode(true, ENC.lockReason());
    unlockInput.value = '';
    unlockError.textContent = ENC.available ? '' : 'Encryption is not available in this browser, so this list cannot be opened here.';
    lockOverlay.classList.add('open');
    closeSettings();
    setTimeout(() => unlockInput.focus(), 50);
  }

  async function attemptEncUnlock() {
    const pass = unlockInput.value;
    if (!pass || !ENC.available) return;
    unlockBtn.disabled = true;
    unlockError.textContent = 'Unlocking…';
    try {
      if (await ENC.unlock(pass)) {
        encUnlocking = false;
        unlockInput.value = '';
        unlockError.textContent = '';
        hideLock();
        setLockMode(false);
        updateEncryptionUI();
      } else {
        unlockError.textContent = 'Incorrect passphrase. Try again.';
        unlockInput.value = '';
        unlockInput.focus();
      }
    } finally {
      unlockBtn.disabled = false;
    }
  }

  if (ENC) {
    window.addEventListener('todo-enc-locked', promptForPassphrase);
    if (ENC.state() === 'locked') promptForPassphrase();
  }

  const encStatus = document.getElementById('encStatus');
  const encPassInput = document.getElementById('encPassInput');
  const encPassConfirm = document.getElementById('encPassConfirm');
  const encSetBtn = document.getElementById('encSetBtn');
  const encOffBtn = document.getElementById('encOffBtn');
  const encMsg = document.getElementById('encMsg');

  function showEncMsg(text, type) {
    encMsg.textContent = text;
    encMsg.className = 'import-status' + (type ? ' ' + type : '');
  }

  function updateEncryptionUI() {
    if (!ENC || !ENC.available) {
      encStatus.textContent = 'Encryption is not available in this browser';
      encStatus.className = 'password-status';
      encSetBtn.disabled = true;
      encPassInput.disabled = true;
      encPassConfirm.disabled = true;
      return;
    }
    if (encryptionOn()) {
      encStatus.textContent = 'Data encryption is ON';
      encStatus.className = 'password-status enabled';
      encPassInput.placeholder = 'New passphrase (replaces current)';
      encSetBtn.textContent = 'Change Passphrase';
      encOffBtn.style.display = 'block';
    } else {
      encStatus.textContent = 'Data encryption is OFF';
      encStatus.className = 'password-status';
      encPassInput.placeholder = 'New passphrase (at least 8 characters)';
      encSetBtn.textContent = 'Turn On Encryption';
      encOffBtn.style.display = 'none';
    }
  }

  async function turnOnOrChangeEncryption() {
    if (!ENC || !ENC.available) return;
    const pass = encPassInput.value;
    if (pass.length < 8) {
      showEncMsg('The passphrase must be at least 8 characters. A few random words works well.', 'error');
      return;
    }
    if (pass !== encPassConfirm.value) {
      showEncMsg('The two passphrases do not match.', 'error');
      return;
    }
    if (ENC.state() === 'locked') {
      showEncMsg('Unlock the list with its current passphrase first.', 'error');
      return;
    }
    const changing = encryptionOn();
    const ok = await askConfirm(
      (changing ? 'Your list will be re-encrypted with the new passphrase.' : 'Your list will be encrypted with this passphrase, on this device and on GitHub.') +
      ' Every device will need it to open the list. If you forget it, your list CANNOT be recovered, not by you and not by anyone else. Make sure you have a CSV export saved as a backup.',
      changing ? 'Change passphrase' : 'Encrypt'
    );
    if (!ok) return;
    encSetBtn.disabled = true;
    showEncMsg('Encrypting… this takes a second or two.', '');
    try {
      await ENC.enable(pass);
      encPassInput.value = '';
      encPassConfirm.value = '';
      updateEncryptionUI();
      const onGitHub = !!TodoGH.cfg().token;
      showEncMsg((changing ? 'Passphrase changed.' : 'Encryption is on.') + ' Your list is stored encrypted on this device' +
        (onGitHub ? ' and is saved encrypted to GitHub. Other devices will ask for the passphrase when they next sync.' : '.'), 'success');
    } catch (e) {
      console.error('Turning on encryption failed', e);
      showEncMsg('Something went wrong turning on encryption. Please reload and try again.', 'error');
    } finally {
      encSetBtn.disabled = false;
    }
  }

  async function turnOffEncryption() {
    const ok = await askConfirm('Turn off encryption? Your list will be stored as readable (unencrypted) text again, on this device and on GitHub.', 'Turn off');
    if (!ok) return;
    encOffBtn.disabled = true;
    try {
      await ENC.disable();
      updateEncryptionUI();
      showEncMsg('Encryption is off. Your list is stored unencrypted again.', 'success');
    } catch (e) {
      console.error('Turning off encryption failed', e);
      showEncMsg('Something went wrong turning off encryption. Please reload and check your list.', 'error');
    } finally {
      encOffBtn.disabled = false;
    }
  }

  encSetBtn.addEventListener('click', turnOnOrChangeEncryption);
  encOffBtn.addEventListener('click', turnOffEncryption);

  async function attemptUnlock() {
    if (encUnlocking) {
      await attemptEncUnlock();
      return;
    }
    const attempt = await sha256(unlockInput.value);
    if (attempt === passwordHash) {
      hideLock();
      maybeShowDueSummary();
    } else {
      unlockError.textContent = 'Incorrect password. Try again.';
      unlockInput.value = '';
      unlockInput.focus();
    }
  }

  setPasswordBtn.addEventListener('click', setPassword);
  removePasswordBtn.addEventListener('click', removePassword);

  document.getElementById('clearAllTasksBtn').addEventListener('click', async () => {
    const count = todos.length;
    if (count === 0) {
      showToast('There are no tasks to clear.');
      return;
    }
    const confirmed = await askConfirm(
      'Delete all ' + count + ' task' + (count === 1 ? '' : 's') +
      ' (active and completed) in this list? Categories and settings are kept. You can undo this straight afterwards.',
      'Delete all'
    );
    if (!confirmed) return;
    snapshotUndo('Deleted ' + count + ' task' + (count === 1 ? '' : 's') + '.');
    todos = [];
    expandedIds.clear();
    confirmingTaskDelete.clear();
    confirmingSubtaskDelete.clear();
    filterMode = null;
    save();
    render();
  });
  // the password boxes sit in their own small forms (see app.html); pressing Enter in one must
  // never submit it, which would reload the page
  document.querySelectorAll('form.pw-form').forEach(f => f.addEventListener('submit', e => e.preventDefault()));
  lockBtn.addEventListener('click', showLock);
  unlockBtn.addEventListener('click', attemptUnlock);
  unlockInput.addEventListener('keydown', e => {
    if (e.key === 'Enter') attemptUnlock();
  });

  function closeDueSummary() {
    document.getElementById('dueSummaryOverlay').classList.remove('open');
  }

  document.getElementById('closeDueSummaryBtn').addEventListener('click', closeDueSummary);
  document.getElementById('dueSummaryOkBtn').addEventListener('click', closeDueSummary);
  document.getElementById('dueSummaryOverlay').addEventListener('click', e => {
    if (e.target === document.getElementById('dueSummaryOverlay')) closeDueSummary();
  });

  setInterval(() => {
    if (checkPendingDueDates()) {
      save();
      render();
    }
  }, 60000);

  load();
