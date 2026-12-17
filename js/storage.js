/* ============================
   STORAGE.JS — Cloud-First Sync Version
   ============================ */

const STORAGE_KEYS = {
  USER: 'rrb_user',
  TOPICS: 'rrb_topics',
  SESSIONS: 'rrb_sessions',
  MISTAKES: 'rrb_mistakes',
  MOCKS: 'rrb_mocks',
  STREAK: 'rrb_streak',
  SETTINGS: 'rrb_settings',
  INIT: 'rrb_initialized',
  FLASHCARDS: 'rrb_flashcards',
  ACHIEVEMENTS: 'rrb_achievements',
  EXAM_DATE: 'rrb_exam_date',
  DAILY_PLANS: 'rrb_daily_plans',
  PLAN_TEMPLATES: 'rrb_plan_templates',
  DAY_NOTES: 'rrb_day_notes'
};

// ---------- HELPER FUNCTIONS ----------
function todayStr() { return new Date().toISOString().split('T')[0]; }
function addDays(dateStr, days) { const d = new Date(dateStr); d.setDate(d.getDate() + days); return d.toISOString().split('T')[0]; }
function daysBetween(a, b) { const d1 = new Date(a), d2 = new Date(b); return Math.round((d2 - d1) / (1000 * 60 * 60 * 24)); }
function generateId(prefix = 'id') { return `${prefix}_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`; }
function percent(part, total) { if (!total) return 0; return Math.round((part / total) * 100); }
function sum(arr, key) { return arr.reduce((a, b) => a + (b[key] || 0), 0); }

// ---------- CLOUD SYNC ----------
let syncTimeout = null;
let isSyncing = false;

function triggerCloudSync() {
  if (isSyncing) return; // Cloud se aaya data wapas cloud pe mat bhejo
  if (syncTimeout) clearTimeout(syncTimeout);
  syncTimeout = setTimeout(async () => {
    if (!window.auth?.currentUser) {
      console.log('⚠️ User not logged in, skipping cloud sync');
      return;
    }
    const allData = {};
    Object.values(STORAGE_KEYS).forEach(k => {
      const raw = localStorage.getItem(k);
      if (raw !== null) {
        try { allData[k] = JSON.parse(raw); } catch(e) {}
      }
    });
    await window.saveUserData(allData);
    console.log('✅ Cloud sync done');
  }, 800);
}

// ---------- CORE ----------
function saveData(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    triggerCloudSync();
    return true;
  } catch (e) { console.error('Save error:', e); return false; }
}

function getData(key, fallback = null) {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    return JSON.parse(raw);
  } catch (e) { console.error('Get error:', e); return fallback; }
}

function removeData(key) {
  localStorage.removeItem(key);
  triggerCloudSync();
}

function clearAllData() {
  Object.values(STORAGE_KEYS).forEach(k => localStorage.removeItem(k));
  triggerCloudSync();
}

// ---------- CLOUD SYNC LISTENER (NEW DEVICE PAR DATA LAANE KE LIYE) ----------
// ---------- CLOUD SYNC LISTENER ----------
// ---------- CLOUD SYNC LISTENER (NO RELOAD) ----------
// ---------- CLOUD SYNC LISTENER (NO RELOAD) ----------
window.addEventListener('user-ready', async () => {
  console.log("🟢 user-ready: cloud se data load kar rahe hain...");

  // 1. Cloud se data load karo
  const cloudData = await window.loadUserData();

  if (cloudData && Object.keys(cloudData).length > 0) {
    isSyncing = true;
    console.log("📥 Cloud data mila, localStorage mein daal rahe hain...");
    Object.keys(cloudData).forEach(key => {
      localStorage.setItem(key, JSON.stringify(cloudData[key]));
    });
    isSyncing = false;
    console.log("✅ Cloud data loaded to localStorage");
    
    // ✅ UI refresh event bhejo
    window.dispatchEvent(new CustomEvent('data-synced'));
    
  } else {
    // Cloud empty hai — local data upload karo
    const localTopics = localStorage.getItem(STORAGE_KEYS.TOPICS);
    if (localTopics && JSON.parse(localTopics).length > 0) {
      console.log("⚠️ Cloud empty, local data upload kar rahe hain...");
      const allData = {};
      Object.values(STORAGE_KEYS).forEach(k => {
        const raw = localStorage.getItem(k);
        if (raw !== null) {
          try { allData[k] = JSON.parse(raw); } catch(e) {}
        }
      });
      await window.saveUserData(allData);
      console.log("✅ Local data cloud pe upload ho gaya!");
    }
  }

  // 2. Real-time listener lagao (dusre device se change aane par)
  window.listenUserData((newCloudData) => {
    if (!newCloudData) return;
    if (isSyncing) return;

    let changed = false;
    isSyncing = true;
    Object.keys(newCloudData).forEach(key => {
      const localRaw = localStorage.getItem(key);
      const cloudStr = JSON.stringify(newCloudData[key]);
      if (localRaw !== cloudStr) {
        localStorage.setItem(key, cloudStr);
        changed = true;
      }
    });
    isSyncing = false;

  });
});

// ---------- USER ----------
function getUser() { return getData(STORAGE_KEYS.USER, null); }
function saveUser(user) { return saveData(STORAGE_KEYS.USER, user); }
function isLoggedIn() { return !!window.auth?.currentUser; }
function logout() { removeData(STORAGE_KEYS.USER); }

// ---------- SETTINGS ----------
function getSettings() {
  return getData(STORAGE_KEYS.SETTINGS, {
    dailyGoal: 3, focusTarget: 45, breakShort: 5, breakMedium: 10, breakLong: 20
  });
}
function saveSettings(settings) { return saveData(STORAGE_KEYS.SETTINGS, settings); }

// ---------- TOPICS ----------
function getTopics() { return getData(STORAGE_KEYS.TOPICS, []); }
function getTopic(id) { return getTopics().find(t => t.id === id) || null; }
function saveTopic(topic) {
  let topics = getTopics();
  const index = topics.findIndex(t => t.id === topic.id);
  if (index >= 0) topics[index] = { ...topics[index], ...topic };
  else topics.push(topic);
  return saveData(STORAGE_KEYS.TOPICS, topics);
}
function saveAllTopics(topics) { return saveData(STORAGE_KEYS.TOPICS, topics); }
function deleteTopic(id) {
  const topics = getTopics().filter(t => t.id !== id);
  return saveData(STORAGE_KEYS.TOPICS, topics);
}
function getTopicsBySubject(subject) { return getTopics().filter(t => t.subject === subject); }
function getTopicsByStatus(status) { return getTopics().filter(t => t.status === status); }

// ---------- SESSIONS ----------
function getSessions() { return getData(STORAGE_KEYS.SESSIONS, []); }
function getSession(id) { return getSessions().find(s => s.id === id) || null; }
function saveSession(session) {
  const sessions = getSessions();
  sessions.push(session);
  return saveData(STORAGE_KEYS.SESSIONS, sessions);
}
function updateSession(id, updates) {
  const sessions = getSessions();
  const index = sessions.findIndex(s => s.id === id);
  if (index >= 0) {
    sessions[index] = { ...sessions[index], ...updates };
    return saveData(STORAGE_KEYS.SESSIONS, sessions);
  }
  return false;
}
function deleteSession(id) {
  const sessions = getSessions().filter(s => s.id !== id);
  return saveData(STORAGE_KEYS.SESSIONS, sessions);
}
function getSessionsByDate(dateStr) {
  return getSessions().filter(s => s.startTime && s.startTime.split('T')[0] === dateStr);
}
function getTodaySessions() { return getSessionsByDate(todayStr()); }
function getTotalStudyMinutes(sessions) { return sessions.reduce((acc, s) => acc + (s.totalStudy || 0), 0); }
function getTotalBreakMinutes(sessions) { return sessions.reduce((acc, s) => acc + (s.totalBreak || 0), 0); }

// ---------- STREAK ----------
function getStreak() {
  return getData(STORAGE_KEYS.STREAK, { current: 0, longest: 0, lastDate: null, history: [] });
}
function saveStreak(streak) { return saveData(STORAGE_KEYS.STREAK, streak); }
function updateStreak() {
  const today = todayStr();
  const streak = getStreak();
  if (streak.lastDate === today) return streak;
  const yesterday = addDays(today, -1);
  if (streak.lastDate === yesterday) streak.current += 1;
  else streak.current = 1;
  if (streak.current > streak.longest) streak.longest = streak.current;
  streak.lastDate = today;
  if (!streak.history.includes(today)) streak.history.push(today);
  saveStreak(streak);
  return streak;
}

// ---------- MISTAKES ----------
function getMistakes() { return getData(STORAGE_KEYS.MISTAKES, []); }
function saveMistake(mistake) {
  const mistakes = getMistakes();
  if (!mistake.id) mistake.id = generateId('mis');
  mistakes.push(mistake);
  return saveData(STORAGE_KEYS.MISTAKES, mistakes);
}
function updateMistake(id, updates) {
  const mistakes = getMistakes();
  const index = mistakes.findIndex(m => m.id === id);
  if (index >= 0) {
    mistakes[index] = { ...mistakes[index], ...updates };
    return saveData(STORAGE_KEYS.MISTAKES, mistakes);
  }
  return false;
}
function deleteMistake(id) {
  const mistakes = getMistakes().filter(m => m.id !== id);
  return saveData(STORAGE_KEYS.MISTAKES, mistakes);
}

// ---------- MOCKS ----------
function getMocks() { return getData(STORAGE_KEYS.MOCKS, []); }
function saveMock(mock) {
  const mocks = getMocks();
  if (!mock.id) mock.id = generateId('mock');
  mocks.push(mock);
  return saveData(STORAGE_KEYS.MOCKS, mocks);
}
function updateMock(id, updates) {
  const mocks = getMocks();
  const index = mocks.findIndex(m => m.id === id);
  if (index >= 0) {
    mocks[index] = { ...mocks[index], ...updates };
    return saveData(STORAGE_KEYS.MOCKS, mocks);
  }
  return false;
}
function deleteMock(id) {
  const mocks = getMocks().filter(m => m.id !== id);
  return saveData(STORAGE_KEYS.MOCKS, mocks);
}

// ---------- COMPUTED ----------
function getSyllabusProgress() {
  const topics = getTopics();
  if (!topics.length) return 0;
  const completed = topics.filter(t => t.status === 'completed').length;
  return percent(completed, topics.length);
}

// ---------- INIT ----------
function initStorage() {
  const isInit = getData(STORAGE_KEYS.INIT, false);
  if (!isInit) {
    if (!getStreak().lastDate) saveStreak({ current: 0, longest: 0, lastDate: null, history: [] });
    if (!getData(STORAGE_KEYS.SETTINGS)) saveSettings({ dailyGoal: 3, focusTarget: 45, breakShort: 5, breakMedium: 10, breakLong: 20 });
    saveData(STORAGE_KEYS.INIT, true);
    console.log('✅ Storage initialized');
  }
}
initStorage();

// ---------- FLASHCARDS ----------
function getFlashcards() { return getData(STORAGE_KEYS.FLASHCARDS, []); }
function saveFlashcard(card) {
  const cards = getFlashcards();
  if (!card.id) card.id = generateId('fc');
  cards.push(card);
  return saveData(STORAGE_KEYS.FLASHCARDS, cards);
}
function updateFlashcard(id, updates) {
  const cards = getFlashcards();
  const idx = cards.findIndex(c => c.id === id);
  if (idx >= 0) {
    cards[idx] = { ...cards[idx], ...updates };
    return saveData(STORAGE_KEYS.FLASHCARDS, cards);
  }
  return false;
}
function deleteFlashcard(id) {
  const cards = getFlashcards().filter(c => c.id !== id);
  return saveData(STORAGE_KEYS.FLASHCARDS, cards);
}
function getDueFlashcards() {
  const today = todayStr();
  return getFlashcards().filter(c => !c.nextReview || c.nextReview <= today);
}
function generateFlashcardsFromTopics() {
  const topics = getTopics();
  const existing = getFlashcards();
  const existingQuestions = new Set(existing.map(c => c.question));
  let created = 0;
  topics.forEach(topic => {
    (topic.notes || []).forEach(note => {
      if (existingQuestions.has(note)) return;
      let question = `Topic: ${topic.name}`;
      let answer = note;
      if (note.includes(':')) {
        const parts = note.split(':');
        question = parts[0].trim() + '?';
        answer = parts.slice(1).join(':').trim();
      } else if (note.includes('=')) {
        const parts = note.split('=');
        question = parts[0].trim() + ' = ?';
        answer = parts.slice(1).join('=').trim();
      } else {
        question = `What is this from ${topic.name}?`;
        answer = note;
      }
      saveFlashcard({
        id: generateId('fc'), topicId: topic.id, topicName: topic.name, subject: topic.subject,
        question, answer, ease: 2.5, interval: 1, nextReview: todayStr(),
        reviews: 0, lastReviewed: null, createdAt: todayStr(), autoGenerated: true
      });
      created++;
    });
  });
  return created;
}

// ---------- ACHIEVEMENTS ----------
function getAchievementsData() { return getData(STORAGE_KEYS.ACHIEVEMENTS, { unlocked: [], unlockedDates: {}, bonusXP: 0 }); }
function saveAchievementsData(data) { return saveData(STORAGE_KEYS.ACHIEVEMENTS, data); }
function unlockAchievement(id) {
  const data = getAchievementsData();
  if (data.unlocked.includes(id)) return false;
  data.unlocked.push(id);
  data.unlockedDates[id] = todayStr();
  data.bonusXP = (data.bonusXP || 0) + 100;
  saveAchievementsData(data);
  return true;
}
function isAchievementUnlocked(id) { return getAchievementsData().unlocked.includes(id); }

// ---------- EXAM DATE ----------
function getExamDate() { return getData(STORAGE_KEYS.EXAM_DATE, null); }
function setExamDate(dateStr) { return saveData(STORAGE_KEYS.EXAM_DATE, dateStr); }

// ---------- DAILY PLAN ----------
function getTodayPlanData() {
  const today = todayStr();
  const plans = getData(STORAGE_KEYS.DAILY_PLANS, {});
  return plans[today] || { tasks: [], date: today };
}
function saveTodayPlanData(planData) {
  const today = todayStr();
  const plans = getData(STORAGE_KEYS.DAILY_PLANS, {});
  plans[today] = { ...planData, date: today };
  return saveData(STORAGE_KEYS.DAILY_PLANS, plans);
}
function addPlanTask(task) {
  const plan = getTodayPlanData();
  if (!task.id) task.id = generateId('task');
  task.done = false;
  task.createdAt = new Date().toISOString();
  plan.tasks.push(task);
  return saveTodayPlanData(plan);
}
function updatePlanTask(taskId, updates) {
  const plan = getTodayPlanData();
  const idx = plan.tasks.findIndex(t => t.id === taskId);
  if (idx >= 0) {
    plan.tasks[idx] = { ...plan.tasks[idx], ...updates };
    return saveTodayPlanData(plan);
  }
  return false;
}
function deletePlanTask(taskId) {
  const plan = getTodayPlanData();
  plan.tasks = plan.tasks.filter(t => t.id !== taskId);
  return saveTodayPlanData(plan);
}
function clearTodayPlan() {
  const today = todayStr();
  const plans = getData(STORAGE_KEYS.DAILY_PLANS, {});
  delete plans[today];
  return saveData(STORAGE_KEYS.DAILY_PLANS, plans);
}
function copyUnfinishedFromYesterday() {
  const today = todayStr();
  const yesterday = addDays(today, -1);
  const plans = getData(STORAGE_KEYS.DAILY_PLANS, {});
  const yPlan = plans[yesterday];
  if (!yPlan || !yPlan.tasks) return 0;
  const unfinished = yPlan.tasks.filter(t => !t.done);
  if (unfinished.length === 0) return 0;
  const todayPlan = plans[today] || { tasks: [], date: today };
  unfinished.forEach(t => {
    todayPlan.tasks.push({ ...t, id: generateId('task'), done: false, copiedFrom: yesterday });
  });
  plans[today] = todayPlan;
  saveData(STORAGE_KEYS.DAILY_PLANS, plans);
  return unfinished.length;
}
// ---------- DATE-WISE PLAN HELPERS (Calendar Integration) ----------
function getPlanForDate(dateStr) {
  const plans = getData(STORAGE_KEYS.DAILY_PLANS, {});
  return plans[dateStr] || { tasks: [], date: dateStr };
}

function savePlanForDate(dateStr, planData) {
  const plans = getData(STORAGE_KEYS.DAILY_PLANS, {});
  plans[dateStr] = { ...planData, date: dateStr };
  return saveData(STORAGE_KEYS.DAILY_PLANS, plans);
}

function addPlanTaskForDate(dateStr, task) {
  const plan = getPlanForDate(dateStr);
  if (!task.id) task.id = generateId('task');
  task.done = false;
  task.createdAt = new Date().toISOString();
  plan.tasks.push(task);
  return savePlanForDate(dateStr, plan);
}

function updatePlanTaskForDate(dateStr, taskId, updates) {
  const plan = getPlanForDate(dateStr);
  const idx = plan.tasks.findIndex(t => t.id === taskId);
  if (idx >= 0) {
    plan.tasks[idx] = { ...plan.tasks[idx], ...updates };
    return savePlanForDate(dateStr, plan);
  }
  return false;
}

function deletePlanTaskForDate(dateStr, taskId) {
  const plan = getPlanForDate(dateStr);
  plan.tasks = plan.tasks.filter(t => t.id !== taskId);
  return savePlanForDate(dateStr, plan);
}

// ---------- DAY NOTES (Calendar) ----------
function getDayNote(dateStr) {
  const notes = getData('rrb_day_notes', {});
  return notes[dateStr] || '';
}

function saveDayNote(dateStr, text) {
  const notes = getData('rrb_day_notes', {});
  if (text && text.trim()) {
    notes[dateStr] = text.trim();
  } else {
    delete notes[dateStr];
  }
  return saveData('rrb_day_notes', notes);
}

function hasDayNote(dateStr) {
  const notes = getData('rrb_day_notes', {});
  return !!(notes[dateStr] && notes[dateStr].trim());
}

function getAllDayNotes() {
  return getData('rrb_day_notes', {});
}

function getPlanHistory(days = 7) {
  const plans = getData(STORAGE_KEYS.DAILY_PLANS, {});
  const history = [];
  for (let i = days - 1; i >= 0; i--) {
    const date = addDays(todayStr(), -i);
    const plan = plans[date];
    if (plan && plan.tasks) {
      const total = plan.tasks.length;
      const done = plan.tasks.filter(t => t.done).length;
      const plannedMin = plan.tasks.reduce((a, t) => a + (t.duration || 0), 0);
      const doneMin = plan.tasks.filter(t => t.done).reduce((a, t) => a + (t.duration || 0), 0);
      history.push({ date, total, done, plannedMin, doneMin });
    }
  }
  return history;
}

// ---------- PLAN TEMPLATES ----------
function getPlanTemplates() { return getData(STORAGE_KEYS.PLAN_TEMPLATES, []); }
function savePlanTemplate(template) {
  const templates = getPlanTemplates();
  if (!template.id) template.id = generateId('tpl');
  template.createdAt = new Date().toISOString();
  templates.push(template);
  return saveData(STORAGE_KEYS.PLAN_TEMPLATES, templates);
}
function deletePlanTemplate(id) {
  const templates = getPlanTemplates().filter(t => t.id !== id);
  return saveData(STORAGE_KEYS.PLAN_TEMPLATES, templates);
}
function applyPlanTemplate(templateId) {
  const templates = getPlanTemplates();
  const tpl = templates.find(t => t.id === templateId);
  if (!tpl) return 0;
  const plan = getTodayPlanData();
  let added = 0;
  tpl.tasks.forEach(t => {
    plan.tasks.push({ ...t, id: generateId('task'), done: false, createdAt: new Date().toISOString() });
    added++;
  });
  saveTodayPlanData(plan);
  return added;
}

// ---------- SUBTOPICS ----------
function getSubtopics(topicId) {
  const topic = getTopic(topicId);
  return topic?.subtopics || [];
}
function addSubtopic(topicId, name) {
  const topic = getTopic(topicId);
  if (!topic) return null;
  if (!topic.subtopics) topic.subtopics = [];
  const subtopic = { id: generateId('sub'), name: name.trim(), notes: [], formulas: [], questions: { attempted: 0, correct: 0 }, createdAt: todayStr() };
  topic.subtopics.push(subtopic);
  saveTopic(topic);
  return subtopic;
}
function updateSubtopic(topicId, subtopicId, updates) {
  const topic = getTopic(topicId);
  if (!topic || !topic.subtopics) return false;
  const idx = topic.subtopics.findIndex(s => s.id === subtopicId);
  if (idx < 0) return false;
  topic.subtopics[idx] = { ...topic.subtopics[idx], ...updates };
  saveTopic(topic);
  return true;
}
function deleteSubtopic(topicId, subtopicId) {
  const topic = getTopic(topicId);
  if (!topic || !topic.subtopics) return false;
  topic.subtopics = topic.subtopics.filter(s => s.id !== subtopicId);
  saveTopic(topic);
  return true;
}
function addSubtopicNote(topicId, subtopicId, note) {
  const topic = getTopic(topicId);
  if (!topic) return false;
  const sub = (topic.subtopics || []).find(s => s.id === subtopicId);
  if (!sub) return false;
  if (!sub.notes) sub.notes = [];
  sub.notes.push(note.trim());
  saveTopic(topic);
  return true;
}
function deleteSubtopicNote(topicId, subtopicId, noteIdx) {
  const topic = getTopic(topicId);
  if (!topic) return false;
  const sub = (topic.subtopics || []).find(s => s.id === subtopicId);
  if (!sub || !sub.notes) return false;
  sub.notes.splice(noteIdx, 1);
  saveTopic(topic);
  return true;
}
function addSubtopicFormula(topicId, subtopicId, formula) {
  const topic = getTopic(topicId);
  if (!topic) return false;
  const sub = (topic.subtopics || []).find(s => s.id === subtopicId);
  if (!sub) return false;
  if (!sub.formulas) sub.formulas = [];
  sub.formulas.push(formula.trim());
  saveTopic(topic);
  return true;
}
function deleteSubtopicFormula(topicId, subtopicId, formulaIdx) {
  const topic = getTopic(topicId);
  if (!topic) return false;
  const sub = (topic.subtopics || []).find(s => s.id === subtopicId);
  if (!sub || !sub.formulas) return false;
  sub.formulas.splice(formulaIdx, 1);
  saveTopic(topic);
  return true;
}
function updateSubtopicQuestions(topicId, subtopicId, attempted, correct) {
  const topic = getTopic(topicId);
  if (!topic) return false;
  const sub = (topic.subtopics || []).find(s => s.id === subtopicId);
  if (!sub) return false;
  sub.questions = { attempted, correct };
  saveTopic(topic);
  return true;
}
function updateTopicQuestionsFromSubtopics(topicId) {
  const topic = getTopic(topicId);
  if (!topic) return false;
  const subtopics = topic.subtopics || [];
  if (subtopics.length === 0) return false;
  let totalQ = 0, totalAttempted = 0, totalCorrect = 0;
  subtopics.forEach(s => {
    totalQ += s.questions?.total || 0;
    totalAttempted += s.questions?.attempted || 0;
    totalCorrect += s.questions?.correct || 0;
  });
  topic.questions = { total: totalQ, attempted: totalAttempted, correct: totalCorrect };
  saveTopic(topic);
  return true;
}

// ---------- REVISION & OTHERS ----------
function getSubtopicMistakes(topicId, subtopicId) {
  return getMistakes().filter(m => m.topicId === topicId && m.subtopicId === subtopicId);
}
function getSubtopicMistakeCount(topicId, subtopicId) {
  return getSubtopicMistakes(topicId, subtopicId).length;
}
function applyTemplateToTopic(topicId, template) {
  const topic = getTopic(topicId);
  if (!topic) return 0;
  if (!topic.subtopics) topic.subtopics = [];
  let added = 0;
  const existingNames = topic.subtopics.map(s => s.name.toLowerCase());
  template.subtopics.forEach(name => {
    if (existingNames.includes(name.toLowerCase())) return;
    topic.subtopics.push({ id: generateId('sub'), name: name, notes: [], formulas: [], questions: { attempted: 0, correct: 0 }, createdAt: todayStr() });
    added++;
  });
  saveTopic(topic);
  return added;
}
function getWeakSubtopics(threshold = 60) {
  const topics = getTopics();
  const weak = [];
  topics.forEach(topic => {
    (topic.subtopics || []).forEach(sub => {
      const q = sub.questions || { attempted: 0, correct: 0 };
      if (q.attempted >= 5) {
        const acc = Math.round((q.correct / q.attempted) * 100);
        if (acc < threshold) {
          weak.push({ topicId: topic.id, topicName: topic.name, subtopicId: sub.id, subtopicName: sub.name, accuracy: acc, attempted: q.attempted, correct: q.correct });
        }
      }
    });
  });
  return weak.sort((a, b) => a.accuracy - b.accuracy);
}
function addTimeToTask(taskId, minutes) {
  const plan = getTodayPlanData();
  const task = (plan.tasks || []).find(t => t.id === taskId);
  if (!task) return false;
  task.doneMinutes = (task.doneMinutes || 0) + minutes;
  if (task.duration > 0 && task.doneMinutes >= task.duration) task.done = true;
  return saveTodayPlanData(plan);
}
function getTaskById(taskId) {
  const plan = getTodayPlanData();
  return (plan.tasks || []).find(t => t.id === taskId) || null;
}
function getTaskProgress(taskId) {
  const task = getTaskById(taskId);
  if (!task) return null;
  const done = task.doneMinutes || 0;
  const target = task.duration || 0;
  const remaining = Math.max(0, target - done);
  const pct = target > 0 ? Math.min(100, Math.round((done / target) * 100)) : 0;
  return { task, doneMinutes: done, targetMinutes: target, remainingMinutes: remaining, pct, isComplete: target > 0 && done >= target, isOverrun: target > 0 && done > target };
}
function getRecentSessions(limit = 5) {
  return getSessions().slice().sort((a, b) => (b.startTime || '').localeCompare(a.startTime || '')).slice(0, limit);
}
function getSessionsByTaskType(type) { return getSessions().filter(s => s.taskType === type); }
function saveSessionWithTask(session, taskId, taskType) {
  session.taskId = taskId || null;
  session.taskType = taskType || 'study';
  return saveSession(session);
}
function getTimeByTaskType(days = 7) {
  const cutoff = addDays(todayStr(), -days);
  const sessions = getSessions().filter(s => {
    const d = s.startTime?.split('T')[0];
    return d && d >= cutoff;
  });
  const result = { study: 0, revision: 0, practice: 0, custom: 0 };
  sessions.forEach(s => {
    const type = s.taskType || 'study';
    if (result[type] !== undefined) result[type] += s.totalStudy || 0;
    else result.custom += s.totalStudy || 0;
  });
  return result;
}
function getTopTasksByTime(days = 7, limit = 5) {
  const cutoff = addDays(todayStr(), -days);
  const sessions = getSessions().filter(s => {
    const d = s.startTime?.split('T')[0];
    return d && d >= cutoff;
  });
  const byTopic = {};
  sessions.forEach(s => {
    const key = s.topic || s.subject || 'Other';
    if (!byTopic[key]) byTopic[key] = 0;
    byTopic[key] += s.totalStudy || 0;
  });
  return Object.keys(byTopic).map(name => ({ name, minutes: byTopic[name] })).sort((a, b) => b.minutes - a.minutes).slice(0, limit);
}
function getSubtopicRevision(topicId, subtopicId) {
  const topic = getTopic(topicId);
  if (!topic) return null;
  const sub = (topic.subtopics || []).find(s => s.id === subtopicId);
  if (!sub) return null;
  return sub.revision || { count: 0, lastDate: null, status: null, nextDate: null, history: [] };
}
function markSubtopicRevised(topicId, subtopicId) {
  const topic = getTopic(topicId);
  if (!topic) return null;
  const sub = (topic.subtopics || []).find(s => s.id === subtopicId);
  if (!sub) return null;
  if (!sub.revision) sub.revision = { count: 0, lastDate: null, status: null, nextDate: null, history: [] };
  const today = todayStr();
  const gap = sub.revision.lastDate ? daysBetween(sub.revision.lastDate, today) : 0;
  sub.revision.count = (sub.revision.count || 0) + 1;
  sub.revision.lastDate = today;
  if (!sub.revision.history) sub.revision.history = [];
  sub.revision.history.push({ date: today, gap: gap });
  const intervals = [1, 3, 7, 15, 30, 60];
  const idx = Math.min(sub.revision.count - 1, intervals.length - 1);
  sub.revision.nextDate = addDays(today, intervals[idx]);
  saveTopic(topic);
  return sub.revision;
}
function getAllSubtopicsWithRevision() {
  const topics = getTopics();
  const today = todayStr();
  const list = [];
  topics.forEach(topic => {
    (topic.subtopics || []).forEach(sub => {
      const rev = sub.revision || { count: 0, lastDate: null, status: null, nextDate: null };
      const daysSinceLast = rev.lastDate ? daysBetween(rev.lastDate, today) : null;
      const isOverdue = rev.nextDate && rev.nextDate < today;
      const isDueToday = rev.nextDate && rev.nextDate === today;
      const isUpcoming = rev.nextDate && rev.nextDate > today;
      const isMastered = rev.count >= 3 && rev.status === 'confident';
      list.push({ topicId: topic.id, topicName: topic.name, subject: topic.subject, subtopicId: sub.id, subtopicName: sub.name, revision: rev, daysSinceLast, isOverdue, isDueToday, isUpcoming, isMastered, hasRevision: rev.count > 0 });
    });
  });
  return list;
}
function getRevisionStats() {
  const list = getAllSubtopicsWithRevision();
  const stats = { total: 0, dueToday: 0, overdue: 0, confident: 0, doubtful: 0, confused: 0, mastered: 0, notRevised: 0 };
  list.forEach(item => {
    if (item.hasRevision) stats.total++;
    if (item.isOverdue) stats.overdue++;
    if (item.isDueToday) stats.dueToday++;
    if (item.revision.status === 'confident') stats.confident++;
    if (item.revision.status === 'doubtful') stats.doubtful++;
    if (item.revision.status === 'confused') stats.confused++;
    if (item.isMastered) stats.mastered++;
    if (!item.hasRevision && item.topicId) stats.notRevised++;
  });
  return stats;
}
function getRevisionPriorityScore(item) {
  let score = 0;
  if (item.isOverdue) {
    const daysOverdue = item.revision.nextDate ? daysBetween(item.revision.nextDate, todayStr()) : 1;
    score += 50 + (daysOverdue * 5);
  }
  if (item.isDueToday) score += 30;
  if (item.revision.status === 'confused') score += 25;
  if (item.revision.status === 'doubtful') score += 15;
  if (!item.hasRevision) score += 20;
  score += Math.max(0, 5 - (item.revision.count || 0)) * 3;
  return score;
}
function updateSubtopicRevisionStatus(topicId, subtopicId, status) {
  const topic = getTopic(topicId);
  if (!topic) return false;
  const sub = (topic.subtopics || []).find(s => s.id === subtopicId);
  if (!sub) return false;
  if (!sub.revision) sub.revision = { count: 0, lastDate: null, status: null, nextDate: null, history: [] };
  sub.revision.status = status;
  saveTopic(topic);
  return true;
}
function getRevisionBySubject() {
  const topics = getTopics();
  const subjects = {};
  const today = todayStr();
  topics.forEach(topic => {
    const subject = topic.subject;
    if (!subjects[subject]) {
      subjects[subject] = { name: subject, icon: getSubjectIcon(subject), totalSubtopics: 0, revisedSubtopics: 0, dueSubtopics: 0, overdueSubtopics: 0, totalRevisions: 0, confidenceCounts: { confident: 0, doubtful: 0, confused: 0 } };
    }
    const s = subjects[subject];
    (topic.subtopics || []).forEach(sub => {
      s.totalSubtopics++;
      const rev = sub.revision || { count: 0 };
      if (rev.count > 0) { s.revisedSubtopics++; s.totalRevisions += rev.count; }
      if (rev.nextDate) {
        if (rev.nextDate < today) s.overdueSubtopics++;
        else if (rev.nextDate === today) s.dueSubtopics++;
      }
      if (rev.status && s.confidenceCounts[rev.status] !== undefined) s.confidenceCounts[rev.status]++;
    });
  });
  Object.values(subjects).forEach(s => {
    s.completionPct = s.totalSubtopics > 0 ? Math.round((s.revisedSubtopics / s.totalSubtopics) * 100) : 0;
    const c = s.confidenceCounts;
    if (c.confident >= c.doubtful && c.confident >= c.confused && c.confident > 0) s.avgConfidence = 'confident';
    else if (c.doubtful >= c.confused && c.doubtful > 0) s.avgConfidence = 'doubtful';
    else if (c.confused > 0) s.avgConfidence = 'confused';
    else s.avgConfidence = 'none';
  });
  return subjects;
}
function getRevisionStreak() {
  const sessions = getSessions();
  const today = todayStr();
  let streak = 0;
  const revisionDates = new Set();
  sessions.forEach(s => { const d = s.startTime?.split('T')[0]; if (d) revisionDates.add(d); });
  getTopics().forEach(t => { (t.subtopics || []).forEach(sub => { (sub.revision?.history || []).forEach(h => { if (h.date) revisionDates.add(h.date); }); }); });
  let checkDate = today;
  while (revisionDates.has(checkDate)) { streak++; checkDate = addDays(checkDate, -1); }
  return streak;
}
function getRevisionHistory(topicId, subtopicId) {
  const topic = getTopic(topicId);
  if (!topic) return [];
  const sub = (topic.subtopics || []).find(s => s.id === subtopicId);
  return sub?.revision?.history || [];
}
function bulkMarkRevised(items) {
  let count = 0;
  items.forEach(({ topicId, subtopicId }) => { const result = markSubtopicRevised(topicId, subtopicId); if (result) count++; });
  return count;
}
function getSubjectIcon(subject) {
  const icons = { 'Mathematics': '📐', 'Reasoning': '🧩', 'General Awareness': '🌍' };
  return icons[subject] || '📚';
}


// ✅ Make all functions globally accessible
window.getData = getData;
window.saveData = saveData;
window.removeData = removeData;
window.clearAllData = clearAllData;
window.getUser = getUser;
window.saveUser = saveUser;
window.isLoggedIn = isLoggedIn;
window.logout = logout;
window.getSettings = getSettings;
window.saveSettings = saveSettings;
window.getTopics = getTopics;
window.getTopic = getTopic;
window.saveTopic = saveTopic;
window.saveAllTopics = saveAllTopics;
window.deleteTopic = deleteTopic;
window.getTopicsBySubject = getTopicsBySubject;
window.getTopicsByStatus = getTopicsByStatus;
window.getSessions = getSessions;
window.getSession = getSession;
window.saveSession = saveSession;
window.updateSession = updateSession;
window.deleteSession = deleteSession;
window.getSessionsByDate = getSessionsByDate;
window.getTodaySessions = getTodaySessions;
window.getTotalStudyMinutes = getTotalStudyMinutes;
window.getTotalBreakMinutes = getTotalBreakMinutes;
window.getStreak = getStreak;
window.saveStreak = saveStreak;
window.updateStreak = updateStreak;
window.getMistakes = getMistakes;
window.saveMistake = saveMistake;
window.updateMistake = updateMistake;
window.deleteMistake = deleteMistake;
window.getMocks = getMocks;
window.saveMock = saveMock;
window.updateMock = updateMock;
window.deleteMock = deleteMock;
window.getSyllabusProgress = getSyllabusProgress;
window.getFlashcards = getFlashcards;
window.saveFlashcard = saveFlashcard;
window.updateFlashcard = updateFlashcard;
window.deleteFlashcard = deleteFlashcard;
window.getDueFlashcards = getDueFlashcards;
window.generateFlashcardsFromTopics = generateFlashcardsFromTopics;
window.getAchievementsData = getAchievementsData;
window.saveAchievementsData = saveAchievementsData;
window.unlockAchievement = unlockAchievement;
window.isAchievementUnlocked = isAchievementUnlocked;
window.getExamDate = getExamDate;
window.setExamDate = setExamDate;
window.getTodayPlanData = getTodayPlanData;
window.saveTodayPlanData = saveTodayPlanData;
window.addPlanTask = addPlanTask;
window.updatePlanTask = updatePlanTask;
window.deletePlanTask = deletePlanTask;
window.clearTodayPlan = clearTodayPlan;
window.copyUnfinishedFromYesterday = copyUnfinishedFromYesterday;
window.getPlanHistory = getPlanHistory;
window.getPlanTemplates = getPlanTemplates;
window.savePlanTemplate = savePlanTemplate;
window.deletePlanTemplate = deletePlanTemplate;
window.applyPlanTemplate = applyPlanTemplate;
window.getSubtopics = getSubtopics;
window.addSubtopic = addSubtopic;
window.updateSubtopic = updateSubtopic;
window.deleteSubtopic = deleteSubtopic;
window.addSubtopicNote = addSubtopicNote;
window.deleteSubtopicNote = deleteSubtopicNote;
window.addSubtopicFormula = addSubtopicFormula;
window.deleteSubtopicFormula = deleteSubtopicFormula;
window.updateSubtopicQuestions = updateSubtopicQuestions;
window.updateTopicQuestionsFromSubtopics = updateTopicQuestionsFromSubtopics;
window.getSubtopicMistakes = getSubtopicMistakes;
window.getSubtopicMistakeCount = getSubtopicMistakeCount;
window.applyTemplateToTopic = applyTemplateToTopic;
window.getWeakSubtopics = getWeakSubtopics;
window.addTimeToTask = addTimeToTask;
window.getTaskById = getTaskById;
window.getTaskProgress = getTaskProgress;
window.getRecentSessions = getRecentSessions;
window.getSessionsByTaskType = getSessionsByTaskType;
window.saveSessionWithTask = saveSessionWithTask;
window.getTimeByTaskType = getTimeByTaskType;
window.getTopTasksByTime = getTopTasksByTime;
window.getSubtopicRevision = getSubtopicRevision;
window.markSubtopicRevised = markSubtopicRevised;
window.getAllSubtopicsWithRevision = getAllSubtopicsWithRevision;
window.getRevisionStats = getRevisionStats;
window.getRevisionPriorityScore = getRevisionPriorityScore;
window.updateSubtopicRevisionStatus = updateSubtopicRevisionStatus;
window.getRevisionBySubject = getRevisionBySubject;
window.getRevisionStreak = getRevisionStreak;
window.getRevisionHistory = getRevisionHistory;
window.bulkMarkRevised = bulkMarkRevised;
window.getSubjectIcon = getSubjectIcon;
window.todayStr = todayStr;
window.addDays = addDays;
window.daysBetween = daysBetween;
window.generateId = generateId;
window.percent = percent;
window.sum = sum;
window.getPlanForDate = getPlanForDate;
window.savePlanForDate = savePlanForDate;
window.addPlanTaskForDate = addPlanTaskForDate;
window.updatePlanTaskForDate = updatePlanTaskForDate;
window.deletePlanTaskForDate = deletePlanTaskForDate;
window.getDayNote = getDayNote;
window.saveDayNote = saveDayNote;
window.hasDayNote = hasDayNote;
window.getAllDayNotes = getAllDayNotes;