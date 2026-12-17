/* ============================
   CALENDAR.JS — Study Calendar + Future Planner + Day Notes
   ============================ */

let currentYear, currentMonth;
let activeModalDate = null;
let currentCalTaskType = 'study';

// ---------- INIT ----------
document.addEventListener('DOMContentLoaded', () => {
  if (!document.getElementById('calendarGrid')) return;

  const today = new Date();
  currentYear = today.getFullYear();
  currentMonth = today.getMonth();

  renderCalendar();
  renderStats();
  attachEvents();
});

// ---------- EVENTS ----------
function attachEvents() {
  document.getElementById('prevBtn')?.addEventListener('click', () => {
    currentMonth--;
    if (currentMonth < 0) { currentMonth = 11; currentYear--; }
    renderCalendar();
    renderStats();
  });

  document.getElementById('nextBtn')?.addEventListener('click', () => {
    currentMonth++;
    if (currentMonth > 11) { currentMonth = 0; currentYear++; }
    renderCalendar();
    renderStats();
  });

  document.getElementById('todayBtn')?.addEventListener('click', () => {
    const today = new Date();
    currentYear = today.getFullYear();
    currentMonth = today.getMonth();
    renderCalendar();
    renderStats();
  });

  // Day click
  document.getElementById('calendarGrid')?.addEventListener('click', (e) => {
    const dayEl = e.target.closest('.calendar-day[data-date]');
    if (!dayEl) return;
    showDayDetail(dayEl.dataset.date);
  });

  // Close modal
  document.getElementById('closeDayModal')?.addEventListener('click', () => {
    document.getElementById('dayModal').classList.remove('show');
  });
  document.getElementById('dayModal')?.addEventListener('click', (e) => {
    if (e.target.id === 'dayModal') e.target.classList.remove('show');
  });

  // Modal Tabs
  document.getElementById('calModalTabs')?.addEventListener('click', (e) => {
    const tab = e.target.closest('.cal-modal-tab');
    if (!tab) return;
    switchModalTab(tab.dataset.tab);
  });

  // Add Task toggle
  document.getElementById('calAddTaskBtn')?.addEventListener('click', () => {
    document.getElementById('calTaskForm').classList.toggle('hidden');
  });
  document.getElementById('calCancelTaskBtn')?.addEventListener('click', () => {
    document.getElementById('calTaskForm').classList.add('hidden');
  });

  // Task Type chips
  document.getElementById('calTypeChips')?.addEventListener('click', (e) => {
    const chip = e.target.closest('.cal-type-chip');
    if (!chip) return;
    document.querySelectorAll('#calTypeChips .cal-type-chip').forEach(c => c.classList.remove('active'));
    chip.classList.add('active');
    currentCalTaskType = chip.dataset.type;
  });

  // Save Task
  document.getElementById('calSaveTaskBtn')?.addEventListener('click', saveCalTask);

  // Task list actions (delegation)
  document.getElementById('modalTaskList')?.addEventListener('click', async (e) => {
    if (!activeModalDate) return;
    const taskEl = e.target.closest('[data-cal-task-id]');
    if (!taskEl) return;
    const taskId = taskEl.dataset.calTaskId;

    // Toggle done
    if (e.target.closest('[data-cal-toggle]')) {
      const plan = getPlanForDate(activeModalDate);
      const task = plan.tasks.find(t => t.id === taskId);
      if (!task) return;
      updatePlanTaskForDate(activeModalDate, taskId, { done: !task.done });
      renderCalTasks();
      renderCalendar(); // update indicator
      return;
    }

    // Delete
    if (e.target.closest('[data-cal-delete]')) {
      const ok = await confirmAction('Task delete karna hai?');
      if (ok) {
        deletePlanTaskForDate(activeModalDate, taskId);
        renderCalTasks();
        renderCalendar();
        showToast('Task deleted', 'info');
      }
    }
  });

  // Save Day Note
  document.getElementById('calSaveNoteBtn')?.addEventListener('click', () => {
    if (!activeModalDate) return;
    const text = document.getElementById('calDayNoteInput').value;
    saveDayNote(activeModalDate, text);
    renderCalendar();
    showToast('Note saved 📝', 'success');
  });

  // Clear Day Note
  document.getElementById('calClearNoteBtn')?.addEventListener('click', () => {
    if (!activeModalDate) return;
    document.getElementById('calDayNoteInput').value = '';
    saveDayNote(activeModalDate, '');
    renderCalendar();
    showToast('Note cleared', 'info');
  });
}

// ---------- RENDER CALENDAR ----------
function renderCalendar() {
  const grid = document.getElementById('calendarGrid');
  if (!grid) return;

  const monthNames = ['January','February','March','April','May','June',
                     'July','August','September','October','November','December'];
  setText('monthLabel', `${monthNames[currentMonth]} ${currentYear}`);

  const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const firstDay = new Date(currentYear, currentMonth, 1);
  const lastDay = new Date(currentYear, currentMonth + 1, 0);

  let startWeekday = firstDay.getDay();
  startWeekday = startWeekday === 0 ? 6 : startWeekday - 1;

  const daysInMonth = lastDay.getDate();
  const today = new Date();
  const todayDateStr = formatDateStr(today);

  let html = '';
  weekdays.forEach(w => { html += `<div class="calendar-weekday">${w}</div>`; });
  for (let i = 0; i < startWeekday; i++) html += `<div class="calendar-day empty"></div>`;

  for (let day = 1; day <= daysInMonth; day++) {
    const dateStr = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const isToday = dateStr === todayDateStr;

    // Study hours
    const sessions = getSessionsByDate(dateStr);
    const totalMin = getTotalStudyMinutes(sessions);
    const hours = totalMin / 60;
    let colorClass = '';
    if (hours >= 4) colorClass = 'study-high';
    else if (hours >= 1) colorClass = 'study-mid';
    else if (hours > 0) colorClass = 'study-low';

    // Planned tasks count
    const plan = getPlanForDate(dateStr);
    const taskCount = (plan.tasks || []).length;

    // Day note indicator
    const hasNote = hasDayNote(dateStr);

    const hoursLabel = hours > 0 ? `${hours.toFixed(1)}h` : '';

    html += `
      <div class="calendar-day ${isToday ? 'today' : ''} ${colorClass}" data-date="${dateStr}">
        <div class="calendar-day-num">${day}</div>
        ${hoursLabel ? `<div class="calendar-day-hours">${hoursLabel}</div>` : ''}
        <div class="calendar-day-indicators">
          ${taskCount > 0 ? `<span class="cal-dot planned" title="${taskCount} tasks planned"></span>` : ''}
          ${sessions.length > 0 ? `<span class="cal-dot sessions" title="${sessions.length} sessions"></span>` : ''}
          ${hasNote ? `<span class="cal-note-icon" title="Day note">📝</span>` : ''}
        </div>
      </div>
    `;
  }

  grid.innerHTML = html;
}

// ---------- STATS ----------
function renderStats() {
  const firstDay = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-01`;
  const lastDayDate = new Date(currentYear, currentMonth + 1, 0);
  const lastDay = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(lastDayDate.getDate()).padStart(2, '0')}`;

  const allSessions = getSessions();
  const monthSessions = allSessions.filter(s => {
    const d = s.startTime?.split('T')[0];
    return d && d >= firstDay && d <= lastDay;
  });

  const byDate = {};
  monthSessions.forEach(s => {
    const d = s.startTime?.split('T')[0];
    if (!d) return;
    if (!byDate[d]) byDate[d] = 0;
    byDate[d] += s.totalStudy || 0;
  });

  const studyDays = Object.keys(byDate).filter(d => byDate[d] > 0).length;
  const totalMin = Object.values(byDate).reduce((a, b) => a + b, 0);
  const totalHours = (totalMin / 60).toFixed(1);

  const today = new Date();
  let daysForAvg = lastDayDate.getDate();
  if (currentYear === today.getFullYear() && currentMonth === today.getMonth()) {
    daysForAvg = today.getDate();
  }
  const avg = daysForAvg > 0 ? (totalMin / 60 / daysForAvg).toFixed(1) : 0;

  let bestDate = '—';
  let bestMin = 0;
  Object.keys(byDate).forEach(d => {
    if (byDate[d] > bestMin) { bestMin = byDate[d]; bestDate = formatDate(d); }
  });
  if (bestMin === 0) bestDate = '—';

  setText('statStudyDays', studyDays);
  setText('statMonthHours', totalHours + 'h');
  setText('statAvg', avg + 'h');
  setText('statBest', bestDate);
}

// ---------- DAY DETAIL MODAL ----------
function showDayDetail(dateStr) {
  activeModalDate = dateStr;

  // Header
  setText('modalDate', formatDate(dateStr));
  const plan = getPlanForDate(dateStr);
  const taskCount = (plan.tasks || []).length;
  const sessions = getSessionsByDate(dateStr);
  const subtext = `${sessions.length} session${sessions.length > 1 ? 's' : ''} • ${taskCount} planned`;
  setText('modalSubtext', subtext);

  // Tab 1: Sessions
  const totalStudy = getTotalStudyMinutes(sessions);
  const totalBreak = getTotalBreakMinutes(sessions);
  setText('modalStudy', formatTime(totalStudy));
  setText('modalBreak', formatTime(totalBreak));
  setText('modalSessions', sessions.length);

  const listEl = document.getElementById('modalSessionsList');
  if (listEl) {
    if (sessions.length === 0) {
      listEl.innerHTML = `
        <div class="empty-state" style="padding: 20px;">
          <div class="empty-state-icon">😴</div>
          <p>Is din koi session nahi hua</p>
        </div>`;
    } else {
      listEl.innerHTML = sessions.map(s => {
        const startTime = s.startTime ? new Date(s.startTime).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '—';
        return `
          <div class="calendar-session-item">
            <div>
              <div class="calendar-session-name">${s.topic || s.subject || 'Study'}</div>
              <div class="calendar-session-time">${s.subject} • ${startTime}</div>
            </div>
            <div class="font-bold">${formatTime(s.totalStudy || 0)}</div>
          </div>`;
      }).join('');
    }
  }

  // Tab 2: Planned Tasks
  document.getElementById('calTaskForm').classList.add('hidden');
  populateCalTopicDropdown();
  renderCalTasks();

  // Tab 3: Day Note
  document.getElementById('calDayNoteInput').value = getDayNote(dateStr) || '';

  // Default active tab: if future date → tasks, else sessions
  const todayDateStr = todayStr();
  if (dateStr > todayDateStr) {
    switchModalTab('tasks');
  } else {
    switchModalTab('sessions');
  }

  document.getElementById('dayModal').classList.add('show');
}

// ---------- MODAL TABS ----------
function switchModalTab(tabName) {
  document.querySelectorAll('.cal-modal-tab').forEach(t => {
    t.classList.toggle('active', t.dataset.tab === tabName);
  });
  document.querySelectorAll('.cal-tab-content').forEach(c => c.classList.add('hidden'));
  if (tabName === 'sessions') document.getElementById('tabSessions').classList.remove('hidden');
  else if (tabName === 'tasks') document.getElementById('tabTasks').classList.remove('hidden');
  else if (tabName === 'note') document.getElementById('tabNote').classList.remove('hidden');
}

// ---------- POPULATE TOPIC DROPDOWN ----------
function populateCalTopicDropdown() {
  const select = document.getElementById('calTaskTopicSelect');
  if (!select) return;
  select.innerHTML = '<option value="">🔗 None</option>';
  const topics = getTopics();
  const grouped = {};
  topics.forEach(t => {
    if (!grouped[t.subject]) grouped[t.subject] = [];
    grouped[t.subject].push(t);
  });
  Object.keys(grouped).forEach(subject => {
    const group = document.createElement('optgroup');
    group.label = subject;
    grouped[subject].forEach(t => {
      const opt = document.createElement('option');
      opt.value = t.id;
      opt.textContent = t.name;
      group.appendChild(opt);
    });
    select.appendChild(group);
  });
}

// ---------- SAVE CAL TASK ----------
function saveCalTask() {
  if (!activeModalDate) return;
  const name = document.getElementById('calTaskName').value.trim();
  const duration = parseInt(document.getElementById('calTaskDuration').value) || 0;
  const timeBlock = document.getElementById('calTaskTimeBlock').value || 'anytime';
  const topicId = document.getElementById('calTaskTopicSelect').value || '';

  if (!name) {
    showToast('Task name required ❌', 'danger');
    return;
  }

  addPlanTaskForDate(activeModalDate, {
    name,
    type: currentCalTaskType,
    duration,
    timeBlock,
    topicId: topicId || undefined
  });

  // Reset
  document.getElementById('calTaskName').value = '';
  document.getElementById('calTaskDuration').value = '';
  document.getElementById('calTaskTimeBlock').value = 'anytime';
  document.getElementById('calTaskTopicSelect').value = '';
  document.getElementById('calTaskForm').classList.add('hidden');
  currentCalTaskType = 'study';
  document.querySelectorAll('#calTypeChips .cal-type-chip').forEach(c => {
    c.classList.toggle('active', c.dataset.type === 'study');
  });

  renderCalTasks();
  renderCalendar();
  showToast('Task added 📅', 'success');
}

// ---------- RENDER CAL TASKS ----------
function renderCalTasks() {
  const listEl = document.getElementById('modalTaskList');
  const statsEl = document.getElementById('calTaskStats');
  if (!listEl || !activeModalDate) return;

  const plan = getPlanForDate(activeModalDate);
  const tasks = plan.tasks || [];
  const total = tasks.length;
  const done = tasks.filter(t => t.done).length;
  const totalMin = tasks.reduce((a, t) => a + (t.duration || 0), 0);

  if (statsEl) {
    statsEl.textContent = total === 0 ? 'No tasks planned' : `${done}/${total} done • ${formatTime(totalMin)} target`;
  }

  if (tasks.length === 0) {
    listEl.innerHTML = `
      <div class="empty-state" style="padding: 20px;">
        <div class="empty-state-icon">📝</div>
        <p>Is din koi task planned nahi</p>
        <p class="text-xs mt-2">"+ Add Task" click karke plan karo</p>
      </div>`;
    return;
  }

  listEl.innerHTML = tasks.map(t => {
    const typeIcon = { study: '📖', revision: '🔁', practice: '📝', custom: '🎯' }[t.type || 'custom'];
    const durationText = t.duration ? `⏱ ${t.duration}m` : '';
    return `
      <div class="cal-task-item ${t.done ? 'done' : ''}" data-cal-task-id="${t.id}">
        <div class="cal-task-check" data-cal-toggle>${t.done ? '✓' : ''}</div>
        <div class="cal-task-content">
          <div class="cal-task-name">${typeIcon} ${escapeHtmlCal(t.name)}</div>
          <div class="cal-task-meta">
            <span class="plan-task-type ${t.type || 'custom'}">${t.type || 'custom'}</span>
            ${durationText ? `<span>${durationText}</span>` : ''}
            ${t.timeBlock && t.timeBlock !== 'anytime' ? `<span>🕐 ${t.timeBlock}</span>` : ''}
          </div>
        </div>
        <button type="button" class="plan-task-btn danger" data-cal-delete title="Delete">🗑️</button>
      </div>`;
  }).join('');
}

// ---------- HELPERS ----------
function formatDateStr(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function setText(id, text) {
  const el = document.getElementById(id);
  if (el) el.textContent = text;
}

function escapeHtmlCal(str) {
  if (!str) return '';
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}