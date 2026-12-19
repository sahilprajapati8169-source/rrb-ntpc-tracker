/* ============================
   TIMER.JS — Smart Timer (Upgraded)
   ============================ */

// ---------- STATE ----------
const TIMER_STATE = {
  IDLE: 'idle',
  STUDYING: 'studying',
  PAUSED: 'paused',
  BREAK: 'break'
};

let state = TIMER_STATE.IDLE;
let session = null;
let linkedTaskId = null;
let linkedTaskType = null;
let linkedTaskTargetMin = 0;
let intervalId = null;
let currentSegmentStart = null;
let focusStreakCount = 0;
let currentSessionType = 'study';
let targetTimeMin = 30;
let breakDurationMin = 5;
let breakTimeoutId = null;

// Break settings (defaults)
let breakSettings = {
  focusSession: 45,
  shortBreak: 5,
  mediumBreak: 10,
  longBreak: 20
};

const FOCUS_STREAK_THRESHOLD = 45;
const AUTOSAVE_KEY = 'rrb_timer_autosave';

// ---------- INIT ----------
document.addEventListener('DOMContentLoaded', () => {
  if (!document.getElementById('startBtn')) return;

  populateSubjects();
  checkUrlTopic();
  attachEvents();
  warnOnClose();
  loadLinkedTaskFromURL();
  loadBreakSettings();
  checkAutoSave();
});

// ---------- BREAK SETTINGS ----------
function loadBreakSettings() {
  const settings = getSettings();
  if (settings.breakSettings) {
    breakSettings = { ...breakSettings, ...settings.breakSettings };
  }
  const focusEl = document.getElementById('focusSessionInput');
  const shortEl = document.getElementById('shortBreakInput');
  const mediumEl = document.getElementById('mediumBreakInput');
  const longEl = document.getElementById('longBreakInput');
  if (focusEl) focusEl.value = breakSettings.focusSession;
  if (shortEl) shortEl.value = breakSettings.shortBreak;
  if (mediumEl) mediumEl.value = breakSettings.mediumBreak;
  if (longEl) longEl.value = breakSettings.longBreak;
}

function saveBreakSettings() {
  const settings = getSettings();
  settings.breakSettings = breakSettings;
  saveSettings(settings);
}

// ---------- POPULATE SUBJECTS ----------
function populateSubjects() {
  const subjectSelect = document.getElementById('subjectSelect');
  if (!subjectSelect) return;
  subjectSelect.innerHTML = '<option value="">Select subject</option>';
  Object.keys(SYLLABUS_DATA).forEach(sub => {
    const opt = document.createElement('option');
    opt.value = sub;
    opt.textContent = sub;
    subjectSelect.appendChild(opt);
  });
}

// ---------- URL TOPIC AUTO-SELECT ----------
function checkUrlTopic() {
  const params = new URLSearchParams(window.location.search);
  const topicId = params.get('id') || params.get('topicId');
  const subtopicId = params.get('subtopicId');
  const sessionType = params.get('type');

  if (!topicId) return;
  const topic = getTopic(topicId);
  if (!topic) return;

  const subjectSelect = document.getElementById('subjectSelect');
  const topicSelect = document.getElementById('topicSelect');
  if (!subjectSelect || !topicSelect) return;

  subjectSelect.value = topic.subject;
  populateTopics(topic.subject);

  setTimeout(() => {
    topicSelect.value = topic.id;
    populateSubtopics(topicId);

    // Subtopic auto-select (agar URL mein hai)
    if (subtopicId) {
      const subSelect = document.getElementById('subtopicSelect');
      if (subSelect) subSelect.value = subtopicId;
    }

    // Session type auto-select (agar URL mein hai)
    if (sessionType) {
      currentSessionType = sessionType;
      document.querySelectorAll('#sessionTypeChips .timer-type-chip').forEach(c => {
        c.classList.toggle('active', c.dataset.sessionType === sessionType);
      });
    }
  }, 50);
}

// ---------- POPULATE TOPICS ----------
function populateTopics(subject) {
  const topicSelect = document.getElementById('topicSelect');
  if (!topicSelect) return;
  topicSelect.innerHTML = '<option value="">Select topic</option>';
  populateSubtopics('');
  if (!subject) return;
  const topics = getTopicsBySubject(subject);
  topics.forEach(t => {
    const opt = document.createElement('option');
    opt.value = t.id;
    opt.textContent = t.name;
    topicSelect.appendChild(opt);
  });
}

// ---------- POPULATE SUBTOPICS ----------
function populateSubtopics(topicId) {
  const subtopicSelect = document.getElementById('subtopicSelect');
  if (!subtopicSelect) return;
  subtopicSelect.innerHTML = '<option value="">None (whole topic)</option>';
  if (!topicId) return;
  const subs = getSubtopics(topicId);
  subs.forEach(s => {
    const opt = document.createElement('option');
    opt.value = s.id;
    opt.textContent = s.name;
    subtopicSelect.appendChild(opt);
  });
}

// ---------- ATTACH EVENTS ----------
function attachEvents() {
  // ---------- SETUP TOGGLE ----------
document.getElementById('openSetupBtn')?.addEventListener('click', () => {
  const collapse = document.getElementById('setupCollapse');
  const btn = document.getElementById('openSetupBtn');
  if (!collapse) return;

  const isHidden = collapse.classList.contains('hidden');
  collapse.classList.toggle('hidden');

  if (btn) {
    btn.textContent = isHidden ? '✕ Close Setup' : '⚙️ Set Study Session';
  }

  // Agar Subject list khaali ho to populate karo
  if (isHidden) {
    const subjectSelect = document.getElementById('subjectSelect');
    if (subjectSelect && subjectSelect.options.length <= 1) {
      populateSubjects();
    }
  }
});
  const subjectSelect = document.getElementById('subjectSelect');
  const topicSelect = document.getElementById('topicSelect');
  const startBtn = document.getElementById('startBtn');

  if (subjectSelect) {
    subjectSelect.addEventListener('change', (e) => {
      populateTopics(e.target.value);
    });
  }
  if (topicSelect) {
    topicSelect.addEventListener('change', (e) => {
      populateSubtopics(e.target.value);
    });
  }
  if (startBtn) startBtn.addEventListener('click', startSession);

  // Session Type chips
  document.getElementById('sessionTypeChips')?.addEventListener('click', (e) => {
    const chip = e.target.closest('.timer-type-chip');
    if (!chip) return;
    document.querySelectorAll('#sessionTypeChips .timer-type-chip').forEach(c => c.classList.remove('active'));
    chip.classList.add('active');
    currentSessionType = chip.dataset.sessionType;
  });

  // Target Time chips
  document.getElementById('targetTimeChips')?.addEventListener('click', (e) => {
    const chip = e.target.closest('.timer-target-chip');
    if (!chip) return;
    document.querySelectorAll('#targetTimeChips .timer-target-chip').forEach(c => c.classList.remove('active'));
    chip.classList.add('active');
    if (chip.dataset.target === 'custom') {
      document.getElementById('customTargetWrap').classList.remove('hidden');
    } else {
      document.getElementById('customTargetWrap').classList.add('hidden');
      targetTimeMin = parseInt(chip.dataset.target);
    }
  });

  // Controls
  document.getElementById('pauseBtn')?.addEventListener('click', pauseSession);
  document.getElementById('resumePauseBtn')?.addEventListener('click', resumePausedSession);
  document.getElementById('endFromPauseBtn')?.addEventListener('click', endSession);
  document.getElementById('takeBreakBtn')?.addEventListener('click', showBreakOptions);
  document.getElementById('endBtn')?.addEventListener('click', endSession);
  document.getElementById('resumeBtn')?.addEventListener('click', resumeStudy);
  document.getElementById('endFromBreakBtn')?.addEventListener('click', endSession);
  document.getElementById('saveSessionBtn')?.addEventListener('click', saveCurrentSession);
  document.getElementById('discardBtn')?.addEventListener('click', async () => {
    const ok = await confirmAction('Session discard karna hai? Data save nahi hoga.');
    if (ok) {
      clearAutoSave();
      hideSummary();
      resetToIdle();
      showToast('Session discarded', 'info');
    }
  });
  document.getElementById('closeTaskBanner')?.addEventListener('click', closeTaskBanner);

  // Break options
  document.getElementById('breakOptions')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-break]');
    if (!btn) return;
    if (btn.dataset.break === 'custom') {
      const min = prompt('Break minutes?', '10');
      if (min && parseInt(min) > 0) takeBreak(parseInt(min));
    } else {
      takeBreak(parseInt(btn.dataset.break));
    }
  });

  // Confidence stars
  document.getElementById('sumConfidenceStars')?.addEventListener('click', (e) => {
    const star = e.target.closest('.confidence-star');
    if (!star) return;
    const val = parseInt(star.dataset.value);
    document.querySelectorAll('#sumConfidenceStars .confidence-star').forEach(s => {
      s.classList.toggle('active', parseInt(s.dataset.value) <= val);
    });
    const labels = {1:'Very Weak',2:'Weak',3:'Average',4:'Good',5:'Strong'};
    document.getElementById('sumConfidenceText').textContent = labels[val] || 'Not set';
    if (session) session.summaryConfidence = val;
  });

  // Accuracy live calculation
  document.getElementById('sumAttempted')?.addEventListener('input', updateSummaryAccuracy);
  document.getElementById('sumCorrect')?.addEventListener('input', updateSummaryAccuracy);
}

function updateSummaryAccuracy() {
  const a = parseInt(document.getElementById('sumAttempted').value) || 0;
  const c = parseInt(document.getElementById('sumCorrect').value) || 0;
  const el = document.getElementById('sumAccuracy');
  if (!el) return;
  if (a > 0) {
    el.textContent = `Accuracy: ${percent(c, a)}%`;
  } else {
    el.textContent = 'Accuracy: —';
  }
}

// ---------- START SESSION ----------
function startSession() {
  const subject = document.getElementById('subjectSelect').value;
  const topicId = document.getElementById('topicSelect').value;
  const subtopicId = document.getElementById('subtopicSelect').value || null;

  if (!subject || !topicId) {
    showToast('Subject aur topic select karo ❌', 'danger');
    return;
  }

  // Target time resolve
  const activeTargetChip = document.querySelector('#targetTimeChips .timer-target-chip.active');
  if (activeTargetChip?.dataset.target === 'custom') {
    const custom = parseInt(document.getElementById('customTargetInput').value) || 30;
    targetTimeMin = custom;
  } else if (activeTargetChip) {
    targetTimeMin = parseInt(activeTargetChip.dataset.target);
  }

  // Break settings save
  breakSettings.focusSession = parseInt(document.getElementById('focusSessionInput').value) || 45;
  breakSettings.shortBreak = parseInt(document.getElementById('shortBreakInput').value) || 5;
  breakSettings.mediumBreak = parseInt(document.getElementById('mediumBreakInput').value) || 10;
  breakSettings.longBreak = parseInt(document.getElementById('longBreakInput').value) || 20;
  saveBreakSettings();

  const topic = getTopic(topicId);
  let subtopic = null;
  if (subtopicId) {
    subtopic = getSubtopics(topicId).find(s => s.id === subtopicId);
  }

  session = {
    id: generateId('s'),
    subject: subject,
    topicId: topicId,
    topic: topic ? topic.name : '',
    subtopicId: subtopicId,
    subtopic: subtopic ? subtopic.name : null,
    sessionType: currentSessionType,
    targetMin: targetTimeMin,
    startTime: new Date().toISOString(),
    endTime: null,
    segments: [],
    totalStudy: 0,
    totalBreak: 0,
    breakCount: 0,
    longestFocus: 0,
    focusStreaks: 0,
    taskId: linkedTaskId || null,
    taskType: linkedTaskType || currentSessionType
  };

  focusStreakCount = 0;

  document.getElementById('setupCard').classList.add('hidden');
  document.getElementById('timerCard').classList.remove('hidden');

  document.getElementById('activeSubject').textContent = subject;
  document.getElementById('activeTopic').textContent = session.topic;
  if (subtopic) {
    document.getElementById('activeSubtopic').style.display = 'inline';
    document.getElementById('activeSubtopicName').textContent = session.subtopic;
  }
  const typeLabels = { study: '📖 New Study', revision: '🔁 Revision', practice: '📝 Practice / Test', custom: '🎯 Custom' };
  document.getElementById('activeSessionType').textContent = typeLabels[currentSessionType] || '📖 New Study';
  document.getElementById('targetLabel').textContent = targetTimeMin + 'm';

  startSegment('study');
  setState(TIMER_STATE.STUDYING);
  startAutoSave();
  showToast('Session started! Focus karo 🔥', 'success');
}

// ---------- START SEGMENT ----------
function startSegment(type) {
  currentSegmentStart = Date.now();
  if (intervalId) clearInterval(intervalId);
  intervalId = setInterval(tick, 1000);
  tick();
}

// ---------- TICK ----------
function tick() {
  if (!currentSegmentStart) return;
  const elapsedMs = Date.now() - currentSegmentStart;
  const elapsedSec = Math.floor(elapsedMs / 1000);

  if (state === TIMER_STATE.PAUSED) {
    // Don't update timer display while paused
    return;
  }

  document.getElementById('timerDisplay').textContent = formatTimer(elapsedSec);
  updateMiniStats(elapsedSec);
  updateTaskBannerLive(elapsedSec);
  updateTargetProgress(elapsedSec);
}

// ---------- UPDATE TARGET PROGRESS ----------
function updateTargetProgress(currentSegmentSec) {
  if (!session) return;
  const completedStudy = session.segments
    .filter(s => s.type === 'study')
    .reduce((a, s) => a + s.duration, 0);
  const currentMin = Math.floor(currentSegmentSec / 60);
  const totalStudy = completedStudy + (state === TIMER_STATE.STUDYING ? currentMin : 0);
  const pct = targetTimeMin > 0 ? Math.min(100, Math.round((totalStudy / targetTimeMin) * 100)) : 0;

  const pctEl = document.getElementById('targetProgressPct');
  const barEl = document.getElementById('targetProgressBar');
  if (pctEl) pctEl.textContent = pct + '%';
  if (barEl) {
    barEl.style.width = pct + '%';
    barEl.className = 'progress-bar';
    if (pct >= 100) barEl.classList.add('success');
    else if (pct >= 50) barEl.classList.add('warning');
  }
}

// ---------- UPDATE MINI STATS ----------
function updateMiniStats(currentSegmentSec) {
  if (!session) return;
  const completedStudy = session.segments.filter(s => s.type === 'study').reduce((a, s) => a + s.duration, 0);
  const completedBreak = session.segments.filter(s => s.type === 'break').reduce((a, s) => a + s.duration, 0);
  const currentMin = Math.floor(currentSegmentSec / 60);
  const currentType = state === TIMER_STATE.STUDYING ? 'study' : (state === TIMER_STATE.BREAK ? 'break' : 'none');
  const totalStudy = completedStudy + (currentType === 'study' ? currentMin : 0);
  const totalBreak = completedBreak + (currentType === 'break' ? currentMin : 0);

  document.getElementById('miniStudy').textContent = totalStudy + 'm';
  document.getElementById('miniBreak').textContent = totalBreak + 'm';
  document.getElementById('miniBreaks').textContent = session.breakCount;
}

// ---------- SET STATE ----------
function setState(newState) {
  state = newState;
  const badge = document.getElementById('stateBadge');
  const stateText = document.getElementById('stateText');
  const display = document.getElementById('timerDisplay');
  const studyingControls = document.getElementById('studyingControls');
  const pausedControls = document.getElementById('pausedControls');
  const breakControls = document.getElementById('breakControls');
  const breakOptions = document.getElementById('breakOptions');

  badge.className = 'timer-state-badge';
  display.className = 'timer-display';

  if (newState === TIMER_STATE.STUDYING) {
    badge.classList.add('studying');
    display.classList.add('studying');
    stateText.textContent = 'Studying';
    studyingControls.classList.remove('hidden');
    pausedControls.classList.add('hidden');
    breakControls.classList.add('hidden');
    breakOptions.classList.add('hidden');
  } else if (newState === TIMER_STATE.PAUSED) {
    badge.classList.add('paused');
    stateText.textContent = 'Paused';
    studyingControls.classList.add('hidden');
    pausedControls.classList.remove('hidden');
    breakControls.classList.add('hidden');
    breakOptions.classList.add('hidden');
  } else if (newState === TIMER_STATE.BREAK) {
    badge.classList.add('break');
    display.classList.add('break');
    stateText.textContent = 'On Break';
    studyingControls.classList.add('hidden');
    pausedControls.classList.add('hidden');
    breakControls.classList.remove('hidden');
    breakOptions.classList.add('hidden');
  }
}

// ---------- PAUSE ----------
function pauseSession() {
  if (!session || state !== TIMER_STATE.STUDYING) return;
  endCurrentSegment();
  setState(TIMER_STATE.PAUSED);
  showToast('⏸ Paused', 'info');
}

// ---------- RESUME PAUSED ----------
function resumePausedSession() {
  if (!session || state !== TIMER_STATE.PAUSED) return;
  startSegment('study');
  setState(TIMER_STATE.STUDYING);
  showToast('▶️ Resumed', 'success');
}

// ---------- SHOW BREAK OPTIONS ----------
function showBreakOptions() {
  document.getElementById('breakOptions').classList.remove('hidden');
  document.getElementById('studyingControls').classList.add('hidden');
}

// ---------- TAKE BREAK ----------
function takeBreak(minutes) {
  if (!session) return;
  endCurrentSegment();

  const lastSegment = session.segments[session.segments.length - 1];
  if (lastSegment && lastSegment.type === 'study') {
    if (lastSegment.duration >= FOCUS_STREAK_THRESHOLD) {
      focusStreakCount++;
      session.focusStreaks = focusStreakCount;
      showToast(`🔥 Focus Streak! ${lastSegment.duration} min continuous`, 'success');
    }
    if (lastSegment.duration > session.longestFocus) {
      session.longestFocus = lastSegment.duration;
    }
  }

  session.breakCount++;
  breakDurationMin = minutes;
  startSegment('break');
  setState(TIMER_STATE.BREAK);
  startBreakCountdown(minutes);
  showToast(`☕ ${minutes} min break started`, 'info');
}

// ---------- BREAK COUNTDOWN ----------
function startBreakCountdown(minutes) {
  if (breakTimeoutId) clearInterval(breakTimeoutId);
  let remainingSec = minutes * 60;
  const el = document.getElementById('breakCountdown');
  if (el) el.textContent = formatTimer(remainingSec);

  breakTimeoutId = setInterval(() => {
    remainingSec--;
    if (el) el.textContent = formatTimer(remainingSec);
    if (remainingSec <= 0) {
      clearInterval(breakTimeoutId);
      breakTimeoutId = null;
      if (state === TIMER_STATE.BREAK) {
        showToast('☕ Break khatam! Wapas padho', 'success');
        // Optional: auto-resume
        // resumeStudy();
      }
    }
  }, 1000);
}

// ---------- RESUME STUDY ----------
function resumeStudy() {
  if (!session) return;
  if (breakTimeoutId) {
    clearInterval(breakTimeoutId);
    breakTimeoutId = null;
  }
  endCurrentSegment();
  startSegment('study');
  setState(TIMER_STATE.STUDYING);
  showToast('▶️ Back to study!', 'success');
}

// ---------- END CURRENT SEGMENT ----------
function endCurrentSegment() {
  if (!currentSegmentStart || !session) return;
  const elapsedMs = Date.now() - currentSegmentStart;
  const durationMin = Math.round(elapsedMs / 1000 / 60);

  if (durationMin > 0) {
    const type = state === TIMER_STATE.STUDYING ? 'study' : (state === TIMER_STATE.BREAK ? 'break' : 'study');
    session.segments.push({ type, duration: durationMin });
    if (type === 'study') session.totalStudy += durationMin;
    else session.totalBreak += durationMin;
  }

  currentSegmentStart = null;
  if (intervalId) {
    clearInterval(intervalId);
    intervalId = null;
  }
}

// ---------- END SESSION ----------
async function endSession() {
  if (!session) return;
  if (session.segments.length > 0) {
    const ok = await confirmAction('Session end karna hai?', 'End Session');
    if (!ok) return;
  }
  endCurrentSegment();
  session.endTime = new Date().toISOString();

  const lastStudy = session.segments.filter(s => s.type === 'study').slice(-1)[0];
  if (lastStudy && lastStudy.duration >= FOCUS_STREAK_THRESHOLD && lastStudy.duration > session.longestFocus) {
    session.longestFocus = lastStudy.duration;
  }

  showSummary();
}

// ---------- SHOW SUMMARY ----------
function showSummary() {
  if (!session) return;
  const s = session;
  const totalTime = s.totalStudy + s.totalBreak;
  const focusRatio = totalTime > 0 ? Math.round((s.totalStudy / totalTime) * 100) : 0;

  let shortBreaks = 0, mediumBreaks = 0, longBreaks = 0;
  s.segments.filter(seg => seg.type === 'break').forEach(seg => {
    if (seg.duration <= breakSettings.shortBreak) shortBreaks++;
    else if (seg.duration <= breakSettings.mediumBreak) mediumBreaks++;
    else longBreaks++;
  });

  document.getElementById('sumStudy').textContent = formatTime(s.totalStudy);
  document.getElementById('sumBreak').textContent = formatTime(s.totalBreak);
  document.getElementById('sumBreaks').textContent = s.breakCount;
  document.getElementById('sumFocus').textContent = formatTime(s.longestFocus);

  document.getElementById('sumFocusBar').style.width = focusRatio + '%';
  document.getElementById('sumFocusRatio').textContent = `${focusRatio}% focus ratio`;

  document.getElementById('sumShortBreaks').textContent = shortBreaks;
  document.getElementById('sumMediumBreaks').textContent = mediumBreaks;
  document.getElementById('sumLongBreaks').textContent = longBreaks;

  const streakSection = document.getElementById('focusStreakSection');
  if (focusStreakCount > 0) {
    streakSection.style.display = 'block';
    document.getElementById('sumFocusStreaks').textContent = focusStreakCount;
  } else {
    streakSection.style.display = 'none';
  }

  let subtitle = 'Great work today';
  if (focusRatio >= 85) subtitle = '🔥 Excellent focus!';
  else if (focusRatio >= 70) subtitle = '✅ Good session';
  else if (focusRatio < 50) subtitle = '⚠️ Too many breaks';
  document.getElementById('summarySubtitle').textContent = subtitle;

  // Session-type specific sections
  const questionsSection = document.getElementById('questionsSection');
  const confidenceSection = document.getElementById('confidenceSection');

  if (s.sessionType === 'practice') {
    questionsSection.classList.remove('hidden');
    confidenceSection.classList.add('hidden');
    // Pre-fill if topic already has questions
    const topic = getTopic(s.topicId);
    if (topic && topic.questions) {
      document.getElementById('sumAttempted').value = topic.questions.attempted || '';
      document.getElementById('sumCorrect').value = topic.questions.correct || '';
      updateSummaryAccuracy();
    }
  } else if (s.sessionType === 'revision') {
    confidenceSection.classList.remove('hidden');
    questionsSection.classList.add('hidden');
    const topic = getTopic(s.topicId);
    if (topic && topic.confidence) {
      document.querySelectorAll('#sumConfidenceStars .confidence-star').forEach(s => {
        s.classList.toggle('active', parseInt(s.dataset.value) <= topic.confidence);
      });
      const labels = {1:'Very Weak',2:'Weak',3:'Average',4:'Good',5:'Strong'};
      document.getElementById('sumConfidenceText').textContent = labels[topic.confidence] || 'Not set';
    }
  } else {
    questionsSection.classList.add('hidden');
    confidenceSection.classList.add('hidden');
  }

  document.getElementById('summaryModal').classList.add('show');
}

// ---------- HIDE SUMMARY ----------
function hideSummary() {
  document.getElementById('summaryModal').classList.remove('show');
}

// ---------- SAVE SESSION ----------
function saveCurrentSession() {
  if (!session) return;

  const s = session;

  // 1. Save session
  saveSession(s);

  // 2. Update topic + subtopic
  if (s.topicId) {
    const topic = getTopic(s.topicId);
    if (topic) {
      topic.studyTime = (topic.studyTime || 0) + s.totalStudy;
      topic.lastStudied = todayStr();
      if (topic.status === 'not_started' && s.totalStudy >= 5) {
        topic.status = s.sessionType === 'study' ? 'in_progress' : topic.status;
      }
      // If target achieved and study type, mark completed
      if (s.sessionType === 'study' && s.totalStudy >= s.targetMin) {
        topic.status = 'completed';
        if (!topic.confidence) topic.confidence = 3;
      }

      // Revision type: mark subtopic revised
      if (s.sessionType === 'revision' && s.subtopicId) {
        markSubtopicRevised(s.topicId, s.subtopicId);
        if (s.summaryConfidence) {
          updateSubtopicRevisionStatus(s.topicId, s.subtopicId, 
            s.summaryConfidence >= 4 ? 'confident' : (s.summaryConfidence >= 3 ? 'doubtful' : 'confused'));
        }
      }

      // Practice type: update questions
      if (s.sessionType === 'practice') {
        const attempted = parseInt(document.getElementById('sumAttempted').value) || 0;
        const correct = parseInt(document.getElementById('sumCorrect').value) || 0;
        if (attempted > 0) {
          topic.questions = { attempted, correct };
        }
      }

      // Revision type: update confidence
      if (s.sessionType === 'revision' && s.summaryConfidence) {
        topic.confidence = s.summaryConfidence;
      }

      saveTopic(topic);
    }
  }

  // 3. Update linked task
  if (linkedTaskId && s.totalStudy > 0) {
    addTimeToTask(linkedTaskId, s.totalStudy);
    const progress = getTaskProgress(linkedTaskId);
    if (progress && progress.isComplete) {
      showToast(`🎉 Task complete! (${progress.doneMinutes} min)`, 'success');
    }
  }

  // 4. Streak
  updateStreak();

  // 5. Cloud sync
  triggerCloudSync();

  clearAutoSave();
  showToast('Session saved! 💾 Sab jagah update ho gaya', 'success');
  hideSummary();
  resetToIdle();

  setTimeout(() => {
    window.location.href = 'dashboard.html';
  }, 800);
}

// ---------- RESET TO IDLE ----------
function resetToIdle() {
  state = TIMER_STATE.IDLE;
  session = null;
  currentSegmentStart = null;
  focusStreakCount = 0;

  if (intervalId) clearInterval(intervalId);
  if (breakTimeoutId) clearInterval(breakTimeoutId);
  intervalId = null;
  breakTimeoutId = null;

  document.getElementById('setupCard').classList.remove('hidden');
  document.getElementById('timerCard').classList.add('hidden');
  document.getElementById('timerDisplay').textContent = '00:00:00';
  document.getElementById('segmentsList').innerHTML = '';
  document.getElementById('subjectSelect').value = '';
  document.getElementById('topicSelect').innerHTML = '<option value="">Select topic</option>';
  document.getElementById('subtopicSelect').innerHTML = '<option value="">None (whole topic)</option>';
  document.getElementById('activeSubtopic').style.display = 'none';
}

// ---------- WARN ON CLOSE ----------
function warnOnClose() {
  window.addEventListener('beforeunload', (e) => {
    if (state !== TIMER_STATE.IDLE && session && session.totalStudy > 0) {
      e.preventDefault();
      e.returnValue = '';
    }
  });
}

// ---------- AUTO-SAVE (every 30 sec) ----------
let autoSaveInterval = null;

function startAutoSave() {
  if (autoSaveInterval) clearInterval(autoSaveInterval);
  autoSaveInterval = setInterval(() => {
    if (state === TIMER_STATE.IDLE || !session) return;
    const save = {
      state,
      session,
      currentSegmentStart,
      focusStreakCount,
      currentSessionType,
      targetTimeMin,
      savedAt: Date.now()
    };
    try { localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(save)); } catch(e) {}
  }, 30000);
}

function clearAutoSave() {
  if (autoSaveInterval) clearInterval(autoSaveInterval);
  autoSaveInterval = null;
  try { localStorage.removeItem(AUTOSAVE_KEY); } catch(e) {}
}

function checkAutoSave() {
  try {
    const raw = localStorage.getItem(AUTOSAVE_KEY);
    if (!raw) return;
    const save = JSON.parse(raw);
    // Only restore if saved within last 2 hours
    if (Date.now() - save.savedAt > 2 * 60 * 60 * 1000) {
      localStorage.removeItem(AUTOSAVE_KEY);
      return;
    }
    if (save.state !== 'idle' && save.session) {
      const restore = confirm('Purana session mila. Resume karna chahte ho?');
      if (restore) {
        session = save.session;
        currentSessionType = save.currentSessionType || 'study';
        targetTimeMin = save.targetTimeMin || 30;
        focusStreakCount = save.focusStreakCount || 0;
        state = save.state;
        // Show timer card
        document.getElementById('setupCard').classList.add('hidden');
        document.getElementById('timerCard').classList.remove('hidden');
        document.getElementById('activeSubject').textContent = session.subject;
        document.getElementById('activeTopic').textContent = session.topic;
        document.getElementById('targetLabel').textContent = targetTimeMin + 'm';
        if (save.currentSegmentStart) {
          currentSegmentStart = save.currentSegmentStart;
          intervalId = setInterval(tick, 1000);
          tick();
        }
        setState(save.state);
        startAutoSave();
        showToast('Session resumed!', 'success');
      } else {
        clearAutoSave();
      }
    }
  } catch(e) { console.error('Auto-save restore error:', e); }
}

// ---------- LIVE SEGMENTS LIST ----------
setInterval(() => {
  const list = document.getElementById('segmentsList');
  if (!list || !session || state === TIMER_STATE.IDLE) return;

  const segs = [...session.segments];
  if (currentSegmentStart && state !== TIMER_STATE.PAUSED) {
    const currentMin = Math.round((Date.now() - currentSegmentStart) / 1000 / 60);
    if (currentMin > 0) {
      segs.push({
        type: state === TIMER_STATE.STUDYING ? 'study' : 'break',
        duration: currentMin,
        live: true
      });
    }
  }

  list.innerHTML = segs.map(s => `
    <div class="segment-row ${s.type}">
      <span>${s.type === 'study' ? '📖 Study' : '☕ Break'}${s.live ? ' (live)' : ''}</span>
      <span class="segment-row-duration">${formatTime(s.duration)}</span>
    </div>
  `).join('');
}, 3000);

// ---------- TASK INTEGRATION FUNCTIONS ----------
function loadLinkedTaskFromURL() {
  const params = new URLSearchParams(window.location.search);
  const taskId = params.get('taskId');
  if (!taskId) return;
  const task = getTaskById(taskId);
  if (!task) return;

  linkedTaskId = task.id;
  linkedTaskType = task.type || 'study';
  linkedTaskTargetMin = task.duration || 0;

  // Task Banner dikhao
  renderTaskBanner(task);

  // Quick Start button dikhao
  const quickBtn = document.getElementById('quickStartTaskBtn');
  if (quickBtn) {
    quickBtn.classList.remove('hidden');
    const durText = task.duration ? ` (${task.duration}m)` : '';
    quickBtn.textContent = `🚀 Start: ${task.name || 'Task'}${durText}`;
    quickBtn.onclick = () => quickStartFromTask(task);
  }

  // Main button ka text badal do
  const openBtn = document.getElementById('openSetupBtn');
  if (openBtn) openBtn.textContent = '⚙️ Change Setup / Manual Start';

  // Subtext update karo
  const subtext = document.getElementById('setupSubtext');
  if (subtext) subtext.textContent = 'Task ready hai! "Start Task Now" dabao ya setup change karo';
}

// ---------- QUICK START FROM TASK ----------
function quickStartFromTask(task) {
  const topic = task.topicId ? getTopic(task.topicId) : null;

  if (!topic) {
    showToast('Task mein topic linked nahi hai — manual setup karo', 'warning');
    document.getElementById('setupCollapse')?.classList.remove('hidden');
    return;
  }

  session = {
    id: generateId('s'),
    subject: topic.subject,
    topicId: topic.id,
    topic: topic.name,
    subtopicId: null,
    subtopic: null,
    sessionType: task.type || 'study',
    targetMin: task.duration || 30,
    startTime: new Date().toISOString(),
    endTime: null,
    segments: [],
    totalStudy: 0,
    totalBreak: 0,
    breakCount: 0,
    longestFocus: 0,
    focusStreaks: 0,
    taskId: task.id,
    taskType: task.type || 'study'
  };

  targetTimeMin = session.targetMin;
  currentSessionType = session.sessionType;
  focusStreakCount = 0;

  // UI switch
  document.getElementById('setupCard').classList.add('hidden');
  document.getElementById('timerCard').classList.remove('hidden');

  // Set labels
  document.getElementById('activeSubject').textContent = session.subject;
  document.getElementById('activeTopic').textContent = session.topic;
  const typeLabels = { study: '📖 New Study', revision: '🔁 Revision', practice: '📝 Practice / Test', custom: '🎯 Custom' };
  document.getElementById('activeSessionType').textContent = typeLabels[session.sessionType] || '📖 New Study';
  document.getElementById('targetLabel').textContent = session.targetMin + 'm';

  startSegment('study');
  setState(TIMER_STATE.STUDYING);
  startAutoSave();
  showToast('🚀 Task session started! Focus karo', 'success');
}

function renderTaskBanner(task) {
  const banner = document.getElementById('taskBanner');
  if (!banner) return;
  banner.classList.remove('hidden');
  document.getElementById('taskBannerName').textContent = task.name || 'Task';
  document.getElementById('taskBannerType').textContent = (task.type || 'study').charAt(0).toUpperCase() + (task.type || 'study').slice(1);
  document.getElementById('taskBannerType').className = `badge badge-${getTypeBadgeClass(task.type)}`;
  document.getElementById('taskBannerTarget').textContent = task.duration > 0 ? `Target: ${task.duration} min` : 'No target';
  updateTaskBannerProgress();
}

function getTypeBadgeClass(type) {
  return { study: 'info', revision: 'success', practice: 'warning', custom: 'neutral' }[type] || 'info';
}

function updateTaskBannerProgress() {
  if (!linkedTaskId) return;
  const progress = getTaskProgress(linkedTaskId);
  if (!progress) return;
  const doneMin = progress.doneMinutes;
  const targetMin = progress.targetMinutes;
  const pct = progress.pct;
  document.getElementById('taskBannerProgressText').textContent = targetMin > 0 ? `${doneMin} / ${targetMin} min` : `${doneMin} min done`;
  const pctEl = document.getElementById('taskBannerProgressPct');
  pctEl.textContent = pct + '%';
  if (pct >= 100) pctEl.style.color = 'var(--success)';
  else if (pct >= 50) pctEl.style.color = 'var(--warning)';
  else pctEl.style.color = 'var(--primary)';
  const barEl = document.getElementById('taskBannerProgressBar');
  barEl.style.width = pct + '%';
  barEl.className = 'progress-bar';
  if (pct >= 100) barEl.classList.add('success');
  else if (pct >= 50) barEl.classList.add('warning');
}

function updateTaskBannerLive(currentSegmentSec) {
  if (!linkedTaskId) return;
  const progress = getTaskProgress(linkedTaskId);
  if (!progress) return;
  const currentMin = Math.floor(currentSegmentSec / 60);
  const currentTaskDone = progress.doneMinutes + currentMin;
  const targetMin = progress.targetMinutes;
  const pct = targetMin > 0 ? Math.min(100, Math.round((currentTaskDone / targetMin) * 100)) : 0;
  document.getElementById('taskBannerProgressText').textContent = targetMin > 0 ? `${currentTaskDone} / ${targetMin} min` : `${currentTaskDone} min done`;
  document.getElementById('taskBannerProgressPct').textContent = pct + '%';
  document.getElementById('taskBannerProgressBar').style.width = pct + '%';
}

function closeTaskBanner() {
  linkedTaskId = null;
  linkedTaskType = null;
  linkedTaskTargetMin = 0;
  document.getElementById('taskBanner')?.classList.add('hidden');
  showToast('Task connection removed', 'info');
}