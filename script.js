const STORAGE_KEY = "exam_study_planner_data_v1";

function getTodayString(offsetDays) {
  const d = new Date();
  d.setDate(d.getDate() + (offsetDays || 0));
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return year + "-" + month + "-" + day;
}

function formatHoursText(minutes) {
  if (minutes <= 0) return "";
  if (minutes < 60) return minutes + "분";
  const hrs = Math.round((minutes / 60) * 10) / 10;
  return hrs + "시간";
}

const defaultState = {
  examDate: getTodayString(7),
  theme: "light",
  subjectStudySeconds: {},
  plans: [
    {
      id: 1,
      subject: "수학",
      content: "나머지정리 및 다항식 오답노트 복습",
      date: getTodayString(0),
      minutes: 60,
      priority: "high",
      done: false
    },
    {
      id: 2,
      subject: "영어",
      content: "시험 범위 핵심 어휘 암기 및 지문 독해",
      date: getTodayString(1),
      minutes: 45,
      priority: "medium",
      done: false
    },
    {
      id: 3,
      subject: "국어",
      content: "현대시·고전시가 표현법 정리",
      date: getTodayString(2),
      minutes: 40,
      priority: "low",
      done: true
    }
  ]
};

let state = loadState();
let currentStatusFilter = "all";
let currentPriorityFilter = "all";
let currentSort = "date";
let selectedDateFilter = "";

const nowDate = new Date();
let calYear = nowDate.getFullYear();
let calMonth = nowDate.getMonth();

let selectedTimerSubject = "";
let sessionSeconds = 0;
let timerId = null;
let toastTimer = null;

const themeToggleBtn = document.getElementById("themeToggleBtn");
const exportBtn = document.getElementById("exportBtn");
const importBtn = document.getElementById("importBtn");
const importFileInput = document.getElementById("importFileInput");

const examDateInput = document.getElementById("examDateInput");
const examDateLabel = document.getElementById("examDateLabel");
const ddayDisplay = document.getElementById("ddayDisplay");
const ddayCheer = document.getElementById("ddayCheer");

const planCountLabel = document.getElementById("planCountLabel");
const progressPercent = document.getElementById("progressPercent");
const progressFill = document.getElementById("progressFill");
const totalGoalLabel = document.getElementById("totalGoalLabel");

const timerSubjectSelect = document.getElementById("timerSubjectSelect");
const timerDisplay = document.getElementById("timerDisplay");
const timerStatus = document.getElementById("timerStatus");
const timerStartBtn = document.getElementById("timerStartBtn");
const timerPauseBtn = document.getElementById("timerPauseBtn");
const timerEndBtn = document.getElementById("timerEndBtn");
const studyLogLabel = document.getElementById("studyLogLabel");
const subjectStudyLog = document.getElementById("subjectStudyLog");

const planForm = document.getElementById("planForm");
const subjectInput = document.getElementById("subjectInput");
const contentInput = document.getElementById("contentInput");
const dateInput = document.getElementById("dateInput");
const minutesInput = document.getElementById("minutesInput");
const prioritySelect = document.getElementById("prioritySelect");

const statusFilterGroup = document.getElementById("statusFilterGroup");
const priorityFilter = document.getElementById("priorityFilter");
const sortSelect = document.getElementById("sortSelect");
const dateFilterBanner = document.getElementById("dateFilterBanner");
const dateFilterText = document.getElementById("dateFilterText");
const clearDateFilterBtn = document.getElementById("clearDateFilterBtn");
const planList = document.getElementById("planList");
const subjectSummary = document.getElementById("subjectSummary");

const prevMonthBtn = document.getElementById("prevMonthBtn");
const nextMonthBtn = document.getElementById("nextMonthBtn");
const calendarMonthLabel = document.getElementById("calendarMonthLabel");
const monthStudySummary = document.getElementById("monthStudySummary");
const calendarGrid = document.getElementById("calendarGrid");

const toast = document.getElementById("toast");

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return JSON.parse(JSON.stringify(defaultState));
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.plans)) {
      return JSON.parse(JSON.stringify(defaultState));
    }
    return {
      examDate: parsed.examDate || getTodayString(7),
      theme: parsed.theme === "dark" ? "dark" : "light",
      subjectStudySeconds: (parsed.subjectStudySeconds && typeof parsed.subjectStudySeconds === "object") ? parsed.subjectStudySeconds : {},
      plans: parsed.plans
    };
  } catch (e) {
    return JSON.parse(JSON.stringify(defaultState));
  }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
  }
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(function () {
    toast.classList.remove("show");
  }, 2200);
}

function applyTheme() {
  if (state.theme === "dark") {
    document.documentElement.setAttribute("data-theme", "dark");
    themeToggleBtn.textContent = "라이트 모드";
  } else {
    document.documentElement.removeAttribute("data-theme");
    themeToggleBtn.textContent = "다크 모드";
  }
}

function renderDday() {
  examDateInput.value = state.examDate;
  examDateLabel.textContent = state.examDate;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(state.examDate + "T00:00:00");

  if (isNaN(target.getTime())) {
    ddayDisplay.textContent = "날짜 선택";
    ddayCheer.textContent = "시험 날짜를 선택해 주세요.";
    return;
  }

  const diffMs = target.getTime() - today.getTime();
  const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays > 0) {
    ddayDisplay.textContent = "D-" + diffDays;
    ddayCheer.textContent = diffDays <= 3 ? "핵심 개념과 기출 오답 위주로 정리할 시기입니다." : "계획한 분량을 매일 꾸준히 소화해 보세요.";
  } else if (diffDays === 0) {
    ddayDisplay.textContent = "D-DAY";
    ddayCheer.textContent = "시험 당일입니다. 차분하게 마무리하세요.";
  } else {
    ddayDisplay.textContent = "D+" + Math.abs(diffDays);
    ddayCheer.textContent = "시험 기간이 종료되었습니다.";
  }
}

function renderProgress() {
  const total = state.plans.length;
  let doneCount = 0;
  let totalMinutes = 0;

  for (let i = 0; i < state.plans.length; i++) {
    if (state.plans[i].done) doneCount++;
    totalMinutes += Number(state.plans[i].minutes) || 0;
  }

  const percent = total === 0 ? 0 : Math.round((doneCount / total) * 100);
  planCountLabel.textContent = doneCount + " / " + total + " 완료";
  progressPercent.textContent = percent + "%";
  progressFill.style.width = percent + "%";
  totalGoalLabel.textContent = "총 목표 시간: " + totalMinutes + "분";
}

function formatHMS(totalSec) {
  const hrs = String(Math.floor(totalSec / 3600)).padStart(2, "0");
  const mins = String(Math.floor((totalSec % 3600) / 60)).padStart(2, "0");
  const secs = String(totalSec % 60).padStart(2, "0");
  return hrs + ":" + mins + ":" + secs;
}

function formatKoreanDuration(totalSec) {
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hrs > 0) return hrs + "시간 " + mins + "분 " + secs + "초";
  return mins + "분 " + secs + "초";
}

function getTimerSubjects() {
  const list = [];
  for (let i = 0; i < state.plans.length; i++) {
    const s = state.plans[i].subject;
    if (s && list.indexOf(s) === -1) list.push(s);
  }
  const loggedKeys = Object.keys(state.subjectStudySeconds || {});
  for (let i = 0; i < loggedKeys.length; i++) {
    if (loggedKeys[i] && list.indexOf(loggedKeys[i]) === -1) list.push(loggedKeys[i]);
  }
  if (list.length === 0) list.push("자율 학습");
  return list;
}

function renderTimerSubjects() {
  const subjects = getTimerSubjects();
  if (!selectedTimerSubject || subjects.indexOf(selectedTimerSubject) === -1) {
    selectedTimerSubject = subjects[0];
  }
  let html = "";
  for (let i = 0; i < subjects.length; i++) {
    const s = subjects[i];
    const sel = s === selectedTimerSubject ? " selected" : "";
    html += '<option value="' + escapeHtml(s) + '"' + sel + '>' + escapeHtml(s) + '</option>';
  }
  timerSubjectSelect.innerHTML = html;
}

function renderTimer() {
  renderTimerSubjects();
  timerDisplay.textContent = formatHMS(sessionSeconds);

  let totalSec = 0;
  const keys = Object.keys(state.subjectStudySeconds || {});
  let logHtml = "";
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    const sec = Number(state.subjectStudySeconds[k]) || 0;
    if (sec > 0) {
      totalSec += sec;
      logHtml += '<span class="timer-log-chip">' + escapeHtml(k) + ' · ' + formatKoreanDuration(sec) + '</span>';
    }
  }
  studyLogLabel.textContent = "총 누적 공부 시간: " + formatKoreanDuration(totalSec);
  subjectStudyLog.innerHTML = logHtml;
}

function getPriorityLabel(priority) {
  if (priority === "high") return "높음";
  if (priority === "medium") return "보통";
  return "낮음";
}

function getPriorityRank(priority) {
  if (priority === "high") return 1;
  if (priority === "medium") return 2;
  return 3;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderPlans() {
  if (selectedDateFilter) {
    dateFilterBanner.classList.add("visible");
    dateFilterText.textContent = "선택한 날짜(" + selectedDateFilter + ")의 공부 계획만 표시 중입니다.";
  } else {
    dateFilterBanner.classList.remove("visible");
  }

  let filtered = state.plans.filter(function (plan) {
    if (selectedDateFilter && plan.date !== selectedDateFilter) return false;
    if (currentStatusFilter === "active" && plan.done) return false;
    if (currentStatusFilter === "done" && !plan.done) return false;
    if (currentPriorityFilter !== "all" && plan.priority !== currentPriorityFilter) return false;
    return true;
  });

  filtered.sort(function (a, b) {
    if (currentSort === "priority") {
      const rankDiff = getPriorityRank(a.priority) - getPriorityRank(b.priority);
      if (rankDiff !== 0) return rankDiff;
    }
    return String(a.date).localeCompare(String(b.date));
  });

  if (filtered.length === 0) {
    planList.innerHTML = '<div class="empty-state">표시할 공부 계획이 없습니다. 왼쪽 폼에서 새 계획을 추가하세요.</div>';
  } else {
    let html = "";
    for (let i = 0; i < filtered.length; i++) {
      const item = filtered[i];
      const doneClass = item.done ? " done" : "";
      const checkedAttr = item.done ? " checked" : "";
      const dotClass = "dot-" + item.priority;

      html +=
        '<div class="plan-item' + doneClass + '" data-id="' + item.id + '">' +
          '<div class="plan-left">' +
            '<input type="checkbox" class="plan-check" data-action="toggle" data-id="' + item.id + '"' + checkedAttr + ' aria-label="완료 표시" />' +
            '<div class="plan-info">' +
              '<div class="plan-header-row">' +
                '<span class="subject-tag">' + escapeHtml(item.subject) + '</span>' +
                '<span class="priority-indicator"><span class="priority-dot ' + dotClass + '"></span>' + getPriorityLabel(item.priority) + '</span>' +
              '</div>' +
              '<div class="plan-content">' + escapeHtml(item.content) + '</div>' +
              '<div class="plan-meta">' + escapeHtml(item.date) + ' · 목표 ' + item.minutes + '분</div>' +
            '</div>' +
          '</div>' +
          '<button type="button" class="btn btn-danger" data-action="delete" data-id="' + item.id + '">삭제</button>' +
        '</div>';
    }
    planList.innerHTML = html;
  }

  const subjectMap = {};
  for (let i = 0; i < state.plans.length; i++) {
    const p = state.plans[i];
    if (!subjectMap[p.subject]) subjectMap[p.subject] = 0;
    subjectMap[p.subject] += Number(p.minutes) || 0;
  }

  const subjects = Object.keys(subjectMap);
  if (subjects.length === 0) {
    subjectSummary.innerHTML = "";
  } else {
    let summaryHtml = "";
    for (let i = 0; i < subjects.length; i++) {
      const name = subjects[i];
      summaryHtml += '<span class="subject-chip">' + escapeHtml(name) + ' · ' + subjectMap[name] + '분</span>';
    }
    subjectSummary.innerHTML = summaryHtml;
  }
}

function renderCalendar() {
  const monthStr = String(calMonth + 1).padStart(2, "0");
  calendarMonthLabel.textContent = calYear + "년 " + (calMonth + 1) + "월";

  const dailyTotal = {};
  const dailyDone = {};
  let monthPlanMin = 0;
  let monthDoneMin = 0;
  const monthPrefix = calYear + "-" + monthStr + "-";

  for (let i = 0; i < state.plans.length; i++) {
    const p = state.plans[i];
    const m = Number(p.minutes) || 0;
    if (!dailyTotal[p.date]) dailyTotal[p.date] = 0;
    if (!dailyDone[p.date]) dailyDone[p.date] = 0;
    dailyTotal[p.date] += m;
    if (p.done) dailyDone[p.date] += m;

    if (String(p.date).indexOf(monthPrefix) === 0) {
      monthPlanMin += m;
      if (p.done) monthDoneMin += m;
    }
  }

  const planHrs = (monthPlanMin / 60).toFixed(1);
  const doneHrs = (monthDoneMin / 60).toFixed(1);
  monthStudySummary.textContent = "이번 달 계획 " + planHrs + "시간 · 완료 " + doneHrs + "시간";

  const firstDay = new Date(calYear, calMonth, 1).getDay();
  const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
  const todayStr = getTodayString(0);

  let html = "";
  for (let i = 0; i < firstDay; i++) {
    html += '<div class="cal-cell empty"></div>';
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const dayStr = String(day).padStart(2, "0");
    const fullDate = calYear + "-" + monthStr + "-" + dayStr;
    const totalMin = dailyTotal[fullDate] || 0;
    const doneMin = dailyDone[fullDate] || 0;

    let classes = "cal-cell";
    if (totalMin >= 120) classes += " lvl-3";
    else if (totalMin >= 60) classes += " lvl-2";
    else if (totalMin > 0) classes += " lvl-1";

    if (fullDate === todayStr) classes += " today";
    if (fullDate === selectedDateFilter) classes += " selected";

    const hoursText = totalMin > 0 ? formatHoursText(totalMin) : "";
    const subText = totalMin > 0 ? ("완료 " + formatHoursText(doneMin || 0).replace(/^$/, "0분")) : "";

    html +=
      '<div class="' + classes + '" data-cal-date="' + fullDate + '">' +
        '<div class="cal-day-top">' +
          '<span>' + day + '</span>' +
          (fullDate === todayStr ? '<span class="cal-today-dot">오늘</span>' : '') +
        '</div>' +
        '<div>' +
          (hoursText ? '<div class="cal-hours">' + hoursText + '</div>' : '') +
          (subText ? '<div class="cal-sub">' + subText + '</div>' : '') +
        '</div>' +
      '</div>';
  }

  calendarGrid.innerHTML = html;
}

function renderAll() {
  applyTheme();
  renderDday();
  renderProgress();
  renderPlans();
  renderCalendar();
  renderTimer();
}

themeToggleBtn.addEventListener("click", function () {
  state.theme = state.theme === "dark" ? "light" : "dark";
  saveState();
  applyTheme();
});

examDateInput.addEventListener("change", function () {
  if (!examDateInput.value) return;
  state.examDate = examDateInput.value;
  saveState();
  renderDday();
  showToast("시험 날짜가 변경되었습니다.");
});

planForm.addEventListener("submit", function (e) {
  e.preventDefault();
  const subject = subjectInput.value.trim();
  const content = contentInput.value.trim();
  const date = dateInput.value;
  const minutes = parseInt(minutesInput.value, 10);
  const priority = prioritySelect.value;

  if (!subject || !content || !date || isNaN(minutes) || minutes <= 0) {
    showToast("모든 항목을 올바르게 입력해 주세요.");
    return;
  }

  const newPlan = {
    id: Date.now(),
    subject: subject,
    content: content,
    date: date,
    minutes: minutes,
    priority: priority,
    done: false
  };

  state.plans.push(newPlan);
  saveState();
  renderProgress();
  renderPlans();
  renderCalendar();
  renderTimer();

  subjectInput.value = "";
  contentInput.value = "";
  minutesInput.value = "50";
  showToast("공부 계획이 추가되었습니다.");
});

planList.addEventListener("click", function (e) {
  const target = e.target;
  const action = target.getAttribute("data-action");
  const id = Number(target.getAttribute("data-id"));
  if (!action || !id) return;

  if (action === "toggle") {
    for (let i = 0; i < state.plans.length; i++) {
      if (state.plans[i].id === id) {
        state.plans[i].done = !state.plans[i].done;
        break;
      }
    }
    saveState();
    renderProgress();
    renderPlans();
    renderCalendar();
  } else if (action === "delete") {
    state.plans = state.plans.filter(function (plan) {
      return plan.id !== id;
    });
    saveState();
    renderProgress();
    renderPlans();
    renderCalendar();
    showToast("계획을 삭제했습니다.");
  }
});

statusFilterGroup.addEventListener("click", function (e) {
  const btn = e.target.closest(".tab-btn");
  if (!btn) return;
  currentStatusFilter = btn.getAttribute("data-filter");
  const buttons = statusFilterGroup.querySelectorAll(".tab-btn");
  for (let i = 0; i < buttons.length; i++) {
    buttons[i].classList.remove("active");
  }
  btn.classList.add("active");
  renderPlans();
});

priorityFilter.addEventListener("change", function () {
  currentPriorityFilter = priorityFilter.value;
  renderPlans();
});

sortSelect.addEventListener("change", function () {
  currentSort = sortSelect.value;
  renderPlans();
});

clearDateFilterBtn.addEventListener("click", function () {
  selectedDateFilter = "";
  renderPlans();
  renderCalendar();
});

prevMonthBtn.addEventListener("click", function () {
  calMonth--;
  if (calMonth < 0) {
    calMonth = 11;
    calYear--;
  }
  renderCalendar();
});

nextMonthBtn.addEventListener("click", function () {
  calMonth++;
  if (calMonth > 11) {
    calMonth = 0;
    calYear++;
  }
  renderCalendar();
});

calendarGrid.addEventListener("click", function (e) {
  const cell = e.target.closest("[data-cal-date]");
  if (!cell) return;
  const clickedDate = cell.getAttribute("data-cal-date");
  if (selectedDateFilter === clickedDate) {
    selectedDateFilter = "";
  } else {
    selectedDateFilter = clickedDate;
    dateInput.value = clickedDate;
  }
  renderPlans();
  renderCalendar();
});

timerSubjectSelect.addEventListener("change", function () {
  if (timerId !== null) {
    clearInterval(timerId);
    timerId = null;
    timerStatus.textContent = "대기 중";
  }
  selectedTimerSubject = timerSubjectSelect.value;
  sessionSeconds = 0;
  renderTimer();
});

timerStartBtn.addEventListener("click", function () {
  if (timerId !== null) return;
  selectedTimerSubject = timerSubjectSelect.value || getTimerSubjects()[0];
  timerStatus.textContent = selectedTimerSubject + " 공부 중";
  timerId = setInterval(function () {
    sessionSeconds++;
    timerDisplay.textContent = formatHMS(sessionSeconds);
  }, 1000);
});

timerPauseBtn.addEventListener("click", function () {
  if (timerId !== null) {
    clearInterval(timerId);
    timerId = null;
    timerStatus.textContent = "일시정지";
  }
});

timerEndBtn.addEventListener("click", function () {
  if (timerId !== null) {
    clearInterval(timerId);
    timerId = null;
  }
  if (sessionSeconds <= 0) {
    timerStatus.textContent = "대기 중";
    showToast("저장할 공부 시간이 없습니다.");
    return;
  }
  const subject = selectedTimerSubject || timerSubjectSelect.value || getTimerSubjects()[0];
  const prevSec = Number(state.subjectStudySeconds[subject]) || 0;
  state.subjectStudySeconds[subject] = prevSec + sessionSeconds;
  const savedText = formatKoreanDuration(sessionSeconds);
  sessionSeconds = 0;
  saveState();
  timerStatus.textContent = "저장 완료";
  renderTimer();
  showToast(subject + " 공부 시간(" + savedText + ")이 저장되었습니다.");
});

exportBtn.addEventListener("click", function () {
  const dataStr = JSON.stringify(state, null, 2);
  const blob = new Blob([dataStr], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "exam_study_planner_backup.json";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast("JSON 백업 파일을 저장했습니다.");
});

importBtn.addEventListener("click", function () {
  importFileInput.click();
});

importFileInput.addEventListener("change", function (e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function (event) {
    try {
      const parsed = JSON.parse(event.target.result);
      if (!parsed || !Array.isArray(parsed.plans)) {
        showToast("올바른 계획표 JSON 파일이 아닙니다.");
        return;
      }
      state = {
        examDate: parsed.examDate || getTodayString(7),
        theme: parsed.theme === "dark" ? "dark" : "light",
        subjectStudySeconds: (parsed.subjectStudySeconds && typeof parsed.subjectStudySeconds === "object") ? parsed.subjectStudySeconds : {},
        plans: parsed.plans
      };
      saveState();
      renderAll();
      showToast("백업 데이터를 불러왔습니다.");
    } catch (err) {
      showToast("파일을 읽는 중 오류가 발생했습니다.");
    }
  };
  reader.readAsText(file);
  importFileInput.value = "";
});

dateInput.value = getTodayString(0);
renderAll();
