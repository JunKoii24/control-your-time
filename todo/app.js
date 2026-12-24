(() => {
  const STORAGE_KEY = "cyt_todo_v1";

  function createEmptyData() {
    return { coins: 0, tasksByDate: {} };
  }

  const CATEGORIES = {
    work: { label: "Công việc", cls: "cat-work" },
    study: { label: "Học tập", cls: "cat-study" },
    personal: { label: "Cá nhân", cls: "cat-personal" },
  };

  const PRIORITY_REWARDS = {
    low: 5,
    medium: 10,
    high: 20,
  };

  const DAY_SHORT = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];

  function toISODate(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function addDays(d, offset) {
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() + offset);
  }

  function formatNumber(n) {
    return new Intl.NumberFormat("vi-VN").format(n);
  }

  function formatDM(d) {
    return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;
  }

  function getReward(priority) {
    return PRIORITY_REWARDS[priority] ?? 10;
  }

  function createSeedData(todayDate = new Date()) {
    const iso = (offset) => toISODate(addDays(todayDate, offset));

    return {
      coins: 1250,
      tasksByDate: {
        [iso(-3)]: [
          { id: "p-1", title: "Lập kế hoạch tuần mới", category: "work", priority: "medium", reward: 10, done: true, note: "", createdAt: 1 },
          { id: "p-2", title: "Chạy bộ 20 phút", category: "personal", priority: "low", reward: 5, done: true, note: "", createdAt: 2 },
        ],
        [iso(-2)]: [
          { id: "p-3", title: "Hoàn thành bài tập UI", category: "study", priority: "high", reward: 20, done: true, note: "", createdAt: 3 },
          { id: "p-4", title: "Đọc 15 trang sách", category: "personal", priority: "medium", reward: 10, done: true, note: "", createdAt: 4 },
        ],
        [iso(-1)]: [
          { id: "p-5", title: "Rà soát tài liệu dự án", category: "work", priority: "medium", reward: 10, done: true, note: "", createdAt: 5 },
          { id: "p-6", title: "Ôn từ vựng bài 5", category: "study", priority: "medium", reward: 10, done: true, note: "", createdAt: 6 },
        ],
        [iso(0)]: [
          { id: "t-1", title: "Hoàn thiện slide báo cáo quý 4", category: "work", priority: "high", reward: 20, done: false, note: "Kiểm tra lại biểu đồ doanh thu", createdAt: 10 },
          { id: "t-2", title: "Ôn 30 từ vựng tiếng Nhật chương 6", category: "study", priority: "medium", reward: 10, done: false, note: "", createdAt: 11 },
          { id: "t-3", title: "Tưới cây ban công & dọn bàn làm việc", category: "personal", priority: "low", reward: 5, done: false, note: "", createdAt: 12 },
          { id: "t-4", title: "Gửi email tổng kết sprint tuần", category: "work", priority: "medium", reward: 10, done: true, note: "", createdAt: 13 },
          { id: "t-5", title: "Đọc 20 trang sách thiết kế", category: "personal", priority: "medium", reward: 10, done: true, note: "", createdAt: 14 },
        ],
        [iso(1)]: [
          { id: "f-1", title: "Chuẩn bị đề cương buổi họp", category: "work", priority: "high", reward: 20, done: false, note: "Gửi trước tài liệu tham khảo", createdAt: 20 },
          { id: "f-2", title: "Luyện đề nghe 30 phút", category: "study", priority: "medium", reward: 10, done: false, note: "", createdAt: 21 },
        ],
      },
    };
  }

  function getTasksForDate(data, dateIso) {
    return Array.isArray(data.tasksByDate[dateIso]) ? data.tasksByDate[dateIso] : [];
  }

  function isDateComplete(data, dateIso) {
    const list = getTasksForDate(data, dateIso);
    return list.length > 0 && list.every((t) => t.done);
  }

  function computeStreak(data, anchorDate) {
    const anchorIso = toISODate(anchorDate);
    const litAnchor = isDateComplete(data, anchorIso);

    let count = 0;
    let cursor = litAnchor ? anchorDate : addDays(anchorDate, -1);
    while (isDateComplete(data, toISODate(cursor))) {
      count += 1;
      cursor = addDays(cursor, -1);
      if (count > 3650) break;
    }

    const last7 = [];
    for (let i = 6; i >= 0; i--) {
      const d = addDays(anchorDate, -i);
      const iso = toISODate(d);
      last7.push({
        iso,
        date: d,
        label: DAY_SHORT[d.getDay()],
        done: isDateComplete(data, iso),
        isAnchor: i === 0,
      });
    }

    return { count, litToday: litAnchor, litAnchor, last7 };
  }

  function summarizeTasks(tasks) {
    const total = tasks.length;
    const done = tasks.filter((t) => t.done).length;
    const todo = total - done;
    const percent = total === 0 ? 0 : Math.round((done / total) * 100);
    const earned = tasks.reduce((sum, t) => sum + (t.done ? t.reward : 0), 0);

    return {
      total,
      done,
      todo,
      percent,
      earned,
      counts: { all: total, todo, done },
    };
  }

  function filterTasks(tasks, { status, category, search }) {
    const q = (search || "").trim().toLowerCase();
    return tasks
      .filter((t) => {
        if (status === "todo" && t.done) return false;
        if (status === "done" && !t.done) return false;
        if (category !== "all" && t.category !== category) return false;
        if (q) {
          const hay = `${t.title} ${t.note || ""} ${CATEGORIES[t.category]?.label || ""}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.done !== b.done) return a.done ? 1 : -1;
        return b.createdAt - a.createdAt;
      });
  }

  function toggleTaskState(data, dateIso, taskId) {
    const list = getTasksForDate(data, dateIso);
    const task = list.find((t) => t.id === taskId);
    if (!task) return null;
    task.done = !task.done;
    const delta = task.done ? task.reward : -task.reward;
    data.coins = Math.max(0, data.coins + delta);
    return { task, delta };
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      createSeedData,
      getTasksForDate,
      isDateComplete,
      computeStreak,
      summarizeTasks,
      filterTasks,
      toggleTaskState,
      toISODate,
    };
    return;
  }

  const todayDate = new Date();
  const todayIso = toISODate(todayDate);

  function loadData() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createEmptyData();
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed.tasksByDate !== "object" || !parsed.tasksByDate) {
        return createEmptyData();
      }
      const cleanMap = {};
      for (const [iso, list] of Object.entries(parsed.tasksByDate)) {
        if (!Array.isArray(list)) continue;
        cleanMap[iso] = list.map((t) => ({
          id: String(t.id),
          title: String(t.title || ""),
          category: CATEGORIES[t.category] ? t.category : "personal",
          priority: PRIORITY_REWARDS[t.priority] ? t.priority : "medium",
          reward: Number.isFinite(t.reward) ? t.reward : getReward(t.priority),
          done: Boolean(t.done),
          note: String(t.note || ""),
          createdAt: Number(t.createdAt) || Date.now(),
        }));
      }
      return {
        coins: Number.isFinite(parsed.coins) ? Math.max(0, Math.round(parsed.coins)) : 0,
        tasksByDate: cleanMap,
      };
    } catch {
      return createEmptyData();
    }
  }

  const state = {
    data: loadData(),
    selectedDate: new Date(todayDate.getFullYear(), todayDate.getMonth(), todayDate.getDate()),
    miniMonth: new Date(todayDate.getFullYear(), todayDate.getMonth(), 1),
    status: "all",
    category: "all",
    search: "",
  };

  function saveData() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.data));
    } catch {
      // Ignore storage quota errors in demo mode
    }
  }

  function selectedIso() {
    return toISODate(state.selectedDate);
  }

  function ensureDateBucket(iso) {
    if (!Array.isArray(state.data.tasksByDate[iso])) {
      state.data.tasksByDate[iso] = [];
    }
    return state.data.tasksByDate[iso];
  }

  const els = {
    coinTotalText: document.getElementById("coinTotalText"),
    resetDemoBtn: document.getElementById("resetDemoBtn"),
    prevDayBtn: document.getElementById("prevDayBtn"),
    nextDayBtn: document.getElementById("nextDayBtn"),
    selectedDateLabel: document.getElementById("selectedDateLabel"),
    goTodayBtn: document.getElementById("goTodayBtn"),
    dayBadge: document.getElementById("dayBadge"),
    openTaskModalBtn: document.getElementById("openTaskModalBtn"),
    categoryFilters: document.getElementById("categoryFilters"),
    statusFilters: document.getElementById("statusFilters"),
    searchInput: document.getElementById("searchInput"),
    taskList: document.getElementById("taskList"),
    ringProgressArc: document.getElementById("ringProgressArc"),
    ringEndDot: document.getElementById("ringEndDot"),
    progressPercent: document.getElementById("progressPercent"),
    progressCount: document.getElementById("progressCount"),
    progressLabel: document.getElementById("progressLabel"),
    earnedTodayTag: document.getElementById("earnedTodayTag"),
    miniCalTitle: document.getElementById("miniCalTitle"),
    miniPrevBtn: document.getElementById("miniPrevBtn"),
    miniNextBtn: document.getElementById("miniNextBtn"),
    miniCalGrid: document.getElementById("miniCalGrid"),
    streakCard: document.getElementById("streakCard"),
    streakStatusBadge: document.getElementById("streakStatusBadge"),
    streakCountText: document.getElementById("streakCountText"),
    streakDots: document.getElementById("streakDots"),
    streakHint: document.getElementById("streakHint"),
    taskDialog: document.getElementById("taskDialog"),
    taskDialogTitle: document.getElementById("taskDialogTitle"),
    taskForm: document.getElementById("taskForm"),
    taskIdInput: document.getElementById("taskIdInput"),
    taskTitleInput: document.getElementById("taskTitleInput"),
    taskCategoryInput: document.getElementById("taskCategoryInput"),
    taskNoteInput: document.getElementById("taskNoteInput"),
    deleteTaskInModalBtn: document.getElementById("deleteTaskInModalBtn"),
    closeTaskDialogBtn: document.getElementById("closeTaskDialogBtn"),
    cancelTaskBtn: document.getElementById("cancelTaskBtn"),
    toast: document.getElementById("toast"),
  };

  let toastTimer = null;
  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toast.hidden = true;
    }, 2400);
  }

  function renderProgressRing(percent) {
    const radius = 68;
    const circumference = 2 * Math.PI * radius;
    const clamped = Math.max(0, Math.min(100, percent));
    const offset = circumference * (1 - clamped / 100);

    els.ringProgressArc.setAttribute("stroke-dasharray", `${circumference.toFixed(2)}`);
    els.ringProgressArc.setAttribute("stroke-dashoffset", `${offset.toFixed(2)}`);

    if (clamped > 0) {
      const angle = ((clamped / 100) * 360 - 90) * (Math.PI / 180);
      const x = 100 + Math.cos(angle) * radius;
      const y = 100 + Math.sin(angle) * radius;
      els.ringEndDot.setAttribute("cx", x.toFixed(1));
      els.ringEndDot.setAttribute("cy", y.toFixed(1));
      els.ringEndDot.setAttribute("opacity", "1");
    } else {
      els.ringEndDot.setAttribute("opacity", "0");
    }
  }

  function renderMiniCalendar() {
    const year = state.miniMonth.getFullYear();
    const month = state.miniMonth.getMonth();
    const curIso = selectedIso();

    els.miniCalTitle.textContent = `Tháng ${month + 1}, ${year}`;
    els.miniCalGrid.replaceChildren();

    const firstDay = new Date(year, month, 1);
    const startOffset = (firstDay.getDay() + 6) % 7;
    const gridStart = addDays(firstDay, -startOffset);

    for (let i = 0; i < 42; i++) {
      const d = addDays(gridStart, i);
      const iso = toISODate(d);
      const isOutside = d.getMonth() !== month;
      const list = getTasksForDate(state.data, iso);
      const complete = list.length > 0 && list.every((t) => t.done);

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `mini-day${isOutside ? " is-outside" : ""}${iso === todayIso ? " is-today" : ""}${iso === curIso ? " is-selected" : ""}${complete ? " is-complete" : list.length > 0 ? " has-tasks" : ""}`;
      btn.textContent = String(d.getDate());
      btn.addEventListener("click", () => {
        state.selectedDate = new Date(d.getFullYear(), d.getMonth(), d.getDate());
        state.miniMonth = new Date(d.getFullYear(), d.getMonth(), 1);
        render();
      });
      els.miniCalGrid.appendChild(btn);
    }
  }

  function renderStreak() {
    const iso = selectedIso();
    const isToday = iso === todayIso;
    const dayText = isToday ? "hôm nay" : `ngày ${formatDM(state.selectedDate)}`;
    const streak = computeStreak(state.data, state.selectedDate);
    const daySummary = summarizeTasks(getTasksForDate(state.data, iso));

    els.streakCard.classList.toggle("is-lit", streak.litAnchor);
    els.streakCountText.textContent = `${streak.count} ngày`;
    els.streakStatusBadge.textContent = streak.litAnchor ? "Đã thắp lửa" : "Chờ thắp lửa";

    if (streak.litAnchor) {
      els.streakHint.textContent = `Đã hoàn thành 100% ${dayText} — chuỗi ${streak.count} ngày liên tiếp!`;
    } else if (daySummary.total === 0) {
      els.streakHint.textContent = `Thêm việc cho ${dayText} và hoàn thành 100% để thắp lửa.`;
    } else {
      els.streakHint.textContent = `Còn ${daySummary.todo} việc trong ${dayText} để thắp lửa giữ chuỗi.`;
    }

    els.streakDots.replaceChildren();
    streak.last7.forEach((slot) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `streak-dot${slot.done ? " is-filled" : ""}${slot.isAnchor ? " is-today" : ""}`;
      btn.textContent = slot.done ? "🔥" : slot.label;
      btn.title = `${slot.label} (${formatDM(slot.date)})`;
      btn.addEventListener("click", () => {
        state.selectedDate = new Date(slot.date.getFullYear(), slot.date.getMonth(), slot.date.getDate());
        state.miniMonth = new Date(slot.date.getFullYear(), slot.date.getMonth(), 1);
        render();
      });
      els.streakDots.appendChild(btn);
    });
  }

  function renderTaskCard(task, iso) {
    const card = document.createElement("article");
    card.className = `ink-card task-card${task.done ? " is-done" : ""}`;

    const checkBtn = document.createElement("button");
    checkBtn.type = "button";
    checkBtn.className = "task-check";
    checkBtn.setAttribute("aria-label", task.done ? "Bỏ đánh dấu hoàn thành" : "Đánh dấu hoàn thành");
    checkBtn.setAttribute("aria-pressed", String(task.done));
    checkBtn.textContent = "✓";
    checkBtn.addEventListener("click", () => {
      const wasLit = computeStreak(state.data, state.selectedDate).litAnchor;
      const res = toggleTaskState(state.data, iso, task.id);
      if (!res) return;
      const after = computeStreak(state.data, state.selectedDate);
      saveData();
      render();
      if (!wasLit && after.litAnchor) {
        showToast(`🔥 Hoàn thành 100%! Streak ${after.count} ngày (+${res.delta} xu)`);
      } else {
        showToast(res.delta > 0 ? `Xong việc! +${res.delta} xu` : `Đã hoàn tác (${res.delta} xu)`);
      }
    });

    const body = document.createElement("div");
    body.className = "task-body";
    body.addEventListener("click", () => openTaskModal(task));

    const title = document.createElement("div");
    title.className = "task-title";
    title.textContent = task.title;

    const meta = document.createElement("div");
    meta.className = "task-meta";

    const catInfo = CATEGORIES[task.category] || CATEGORIES.personal;
    const catBadge = document.createElement("span");
    catBadge.className = `cat-badge ${catInfo.cls}`;
    catBadge.textContent = catInfo.label;
    meta.appendChild(catBadge);

    if (task.note) {
      const noteEl = document.createElement("span");
      noteEl.className = "task-note";
      noteEl.textContent = task.note;
      meta.appendChild(noteEl);
    }

    body.append(title, meta);

    const right = document.createElement("div");
    right.className = "task-right";

    const rewardPill = document.createElement("span");
    rewardPill.className = "reward-pill";
    const star = document.createElement("span");
    star.className = "reward-star";
    star.setAttribute("aria-hidden", "true");
    star.textContent = "★";
    const rewardText = document.createElement("span");
    rewardText.textContent = `+${task.reward} xu`;
    rewardPill.append(star, rewardText);

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "task-del-btn";
    delBtn.setAttribute("aria-label", `Xóa "${task.title}"`);
    delBtn.textContent = "✕";
    delBtn.addEventListener("click", () => {
      state.data.tasksByDate[iso] = getTasksForDate(state.data, iso).filter((t) => t.id !== task.id);
      saveData();
      render();
      showToast("Đã xóa việc");
    });

    right.append(rewardPill, delBtn);
    card.append(checkBtn, body, right);
    return card;
  }

  function render() {
    const iso = selectedIso();
    const isToday = iso === todayIso;
    const dayTasks = getTasksForDate(state.data, iso);
    const summary = summarizeTasks(dayTasks);

    els.coinTotalText.textContent = `${formatNumber(state.data.coins)} xu`;
    els.selectedDateLabel.textContent = `${DAY_SHORT[state.selectedDate.getDay()]}, ${formatDM(state.selectedDate)}/${state.selectedDate.getFullYear()}`;
    els.dayBadge.textContent = isToday ? "Hôm nay" : formatDM(state.selectedDate);
    els.progressLabel.textContent = isToday ? "Tiến độ hôm nay" : `Tiến độ ${formatDM(state.selectedDate)}`;

    renderProgressRing(summary.percent);
    els.progressPercent.textContent = `${summary.percent}%`;
    els.progressCount.textContent = `${summary.done} / ${summary.total} việc`;
    els.earnedTodayTag.textContent = `+${formatNumber(summary.earned)} xu`;

    Object.entries(summary.counts).forEach(([key, count]) => {
      const badge = els.statusFilters.querySelector(`[data-count="${key}"]`);
      if (badge) badge.textContent = String(count);
    });

    const visible = filterTasks(dayTasks, {
      status: state.status,
      category: state.category,
      search: state.search,
    });

    els.taskList.replaceChildren();
    if (visible.length === 0) {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      empty.textContent =
        dayTasks.length === 0
          ? `Chưa có việc nào cho ngày ${formatDM(state.selectedDate)}. Bấm "+ Thêm việc" để lên danh sách.`
          : "Không có việc nào khớp bộ lọc hiện tại.";
      els.taskList.appendChild(empty);
    } else {
      visible.forEach((task) => {
        els.taskList.appendChild(renderTaskCard(task, iso));
      });
    }

    renderMiniCalendar();
    renderStreak();
  }

  function openTaskModal(task = null) {
    const iso = selectedIso();
    const label = iso === todayIso ? "hôm nay" : formatDM(state.selectedDate);

    if (task) {
      els.taskDialogTitle.textContent = `Sửa việc (${label})`;
      els.taskIdInput.value = task.id;
      els.taskTitleInput.value = task.title;
      els.taskCategoryInput.value = task.category;
      els.taskNoteInput.value = task.note || "";
      const radio = els.taskForm.querySelector(`input[name="priority"][value="${task.priority}"]`);
      if (radio) radio.checked = true;
      els.deleteTaskInModalBtn.hidden = false;
    } else {
      els.taskDialogTitle.textContent = `Thêm việc cho ${label}`;
      els.taskIdInput.value = "";
      els.taskTitleInput.value = "";
      els.taskCategoryInput.value = state.category === "all" ? "work" : state.category;
      els.taskNoteInput.value = "";
      const radio = els.taskForm.querySelector('input[name="priority"][value="medium"]');
      if (radio) radio.checked = true;
      els.deleteTaskInModalBtn.hidden = true;
    }

    els.taskDialog.showModal();
    els.taskTitleInput.focus();
  }

  // Event bindings
  els.prevDayBtn.addEventListener("click", () => {
    state.selectedDate = addDays(state.selectedDate, -1);
    state.miniMonth = new Date(state.selectedDate.getFullYear(), state.selectedDate.getMonth(), 1);
    render();
  });

  els.nextDayBtn.addEventListener("click", () => {
    state.selectedDate = addDays(state.selectedDate, 1);
    state.miniMonth = new Date(state.selectedDate.getFullYear(), state.selectedDate.getMonth(), 1);
    render();
  });

  els.goTodayBtn.addEventListener("click", () => {
    state.selectedDate = new Date(todayDate.getFullYear(), todayDate.getMonth(), todayDate.getDate());
    state.miniMonth = new Date(todayDate.getFullYear(), todayDate.getMonth(), 1);
    render();
  });

  els.miniPrevBtn.addEventListener("click", () => {
    state.miniMonth = new Date(state.miniMonth.getFullYear(), state.miniMonth.getMonth() - 1, 1);
    renderMiniCalendar();
  });

  els.miniNextBtn.addEventListener("click", () => {
    state.miniMonth = new Date(state.miniMonth.getFullYear(), state.miniMonth.getMonth() + 1, 1);
    renderMiniCalendar();
  });

  els.openTaskModalBtn.addEventListener("click", () => openTaskModal(null));
  els.closeTaskDialogBtn.addEventListener("click", () => els.taskDialog.close());
  els.cancelTaskBtn.addEventListener("click", () => els.taskDialog.close());

  els.taskDialog.addEventListener("click", (e) => {
    if (e.target === els.taskDialog) els.taskDialog.close();
  });

  els.taskForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const title = els.taskTitleInput.value.trim();
    if (!title) return;
    const iso = selectedIso();
    const bucket = ensureDateBucket(iso);
    const id = els.taskIdInput.value;
    const category = els.taskCategoryInput.value;
    const priority = els.taskForm.querySelector('input[name="priority"]:checked')?.value || "medium";
    const reward = getReward(priority);
    const note = els.taskNoteInput.value.trim();

    if (id) {
      const existing = bucket.find((t) => t.id === id);
      if (existing) {
        if (existing.done && existing.reward !== reward) {
          state.data.coins = Math.max(0, state.data.coins - existing.reward + reward);
        }
        existing.title = title;
        existing.category = category;
        existing.priority = priority;
        existing.reward = reward;
        existing.note = note;
      }
      showToast("Đã cập nhật việc");
    } else {
      bucket.unshift({
        id: `t-${Date.now()}`,
        title,
        category,
        priority,
        reward,
        done: false,
        note,
        createdAt: Date.now(),
      });
      showToast("Đã thêm việc mới");
    }

    saveData();
    els.taskDialog.close();
    render();
  });

  els.deleteTaskInModalBtn.addEventListener("click", () => {
    const id = els.taskIdInput.value;
    if (!id) return;
    const iso = selectedIso();
    state.data.tasksByDate[iso] = getTasksForDate(state.data, iso).filter((t) => t.id !== id);
    saveData();
    els.taskDialog.close();
    render();
    showToast("Đã xóa việc");
  });

  els.statusFilters.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-status]");
    if (!btn) return;
    state.status = btn.dataset.status;
    els.statusFilters.querySelectorAll("[data-status]").forEach((el) => {
      const active = el === btn;
      el.classList.toggle("is-active", active);
      el.setAttribute("aria-selected", String(active));
    });
    render();
  });

  els.categoryFilters.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-cat]");
    if (!btn) return;
    state.category = btn.dataset.cat;
    els.categoryFilters.querySelectorAll("[data-cat]").forEach((el) => {
      el.classList.toggle("is-active", el === btn);
    });
    render();
  });

  els.searchInput.addEventListener("input", (e) => {
    state.search = e.target.value;
    render();
  });

  els.resetDemoBtn.addEventListener("click", () => {
    if (!window.confirm("Xóa toàn bộ danh sách việc cần làm?")) return;
    state.data = createEmptyData();
    state.selectedDate = new Date(todayDate.getFullYear(), todayDate.getMonth(), todayDate.getDate());
    state.miniMonth = new Date(todayDate.getFullYear(), todayDate.getMonth(), 1);
    state.status = "all";
    state.category = "all";
    state.search = "";
    els.searchInput.value = "";
    els.statusFilters.querySelectorAll("[data-status]").forEach((el) => {
      const active = el.dataset.status === "all";
      el.classList.toggle("is-active", active);
      el.setAttribute("aria-selected", String(active));
    });
    els.categoryFilters.querySelectorAll("[data-cat]").forEach((el) => {
      el.classList.toggle("is-active", el.dataset.cat === "all");
    });
    saveData();
    render();
    showToast("Đã xóa toàn bộ dữ liệu");
  });

  document.querySelectorAll("[data-soon]").forEach((btn) => {
    btn.addEventListener("click", () => {
      showToast(`${btn.dataset.soon} sẽ có ở bản tiếp theo`);
    });
  });

  render();
})();
