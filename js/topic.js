/* ============================
   TOPIC.JS — Topic Detail Page
   ============================ */

let currentTopicId = null;

// ---------- INIT ----------
document.addEventListener('DOMContentLoaded', () => {
  if (!document.getElementById('topicContent')) return;

  const params = new URLSearchParams(window.location.search);
  currentTopicId = params.get('id');

  if (!currentTopicId) {
    showNotFound();
    return;
  }

  const topic = getTopic(currentTopicId);
  if (!topic) {
    showNotFound();
    return;
  }

  document.getElementById('notFound').classList.add('hidden');
  document.getElementById('topicContent').classList.remove('hidden');

  renderTopic(topic);
  attachEvents();
});

// ---------- NOT FOUND ----------
function showNotFound() {
  document.getElementById('notFound').classList.remove('hidden');
  document.getElementById('topicContent').classList.add('hidden');
}

// ---------- RENDER TOPIC ----------
function renderTopic(topic) {
  // Header
  setText('topicName', topic.name);
  setText('topicSubject', topic.subject);

  // Start Study button
  const startBtn = document.getElementById('startStudyBtn');
  if (startBtn) startBtn.href = `timer.html?id=${topic.id}`;

  renderStats(topic);
  renderStatus(topic);
  renderConfidence(topic);
  renderRevisions(topic);
  renderQuestions(topic);
  renderNotes(topic);
  renderMistakes(topic);
  renderSubtopics(topic);
}

// ---------- STATS ----------
function renderStats(topic) {
  const statusLabels = {
    'not_started': '⏳ Not Started',
    'in_progress': '🟡 In Progress',
    'completed': '✅ Completed'
  };

  setText('statStatus', statusLabels[topic.status] || '⏳ Not Started');

  // Confidence
  setText('statConfidence', topic.confidence > 0 ? '⭐'.repeat(topic.confidence) : '—');

  // Study Time
  setText('statTime', formatTime(topic.studyTime || 0));

  // Accuracy
  const q = topic.questions || { attempted: 0, correct: 0 };
  if (q.attempted > 0) {
    const acc = percent(q.correct, q.attempted);
    setText('statAccuracy', acc + '%');
  } else {
    setText('statAccuracy', '—');
  }
}

// ---------- STATUS ----------
function renderStatus(topic) {
  const selector = document.getElementById('statusSelector');
  if (!selector) return;

  selector.querySelectorAll('.status-chip').forEach(chip => {
    chip.classList.toggle('active', chip.dataset.status === topic.status);
  });
}

// ---------- CONFIDENCE ----------
function renderConfidence(topic) {
  const container = document.getElementById('confidenceStars');
  if (!container) return;

  const conf = topic.confidence || 0;
  container.querySelectorAll('.confidence-star').forEach(star => {
    const val = parseInt(star.dataset.value);
    star.classList.toggle('active', val <= conf);
  });

  const textEl = document.getElementById('confidenceText');
  if (textEl) {
    const labels = {
      0: 'Not set',
      1: 'Very Weak',
      2: 'Weak',
      3: 'Average',
      4: 'Good',
      5: 'Strong'
    };
    textEl.textContent = labels[conf] || 'Not set';
  }
}

// ---------- REVISIONS ----------
function renderRevisions(topic) {
  const container = document.getElementById('revisionContainer');
  if (!container) return;

  const revisions = topic.revisions || [];

  if (revisions.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">🔁</div>
        <p class="mb-3">Abhi koi revision schedule nahi hai</p>
        <p class="text-xs text-muted">"Generate Schedule" button dabao</p>
      </div>
    `;
    return;
  }

  const today = todayStr();

  const steps = revisions.map(rev => {
    let state = 'upcoming';
    let statusText = formatDate(rev.dueDate);

    if (rev.done) {
      state = 'done';
      statusText = '✅ Done';
    } else if (rev.dueDate < today) {
      state = 'due';
      const days = daysBetween(rev.dueDate, today);
      statusText = `⚠️ ${days}d overdue`;
    } else if (rev.dueDate === today) {
      state = 'due';
      statusText = '🔴 Due today';
    } else {
      const days = daysBetween(today, rev.dueDate);
      statusText = `In ${days}d`;
    }

    return `
      <div class="revision-step ${state}">
        <div class="revision-step-label">R${rev.num}</div>
        <div class="revision-step-date">${formatDate(rev.dueDate)}</div>
        <div class="revision-step-status">${statusText}</div>
        ${!rev.done ? `<button class="btn btn-ghost btn-sm mt-2" data-rev="${rev.num}" data-markdone>Mark Done</button>` : ''}
      </div>
    `;
  }).join('');

  container.innerHTML = `
    <div class="revision-timeline">${steps}</div>
  `;
}

// ---------- QUESTIONS ----------
function renderQuestions(topic) {
  const q = topic.questions || { total: 0, attempted: 0, correct: 0 };
  setText('qAttempted', q.attempted);
  setText('qCorrect', q.correct);
  if (q.attempted > 0) {
    const acc = percent(q.correct, q.attempted);
    setText('qAccuracy', acc + '%');
  } else {
    setText('qAccuracy', '—');
  }
  const inputA = document.getElementById('inputAttempted');
  const inputC = document.getElementById('inputCorrect');
  if (inputA) inputA.value = q.attempted || '';
  if (inputC) inputC.value = q.correct || '';
}

// ---------- NOTES ----------
function renderNotes(topic) {
  const container = document.getElementById('notesList');
  if (!container) return;

  const notes = topic.notes || [];

  if (notes.length === 0) {
    container.innerHTML = `
      <p class="text-sm text-muted" style="padding: 8px 0;">Abhi koi note nahi hai</p>
    `;
    return;
  }

  container.innerHTML = notes.map((note, idx) => `
    <div class="note-item">
      <div class="note-item-text">${escapeHtml(note)}</div>
      <button class="note-item-delete" data-note-idx="${idx}" title="Delete">✕</button>
    </div>
  `).join('');
}

// ---------- MISTAKES ----------
function renderMistakes(topic) {
  const container = document.getElementById('mistakesContainer');
  if (!container) return;

  const allMistakes = getMistakes();
  const topicMistakes = allMistakes
    .filter(m => m.topicId === topic.id || m.topic === topic.name)
    .slice(-3)
    .reverse();

  if (topicMistakes.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">🎉</div>
        <p>Is topic mein koi mistake nahi. Shabaash!</p>
      </div>
    `;
    return;
  }

  container.innerHTML = topicMistakes.map(m => `
    <div class="mistake-mini">
      <div class="mistake-mini-q">${escapeHtml(m.question || 'Question')}</div>
      <div class="mistake-mini-a">
        Your answer: <strong>${escapeHtml(m.wrongAnswer || '—')}</strong> • 
        Correct: <strong>${escapeHtml(m.correctAnswer || '—')}</strong>
      </div>
    </div>
  `).join('');
}

// ---------- EVENTS ----------
function attachEvents() {
  // Status chips
  const statusSelector = document.getElementById('statusSelector');
  if (statusSelector) {
    statusSelector.addEventListener('click', (e) => {
      const chip = e.target.closest('.status-chip');
      if (!chip) return;

      const topic = getTopic(currentTopicId);
      if (!topic) return;

      topic.status = chip.dataset.status;

      if (topic.status === 'completed' && !topic.confidence) {
        topic.confidence = 3;
      }

      saveTopic(topic);
      renderTopic(topic);
      showToast('Status updated ✅', 'success');
    });
  }

  // Confidence stars
  const confStars = document.getElementById('confidenceStars');
  if (confStars) {
    confStars.addEventListener('click', (e) => {
      const star = e.target.closest('.confidence-star');
      if (!star) return;

      const value = parseInt(star.dataset.value);
      const topic = getTopic(currentTopicId);
      if (!topic) return;

      topic.confidence = value;
      saveTopic(topic);
      renderTopic(topic);
      showToast(`Confidence: ${value}/5 ⭐`, 'success');
    });
  }

  // Generate revisions
  const genBtn = document.getElementById('generateRevisionsBtn');
  if (genBtn) {
    genBtn.addEventListener('click', async () => {
      const topic = getTopic(currentTopicId);
      if (!topic) return;
      if (topic.revisions && topic.revisions.length > 0) {
        const ok = await confirmAction('Purani revisions replace ho jayengi. Continue?', 'Regenerate');
        if (!ok) return;
      }
      const studyDate = topic.lastStudied || todayStr();
      topic.revisions = generateRevisionSchedule(studyDate);
      saveTopic(topic);
      renderTopic(topic);
      showToast('Revision schedule ban gaya! 🔁', 'success');
    });
  }

  // Mark revision done
  const revisionContainer = document.getElementById('revisionContainer');
  if (revisionContainer) {
    revisionContainer.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-markdone]');
      if (!btn) return;

      const revNum = parseInt(btn.dataset.rev);
      const topic = getTopic(currentTopicId);
      if (!topic) return;

      const rev = (topic.revisions || []).find(r => r.num === revNum);
      if (!rev) return;

      rev.done = true;
      rev.doneDate = todayStr();
      saveTopic(topic);
      renderTopic(topic);
      showToast(`Revision ${revNum} done! ✅`, 'success');
    });
  }

  // Save questions
  const saveQBtn = document.getElementById('saveQuestionsBtn');
  if (saveQBtn) {
    saveQBtn.addEventListener('click', () => {
      const attempted = parseInt(document.getElementById('inputAttempted').value) || 0;
      const correct = parseInt(document.getElementById('inputCorrect').value) || 0;

      if (correct > attempted) {
        showToast('Correct > Attempted nahi ho sakta ❌', 'danger');
        return;
      }

      const topic = getTopic(currentTopicId);
      if (!topic) return;

      topic.questions = { attempted, correct };
      saveTopic(topic);
      renderTopic(topic);
      showToast('Questions saved 📝', 'success');
    });
  }

  // Add note
  const addNoteBtn = document.getElementById('addNoteBtn');
  if (addNoteBtn) {
    addNoteBtn.addEventListener('click', () => {
      const input = document.getElementById('noteInput');
      const note = input.value.trim();
      if (!note) return;

      const topic = getTopic(currentTopicId);
      if (!topic) return;

      if (!topic.notes) topic.notes = [];
      topic.notes.push(note);
      saveTopic(topic);
      input.value = '';
      renderTopic(topic);
      showToast('Note added 📌', 'success');
    });
  }

  // Enter key for note input
  const noteInput = document.getElementById('noteInput');
  if (noteInput) {
    noteInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        document.getElementById('addNoteBtn').click();
      }
    });
  }

  // Delete note
  const notesList = document.getElementById('notesList');
  if (notesList) {
    notesList.addEventListener('click', (e) => {
      const delBtn = e.target.closest('[data-note-idx]');
      if (!delBtn) return;

      const idx = parseInt(delBtn.dataset.noteIdx);
      const topic = getTopic(currentTopicId);
      if (!topic || !topic.notes) return;

      topic.notes.splice(idx, 1);
      saveTopic(topic);
      renderTopic(topic);
      showToast('Note deleted', 'info');
    });
  }

  // Mark complete (top button)
  const markCompleteBtn = document.getElementById('markCompleteBtn');
  if (markCompleteBtn) {
    markCompleteBtn.addEventListener('click', () => {
      const topic = getTopic(currentTopicId);
      if (!topic) return;

      if (topic.status === 'completed') {
        showToast('Already completed ✅', 'info');
        return;
      }

      topic.status = 'completed';
      topic.lastStudied = todayStr();
      if (!topic.confidence) topic.confidence = 3;

      if (!topic.revisions || topic.revisions.length === 0) {
        topic.revisions = generateRevisionSchedule(topic.lastStudied);
      }

      saveTopic(topic);
      updateStreak();
      renderTopic(topic);
      showToast('Topic completed! 🎉 Revision schedule ban gaya', 'success');
    });
  }

  // ---------- Subtopics Section Events ----------
  document.getElementById('addSubtopicBtn')?.addEventListener('click', () => {
    document.getElementById('addSubtopicForm').classList.remove('hidden');
    document.getElementById('subtopicNameInput').focus();
  });

  document.getElementById('cancelSubtopicBtn')?.addEventListener('click', () => {
    document.getElementById('addSubtopicForm').classList.add('hidden');
    document.getElementById('subtopicNameInput').value = '';
  });

  document.getElementById('saveSubtopicBtn')?.addEventListener('click', () => {
    const input = document.getElementById('subtopicNameInput');
    const name = input.value.trim();

    if (!name) {
      showToast('Subtopic name daalo ❌', 'danger');
      input.focus();
      return;
    }

    const existing = getSubtopics(currentTopicId);
    if (existing.some(s => s.name.toLowerCase() === name.toLowerCase())) {
      showToast('Ye subtopic pehle se hai ❌', 'warning');
      return;
    }

    addSubtopic(currentTopicId, name);
    input.value = '';
    document.getElementById('addSubtopicForm').classList.add('hidden');

    const topic = getTopic(currentTopicId);
    renderSubtopics(topic);
    showToast('Subtopic added ✅', 'success');
  });

  document.getElementById('subtopicNameInput')?.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
      document.getElementById('saveSubtopicBtn').click();
    }
  });

  // ---------- Quick Templates (Phase 5) ----------
  document.getElementById('quickTemplatesBtn')?.addEventListener('click', openTemplatesModal);
  document.getElementById('closeTemplatesBtn')?.addEventListener('click', closeTemplatesModal);
  document.getElementById('cancelTemplatesBtn')?.addEventListener('click', closeTemplatesModal);
  document.getElementById('applyTemplateBtn')?.addEventListener('click', applySelectedTemplates);

  document.getElementById('templatesModal')?.addEventListener('click', (e) => {
    if (e.target.id === 'templatesModal') closeTemplatesModal();
  });

  // Attach subtopic events
  attachSubtopicEvents();
}

// ---------- REVISION SCHEDULE GENERATOR ----------
function generateRevisionSchedule(studyDate) {
  const gaps = [2, 7, 15, 30];
  return gaps.map((gap, idx) => ({
    num: idx + 1,
    dueDate: addDays(studyDate, gap),
    done: false,
    doneDate: null
  }));
}

// ---------- ESCAPE HTML ----------
function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// ---------- HELPER ----------
function setText(id, text) {
  const el = document.getElementById(id);
  if (el) el.textContent = text;
}

// ---------- FORMAT NOTE TEXT ----------
function formatNoteText(str) {
  if (!str) return '';
  let out = escapeHtml(str);
  out = out.replace(/__(.+?)__/g, '<u>$1</u>');
  out = out.replace(/==(.+?)==/g, '<mark class="st-highlight">$1</mark>');
  out = out.replace(/^•\s?(.+)$/gm, '<span class="st-bullet">•</span> $1');
  return out;
}

// ---------- SUBTOPICS (New 2-Column Professional Design) ----------
// ---------- SUBTOPICS (Final 2-Column Flexible Design) ----------
function renderSubtopicCard(sub, index) {
  const notes = sub.notes || [];
  const formulaCards = sub.formulaCards || [];
  const q = sub.questions || { attempted: 0, correct: 0 };
  const acc = q.attempted > 0 ? percent(q.correct, q.attempted) : 0;
  const accClass = q.attempted === 0 ? '' : (acc >= 75 ? 'success' : acc >= 60 ? 'warning' : 'danger');

  const rev = sub.revision || { count: 0, lastDate: null, nextDate: null, status: null, history: [] };

  // Notes output (flexible)
  const notesHTML = notes.length === 0
    ? '<p class="st-empty-text">Abhi koi note nahi hai. Right side se add karo.</p>'
    : notes.map((n, ni) => {
        if (typeof n === 'string') {
          return `
            <div class="st-note-bubble">
              <div class="st-note-content">${formatNoteText(n)}</div>
              <button type="button" class="st-del-btn" data-delete-note="${ni}" title="Delete">✕</button>
            </div>`;
        }
        if (n.type === 'formula') {
          return `
            <div class="st-note-bubble formula">
              <div class="st-note-tag">📐 FORMULA</div>
              <div class="st-note-content mono">${escapeHtml(n.content)}</div>
              <button type="button" class="st-del-btn" data-delete-note="${ni}" title="Delete">✕</button>
            </div>`;
        }
        if (n.type === 'trick') {
          return `
            <div class="st-note-bubble trick">
              <div class="st-note-tag">💡 TRICK</div>
              <div class="st-note-content">${escapeHtml(n.content)}</div>
              <button type="button" class="st-del-btn" data-delete-note="${ni}" title="Delete">✕</button>
            </div>`;
        }
        return '';
      }).join('');

  // Formula output (blue boxes, flexible wrap)
  const formulaHTML = formulaCards.length === 0
    ? '<p class="st-empty-text">Abhi koi formula nahi hai.</p>'
    : formulaCards.map((fc, fi) => `
        <div class="st-formula-chip">
          <div class="st-formula-chip-title">${escapeHtml(fc.title || 'Formula')}</div>
          <div class="st-formula-chip-body">${escapeHtml(fc.content || '')}</div>
          <button type="button" class="st-del-btn" data-delete-fc="${fi}" title="Delete">✕</button>
        </div>
      `).join('');

  return `
    <div class="subtopic-card" data-subtopic-id="${sub.id}">

      <!-- Header (always visible, click to expand) -->
      <div class="subtopic-header" data-toggle-subtopic>
        <div class="subtopic-header-left">
          <span class="subtopic-arrow">▶</span>
          <span class="subtopic-number">${index + 1}</span>
          <span class="subtopic-name">${escapeHtml(sub.name)}</span>
        </div>
        <div class="subtopic-header-right">
          ${notes.length > 0 ? `<span class="badge badge-info">📝 ${notes.length}</span>` : ''}
          ${formulaCards.length > 0 ? `<span class="badge badge-warning">📐 ${formulaCards.length}</span>` : ''}
          ${q.attempted > 0 ? `<span class="badge badge-${accClass}">📊 ${acc}%</span>` : ''}
          ${rev.count > 0 ? `<span class="badge badge-neutral">🔁 ${rev.count}x</span>` : ''}
          <button type="button" class="subtopic-delete" data-delete-subtopic title="Delete subtopic">🗑️</button>
        </div>
      </div>

      <!-- Expandable Body -->
      <div class="subtopic-body st-expand">

        <!-- ================= LEFT: OUTPUT ================= -->
        <div class="st-left">

          <!-- 1. Notes Output (Flexible) -->
          <div class="st-panel st-panel-notes">
            <div class="st-panel-title">📝 NOTES</div>
            <div class="st-notes-output">${notesHTML}</div>
          </div>

          <!-- 2. Formula Output (Flexible + Blue Boxes) -->
          <div class="st-panel st-panel-formula">
            <div class="st-panel-title">📐 FORMULAS</div>
            <div class="st-formula-grid">${formulaHTML}</div>
          </div>

          <!-- 3. Test Result Output -->
          <!-- 3. Test Result Output -->
<div class="st-panel st-panel-result">
  <div class="st-panel-title">📊 TEST RESULT</div>
  <div class="st-result-row">
    <div class="st-result-item">
      <div class="st-result-val">${q.total || q.attempted || 0}</div>
      <div class="st-result-lbl">Questions</div>
    </div>
    <div class="st-result-item">
      <div class="st-result-val">${q.attempted || 0}</div>
      <div class="st-result-lbl">Attempted</div>
    </div>
    <div class="st-result-item">
      <div class="st-result-val">${q.correct || 0}</div>
      <div class="st-result-lbl">Correct</div>
    </div>
  </div>
  ${q.attempted > 0 ? `
    <div class="st-result-accuracy">
      Accuracy: <strong>${acc}%</strong>
    </div>
    <div class="progress" style="margin-top:6px;">
      <div class="progress-bar ${accClass}" style="width:${acc}%;"></div>
    </div>` : ''}
</div>

        </div>

        <!-- ================= RIGHT: INPUT ================= -->
        <div class="st-right">

          <!-- 1. Notes Input -->
          <div class="st-input-panel">
            <div class="st-input-title">✍️ ADD NOTE</div>
            <textarea class="form-input st-textarea" placeholder="Note likho..." data-st-note-input></textarea>
            <div class="st-toolbar">
              <button type="button" class="st-tool-btn" data-st-format="bullet" title="Bullet">•</button>
              <button type="button" class="st-tool-btn" data-st-format="underline" title="Underline"><u>U</u></button>
              <button type="button" class="st-tool-btn" data-st-format="highlight" title="Highlight">🖍️</button>
              <button type="button" class="st-tool-btn" data-st-format="arrow" title="Arrow">➔</button>
            </div>
            <button type="button" class="btn btn-primary btn-sm btn-block mt-2" data-st-add-note>+ Add Note</button>
          </div>

          <!-- 2. Formula Input -->
          <div class="st-input-panel">
            <div class="st-input-title">📐 ADD FORMULA</div>
            <input type="text" class="form-input st-input-sm" placeholder="Formula title (e.g. Successive %)" data-st-fc-title />
            <textarea class="form-input st-textarea" style="min-height:55px;" placeholder="Formula / Content..." data-st-fc-content></textarea>
            <button type="button" class="btn btn-warning btn-sm btn-block mt-2" data-st-add-fc>📐 Add Formula</button>
          </div>

          <!-- 3. Question / Answer / Correct Input -->
<div class="st-input-panel">
  <div class="st-input-title">📊 TEST INPUT</div>
  <div class="st-question-grid">
    <input type="number" class="form-input st-q-input" placeholder="Question" min="0" value="${q.total || ''}" data-input-total />
    <input type="number" class="form-input st-q-input" placeholder="Answer" min="0" value="${q.attempted || ''}" data-input-attempted />
    <input type="number" class="form-input st-q-input" placeholder="Correct" min="0" value="${q.correct || ''}" data-input-correct />
  </div>
  <button type="button" class="btn btn-success btn-sm btn-block mt-2" data-save-questions>💾 Save Result</button>
</div>

          <!-- 4. Revision Auto Button -->
          <div class="st-input-panel st-rev-panel">
            <div class="st-input-title">🔁 REVISION</div>
            <button type="button" class="btn btn-primary btn-block st-rev-btn" data-revise-now>
              ${rev.count === 0 ? '✅ Mark Revised' : '✅ Revise Again'} (Auto Date)
            </button>
            <p class="text-xs text-muted text-center mt-1">
              ${rev.count > 0 ? `Last: ${formatDate(rev.lastDate)} • ${rev.count}x` : 'Abhi tak revise nahi kiya'}
            </p>
          </div>

        </div>

      </div>
    </div>
  `;
}

// Helper: format note text (underline, highlight, bullet, arrow)

// ---------- SUBTOPIC EVENTS ----------
// ---------- SUBTOPIC EVENTS ----------
let subtopicEventsAttached = false;

function attachSubtopicEvents() {
  const container = document.getElementById('subtopicsList');
  if (!container) return;

  if (subtopicEventsAttached) return;
  subtopicEventsAttached = true;

  container.addEventListener('click', async (e) => {
    const card = e.target.closest('[data-subtopic-id]');
    if (!card) return;

    const subtopicId = card.dataset.subtopicId;

    // 0. TOGGLE EXPAND
    if (e.target.closest('[data-toggle-subtopic]')) {
      card.classList.toggle('open');
      return;
    }

    // 1. DELETE SUBTOPIC
    if (e.target.closest('[data-delete-subtopic]')) {
      e.preventDefault();
      e.stopPropagation();
      const ok = await confirmAction('Subtopic delete karna hai? (Saare notes aur formulas bhi delete ho jayenge)', 'Delete Subtopic');
      if (ok) {
        deleteSubtopic(currentTopicId, subtopicId);
        renderSubtopics(getTopic(currentTopicId));
        showToast('Subtopic deleted', 'info');
      }
      return;
    }

    // 2. DELETE NOTE
    if (e.target.closest('[data-delete-note]')) {
      e.preventDefault();
      e.stopPropagation();
      const idx = parseInt(e.target.closest('[data-delete-note]').dataset.deleteNote);
      const topic = getTopic(currentTopicId);
      const sub = (topic?.subtopics || []).find(s => s.id === subtopicId);
      if (!sub || !sub.notes) return;
      sub.notes.splice(idx, 1);
      saveTopic(topic);
      renderSubtopics(getTopic(currentTopicId));
      reopenSubtopicCard(subtopicId);
      showToast('Note deleted', 'info');
      return;
    }

    // 3. FORMAT BUTTONS
    if (e.target.closest('[data-st-format]')) {
      e.preventDefault();
      e.stopPropagation();
      const btn = e.target.closest('[data-st-format]');
      const input = card.querySelector('[data-st-note-input]');
      const type = btn.dataset.stFormat;
      const start = input.selectionStart;
      const end = input.selectionEnd;
      const val = input.value;
      const selected = val.slice(start, end);
      let insert = '';
      if (type === 'bullet') insert = '\n• ';
      else if (type === 'underline') insert = `__${selected || 'text'}__`;
      else if (type === 'highlight') insert = `==${selected || 'text'}==`;
      else if (type === 'arrow') insert = ` ${selected || ''} -> `;
      input.value = val.slice(0, start) + insert + val.slice(end);
      input.focus();
      return;
    }

    // 4. ADD NOTE
    if (e.target.closest('[data-st-add-note]')) {
      e.preventDefault();
      e.stopPropagation();
      const input = card.querySelector('[data-st-note-input]');
      const text = input.value.trim();
      if (!text) { showToast('Note khaali hai ❌', 'warning'); input.focus(); return; }
      const topic = getTopic(currentTopicId);
      const sub = (topic?.subtopics || []).find(s => s.id === subtopicId);
      if (!sub) return;
      if (!sub.notes) sub.notes = [];
      sub.notes.push(text);
      saveTopic(topic);
      renderSubtopics(getTopic(currentTopicId));
      reopenSubtopicCard(subtopicId, '[data-st-note-input]');
      showToast('Note added 📝', 'success');
      return;
    }

    // 5. ADD FORMULA CARD
    if (e.target.closest('[data-st-add-fc]')) {
      e.preventDefault();
      e.stopPropagation();
      const titleEl = card.querySelector('[data-st-fc-title]');
      const contentEl = card.querySelector('[data-st-fc-content]');
      const title = titleEl.value.trim();
      const content = contentEl.value.trim();
      if (!title || !content) { showToast('Title aur content zaroori hai ❌', 'warning'); return; }
      const topic = getTopic(currentTopicId);
      const sub = (topic?.subtopics || []).find(s => s.id === subtopicId);
      if (!sub) return;
      if (!sub.formulaCards) sub.formulaCards = [];
      sub.formulaCards.push({ id: generateId('fc'), title, content });
      saveTopic(topic);
      renderSubtopics(getTopic(currentTopicId));
      reopenSubtopicCard(subtopicId);
      showToast('Formula added 📐', 'success');
      return;
    }

    // 6. DELETE FORMULA CARD
    if (e.target.closest('[data-delete-fc]')) {
      e.preventDefault();
      e.stopPropagation();
      const idx = parseInt(e.target.closest('[data-delete-fc]').dataset.deleteFc);
      const topic = getTopic(currentTopicId);
      const sub = (topic?.subtopics || []).find(s => s.id === subtopicId);
      if (!sub || !sub.formulaCards) return;
      sub.formulaCards.splice(idx, 1);
      saveTopic(topic);
      renderSubtopics(getTopic(currentTopicId));
      reopenSubtopicCard(subtopicId);
      showToast('Formula deleted', 'info');
      return;
    }

    // 7. SAVE QUESTIONS (Question / Answer / Total)
    // 7. SAVE QUESTIONS (Question / Answer / Correct)
if (e.target.closest('[data-save-questions]')) {
  e.preventDefault();
  e.stopPropagation();
  const inputT = card.querySelector('[data-input-total]');       // Total Questions
  const inputA = card.querySelector('[data-input-attempted]');   // Attempted (Answer)
  const inputC = card.querySelector('[data-input-correct]');     // Correct

  const totalQ = parseInt(inputT.value) || 0;
  const attempted = parseInt(inputA.value) || 0;
  const correct = parseInt(inputC.value) || 0;

  if (attempted > totalQ) {
    showToast('Attempted > Total Questions nahi ho sakta ❌', 'danger');
    return;
  }
  if (correct > attempted) {
    showToast('Correct > Attempted nahi ho sakta ❌', 'danger');
    return;
  }

  const topic = getTopic(currentTopicId);
  const sub = (topic?.subtopics || []).find(s => s.id === subtopicId);
  if (!sub) return;
  
  // Save: total (Question), attempted (Answer), correct (Correct)
  sub.questions = { total: totalQ, attempted, correct };
  saveTopic(topic);

  // Sum to topic
  if (typeof updateTopicQuestionsFromSubtopics === 'function') {
    updateTopicQuestionsFromSubtopics(currentTopicId);
  }

  renderTopic(getTopic(currentTopicId));
  reopenSubtopicCard(subtopicId);
  showToast('Test result saved 📊', 'success');
  return;
}

    // 8. REVISION AUTO BUTTON
    if (e.target.closest('[data-revise-now]')) {
      e.preventDefault();
      e.stopPropagation();
      const newRev = markSubtopicRevised(currentTopicId, subtopicId);
      renderSubtopics(getTopic(currentTopicId));
      reopenSubtopicCard(subtopicId);
      if (newRev) {
        showToast(`✅ Revised! Total: ${newRev.count} time${newRev.count > 1 ? 's' : ''}`, 'success');
      }
      return;
    }
  });

  // Enter key support
  container.addEventListener('keypress', (e) => {
    if (e.key !== 'Enter') return;
    const input = e.target;
    const card = input.closest('[data-subtopic-id]');
    if (!card) return;
    if (input.matches('[data-st-note-input]') || input.matches('[data-st-fc-content]')) {
      e.preventDefault();
      if (input.matches('[data-st-note-input]')) card.querySelector('[data-st-add-note]')?.click();
      else card.querySelector('[data-st-add-fc]')?.click();
    }
  });
}

// ---------- RE-OPEN SUBTOPIC CARD ----------
function reopenSubtopicCard(subtopicId, focusSelector) {
  setTimeout(() => {
    const newCard = document.querySelector(`[data-subtopic-id="${subtopicId}"]`);
    if (!newCard) return;
    newCard.classList.add('open');
    if (focusSelector) {
      newCard.querySelector(focusSelector)?.focus();
    }
  }, 50);
}

// ---------- RENDER SUBTOPICS LIST ----------
function renderSubtopics(topic) {
  const container = document.getElementById('subtopicsList');
  const subtext = document.getElementById('subtopicsSubtext');
  if (!container) return;

  const subtopics = topic.subtopics || [];

  if (subtext) {
    subtext.textContent = subtopics.length === 0 
      ? 'Chapter ke chhote parts track karo'
      : `${subtopics.length} subtopic${subtopics.length > 1 ? 's' : ''} tracked`;
  }

  if (subtopics.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">📂</div>
        <p>Abhi koi subtopic nahi hai</p>
        <p class="text-xs mt-2">"+ Add Subtopic" click karke apne chapter ke types/parts add karo</p>
      </div>
    `;
    attachSubtopicEvents();
    return;
  }

  container.innerHTML = subtopics.map((sub, idx) => renderSubtopicCard(sub, idx)).join('');
  attachSubtopicEvents();
}

// ---------- QUICK TEMPLATES ----------
let selectedTemplates = [];

function openTemplatesModal() {
  const modal = document.getElementById('templatesModal');
  if (!modal) return;

  const topic = getTopic(currentTopicId);
  if (!topic) return;

  const templates = getTemplatesBySubject(topic.subject);
  const exactTemplate = getTemplateForTopic(currentTopicId);

  const container = document.getElementById('templatesList');
  if (!container) return;

  if (templates.length === 0 && !exactTemplate) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">📋</div>
        <p>Is subject ke liye koi template nahi hai</p>
        <p class="text-xs mt-2">Manually subtopics add karo</p>
      </div>
    `;
  } else {
    const allTemplates = [];
    if (exactTemplate) allTemplates.push({ topicId: currentTopicId, ...exactTemplate, isExact: true });
    templates.forEach(t => { if (t.topicId !== currentTopicId) allTemplates.push(t); });

    container.innerHTML = allTemplates.map(t => `
      <div class="template-option" data-template-id="${t.topicId}">
        <div class="template-option-check">✓</div>
        <div class="template-option-content">
          <div class="template-option-name">${t.icon} ${t.name}${t.isExact ? ' <span style="color: var(--primary); font-size: 11px;">(Recommended)</span>' : ''}</div>
          <div class="template-option-desc">${t.subtopics.length} subtopics: ${t.subtopics.slice(0, 3).join(', ')}${t.subtopics.length > 3 ? '...' : ''}</div>
        </div>
      </div>
    `).join('');
  }

  selectedTemplates = [];

  container.querySelectorAll('.template-option').forEach(opt => {
    opt.addEventListener('click', () => {
      const id = opt.dataset.templateId;
      if (selectedTemplates.includes(id)) {
        selectedTemplates = selectedTemplates.filter(t => t !== id);
        opt.classList.remove('selected');
      } else {
        selectedTemplates.push(id);
        opt.classList.add('selected');
      }
    });
  });

  modal.classList.add('show');
}

function closeTemplatesModal() {
  document.getElementById('templatesModal')?.classList.remove('show');
  selectedTemplates = [];
}

function applySelectedTemplates() {
  if (selectedTemplates.length === 0) {
    showToast('Koi template select karo ❌', 'warning');
    return;
  }

  let totalAdded = 0;
  selectedTemplates.forEach(topicId => {
    const template = getTemplateForTopic(topicId);
    if (!template) return;
    totalAdded += applyTemplateToTopic(currentTopicId, template);
  });

  closeTemplatesModal();

  const topic = getTopic(currentTopicId);
  renderTopic(topic);

  if (totalAdded > 0) {
    showToast(`${totalAdded} subtopics added ⚡`, 'success');
  } else {
    showToast('Saare subtopics pehle se hain', 'info');
  }
}