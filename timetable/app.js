(() => {
  const STORAGE_KEY = "cyt_timetable_v1";

  function createEmptyData() {
    return { events: [] };
  }
  const START_HOUR = 0;
  const END_HOUR = 24;
  const HOUR_HEIGHT = 48;

  const COLORS = {
    sky: { label: "Học tập", cls: "ev-sky", dot: "#D4EAF7" },
    mint: { label: "Làm việc sâu", cls: "ev-mint", dot: "#CFE7E2" },
    lime: { label: "Họp / Nhóm", cls: "ev-lime", dot: "#E8F09C" },
    peach: { label: "Cá nhân", cls: "ev-peach", dot: "#FBE4D8" },
  };

  const DAY_SHORT = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];

  function toISODate(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function fromISODate(iso) {
    const [y, m, d] = iso.split("-").map(Number);
    return new Date(y, m - 1, d);
  }

  function addDays(d, offset) {
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() + offset);
  }

  function getMonday(d) {
    const day = d.getDay();
    const diff = day === 0 ? -6 : 1 - day;
    return addDays(d, diff);
  }

  function getWeekDays(anchorDate) {
    const mon = getMonday(anchorDate);
    return Array.from({ length: 7 }, (_, i) => addDays(mon, i));
  }

  function parseMinutes(hhmm) {
    const [h, m] = String(hhmm || "00:00").split(":").map(Number);
    return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
  }

  function formatMinutes(totalMin) {
    const clamped = Math.max(START_HOUR * 60, Math.min(END_HOUR * 60, totalMin));
    if (clamped >= 24 * 60) return "23:59";
    const h = Math.floor(clamped / 60);
    const m = clamped % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  }

  function snapMinutes(min, step = 5) {
    return Math.round(min / step) * step;
  }

  function computeDraggedSlot(origStartMin, origEndMin, deltaY, hourHeight = HOUR_HEIGHT) {
    const duration = Math.max(5, origEndMin - origStartMin);
    const rawDeltaMin = (deltaY / hourHeight) * 60;
    const minStart = START_HOUR * 60;
    const maxStart = END_HOUR * 60 - duration;
    const nextStart = Math.max(minStart, Math.min(maxStart, snapMinutes(origStartMin + rawDeltaMin, 5)));
    return {
      startMin: nextStart,
      endMin: nextStart + duration,
      start: formatMinutes(nextStart),
      end: formatMinutes(nextStart + duration),
    };
  }

  function computeResizedEnd(startMin, origEndMin, deltaY, hourHeight = HOUR_HEIGHT) {
    const rawDeltaMin = (deltaY / hourHeight) * 60;
    const minEnd = startMin + 15;
    const maxEnd = END_HOUR * 60;
    const nextEnd = Math.max(minEnd, Math.min(maxEnd, snapMinutes(origEndMin + rawDeltaMin, 5)));
    return {
      endMin: nextEnd,
      end: formatMinutes(nextEnd),
    };
  }

  function validateEventRange(start, end) {
    const s = parseMinutes(start);
    const e = parseMinutes(end);
    if (s < START_HOUR * 60 || e > END_HOUR * 60) {
      return `Khung giờ hợp lệ từ ${String(START_HOUR).padStart(2, "0")}:00 đến ${END_HOUR}:00.`;
    }
    if (e <= s) {
      return "Giờ kết thúc phải sau giờ bắt đầu.";
    }
    return "";
  }

  function eventsForDate(events, dateObj) {
    const iso = toISODate(dateObj);
    const weekday = dateObj.getDay();
    return events
      .filter((ev) => (ev.repeatWeekly ? ev.weekday === weekday : ev.date === iso))
      .sort((a, b) => parseMinutes(a.start) - parseMinutes(b.start));
  }

  function layoutOverlappingEvents(dayEvents) {
    const sorted = [...dayEvents].sort((a, b) => {
      const diff = parseMinutes(a.start) - parseMinutes(b.start);
      return diff !== 0 ? diff : parseMinutes(b.end) - parseMinutes(a.end);
    });

    const clusters = [];
    let current = [];
    let clusterEnd = -1;

    for (const ev of sorted) {
      const s = parseMinutes(ev.start);
      const e = parseMinutes(ev.end);
      if (current.length === 0 || s < clusterEnd) {
        current.push(ev);
        clusterEnd = Math.max(clusterEnd, e);
      } else {
        clusters.push(current);
        current = [ev];
        clusterEnd = e;
      }
    }
    if (current.length > 0) clusters.push(current);

    const laidOut = [];
    for (const cluster of clusters) {
      const colEnds = [];
      const placed = cluster.map((ev) => {
        const s = parseMinutes(ev.start);
        const e = parseMinutes(ev.end);
        let col = colEnds.findIndex((endMin) => endMin <= s);
        if (col === -1) {
          col = colEnds.length;
          colEnds.push(e);
        } else {
          colEnds[col] = e;
        }
        return { event: ev, col };
      });

      const colCount = colEnds.length;
      for (const item of placed) {
        laidOut.push({ ...item, colCount });
      }
    }

    return laidOut;
  }

  function createSeedData(todayDate = new Date()) {
    const mon = getMonday(todayDate);
    const isoAt = (offset) => toISODate(addDays(mon, offset));

    return {
      events: [
        {
          id: "ev-1",
          title: "Học Thiết kế UI",
          date: isoAt(0),
          weekday: 1,
          start: "09:00",
          end: "11:00",
          color: "sky",
          location: "Phòng 302",
          repeatWeekly: true,
        },
        {
          id: "ev-2",
          title: "Học Thiết kế UI",
          date: isoAt(2),
          weekday: 3,
          start: "09:00",
          end: "11:00",
          color: "sky",
          location: "Phòng 302",
          repeatWeekly: true,
        },
        {
          id: "ev-3",
          title: "Họp nhóm tuần",
          date: isoAt(1),
          weekday: 2,
          start: "10:00",
          end: "11:00",
          color: "lime",
          location: "Google Meet",
          repeatWeekly: true,
        },
        {
          id: "ev-4",
          title: "Họp tiến độ",
          date: isoAt(4),
          weekday: 5,
          start: "10:30",
          end: "11:30",
          color: "lime",
          location: "Phòng họp B",
          repeatWeekly: false,
        },
        {
          id: "ev-5",
          title: "Làm việc tập trung",
          date: isoAt(0),
          weekday: 1,
          start: "13:30",
          end: "15:30",
          color: "mint",
          location: "Bàn học",
          repeatWeekly: true,
        },
        {
          id: "ev-6",
          title: "Làm việc tập trung",
          date: isoAt(3),
          weekday: 4,
          start: "13:30",
          end: "15:30",
          color: "mint",
          location: "Bàn học",
          repeatWeekly: true,
        },
        {
          id: "ev-7",
          title: "Lớp tiếng Anh",
          date: isoAt(2),
          weekday: 3,
          start: "14:00",
          end: "15:30",
          color: "peach",
          location: "Trung tâm Q3",
          repeatWeekly: true,
        },
        {
          id: "ev-8",
          title: "Tập Gym",
          date: isoAt(1),
          weekday: 2,
          start: "17:00",
          end: "18:00",
          color: "peach",
          location: "Phòng tập",
          repeatWeekly: true,
        },
        {
          id: "ev-9",
          title: "Tập Gym",
          date: isoAt(3),
          weekday: 4,
          start: "17:00",
          end: "18:00",
          color: "peach",
          location: "Phòng tập",
          repeatWeekly: true,
        },
      ],
    };
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      createSeedData,
      getWeekDays,
      eventsForDate,
      layoutOverlappingEvents,
      parseMinutes,
      validateEventRange,
      computeDraggedSlot,
      computeResizedEnd,
      toISODate,
    };
    return;
  }

  const todayDate = new Date();
  const todayIso = toISODate(todayDate);

  function createBuiltinData() {
    const src = Array.isArray(window.CYT_BUILTIN_SCHEDULE) ? window.CYT_BUILTIN_SCHEDULE : [];
    return {
      events: src.map((ev) => ({ ...ev })),
      clearedByUser: false,
    };
  }

  function loadData() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createBuiltinData();
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.events)) return createBuiltinData();
      if (parsed.events.length === 0 && !parsed.clearedByUser) {
        return createBuiltinData();
      }
      return {
        events: parsed.events.map((ev) => ({
          id: String(ev.id),
          title: String(ev.title || ""),
          date: String(ev.date || todayIso),
          weekday: Number.isInteger(ev.weekday) ? ev.weekday : fromISODate(ev.date || todayIso).getDay(),
          start: String(ev.start || "09:00"),
          end: String(ev.end || "10:00"),
          color: COLORS[ev.color] ? ev.color : "sky",
          location: String(ev.location || ""),
          repeatWeekly: Boolean(ev.repeatWeekly),
        })),
        clearedByUser: Boolean(parsed.clearedByUser),
      };
    } catch {
      return createBuiltinData();
    }
  }

  const state = {
    data: loadData(),
    view: "week",
    selectedDate: new Date(todayDate.getFullYear(), todayDate.getMonth(), todayDate.getDate()),
    miniMonth: new Date(todayDate.getFullYear(), todayDate.getMonth(), 1),
  };

  function saveData() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.data));
    } catch {
      // Ignore storage quota errors in demo mode
    }
  }

  const els = {
    prevRangeBtn: document.getElementById("prevRangeBtn"),
    nextRangeBtn: document.getElementById("nextRangeBtn"),
    rangeLabelBtn: document.getElementById("rangeLabelBtn"),
    rangeLabel: document.getElementById("rangeLabel"),
    miniCalPopover: document.getElementById("miniCalPopover"),
    goTodayBtn: document.getElementById("goTodayBtn"),
    viewToggle: document.getElementById("viewToggle"),
    openAddModalBtn: document.getElementById("openAddModalBtn"),
    resetDemoBtn: document.getElementById("resetDemoBtn"),
    timetableHeader: document.getElementById("timetableHeader"),
    timetableScroll: document.getElementById("timetableScroll"),
    timetableBody: document.getElementById("timetableBody"),
    miniCalTitle: document.getElementById("miniCalTitle"),
    miniPrevBtn: document.getElementById("miniPrevBtn"),
    miniNextBtn: document.getElementById("miniNextBtn"),
    miniCalGrid: document.getElementById("miniCalGrid"),
    upNextDateTag: document.getElementById("upNextDateTag"),
    upNextList: document.getElementById("upNextList"),
    eventDialog: document.getElementById("eventDialog"),
    eventDialogTitle: document.getElementById("eventDialogTitle"),
    eventForm: document.getElementById("eventForm"),
    eventIdInput: document.getElementById("eventIdInput"),
    eventTitleInput: document.getElementById("eventTitleInput"),
    eventDateInput: document.getElementById("eventDateInput"),
    eventColorInput: document.getElementById("eventColorInput"),
    eventStartInput: document.getElementById("eventStartInput"),
    eventEndInput: document.getElementById("eventEndInput"),
    eventLocationInput: document.getElementById("eventLocationInput"),
    eventRepeatInput: document.getElementById("eventRepeatInput"),
    formErrorText: document.getElementById("formErrorText"),
    deleteEventBtn: document.getElementById("deleteEventBtn"),
    closeDialogBtn: document.getElementById("closeDialogBtn"),
    cancelDialogBtn: document.getElementById("cancelDialogBtn"),
    toast: document.getElementById("toast"),
  };

  let toastTimer = null;
  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toast.hidden = true;
    }, 2200);
  }

  function formatDM(d) {
    return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;
  }

  let suppressNextClick = false;

  function startEventInteraction(e, event, blockEl, mode) {
    if (e.button !== 0) return;
    e.stopPropagation();

    const startX = e.clientX;
    const startY = e.clientY;
    const origStartMin = parseMinutes(event.start);
    const origEndMin = parseMinutes(event.end);
    const dayCols = Array.from(els.timetableBody.querySelectorAll(".tt-day-col"));
    const originCol = blockEl.closest(".tt-day-col");

    let active = false;
    let ghost = null;
    let targetCol = originCol;
    let latestStart = event.start;
    let latestEnd = event.end;

    function createGhost() {
      ghost = blockEl.cloneNode(true);
      ghost.classList.add("is-drag-ghost");
      ghost.style.left = "3px";
      ghost.style.width = "calc(100% - 6px)";
      originCol.appendChild(ghost);
      blockEl.classList.add("is-dragging-source");
      document.body.classList.add("is-calendar-dragging");
    }

    function updateGhost(clientX, clientY) {
      const deltaY = clientY - startY;

      if (mode === "move") {
        const hitCol = dayCols.find((col) => {
          const r = col.getBoundingClientRect();
          return clientX >= r.left && clientX <= r.right;
        });
        if (hitCol && hitCol !== targetCol) {
          targetCol = hitCol;
          targetCol.appendChild(ghost);
        }

        const slot = computeDraggedSlot(origStartMin, origEndMin, deltaY);
        latestStart = slot.start;
        latestEnd = slot.end;
        const topPx = ((slot.startMin - START_HOUR * 60) / 60) * HOUR_HEIGHT;
        ghost.style.top = `${topPx + 1}px`;
      } else {
        const resized = computeResizedEnd(origStartMin, origEndMin, deltaY);
        latestStart = event.start;
        latestEnd = resized.end;
        const heightPx = Math.max(24, ((resized.endMin - origStartMin) / 60) * HOUR_HEIGHT - 2);
        ghost.style.height = `${heightPx}px`;
      }

      const timeEl = ghost.querySelector(".event-time");
      if (timeEl) {
        timeEl.textContent = `${latestStart}–${latestEnd}${event.repeatWeekly ? " ↻" : ""}`;
      }
    }

    function onMove(ev) {
      if (!active) {
        if (Math.hypot(ev.clientX - startX, ev.clientY - startY) < 5) return;
        active = true;
        createGhost();
      }
      updateGhost(ev.clientX, ev.clientY);
    }

    function onUp() {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);

      if (!active) return;

      suppressNextClick = true;
      setTimeout(() => {
        suppressNextClick = false;
      }, 60);

      document.body.classList.remove("is-calendar-dragging");
      if (ghost) ghost.remove();
      blockEl.classList.remove("is-dragging-source");

      const nextIso = targetCol?.dataset.date || event.date;
      const changed = nextIso !== event.date || latestStart !== event.start || latestEnd !== event.end;
      if (!changed) return;

      const targetEvent = state.data.events.find((x) => x.id === event.id);
      if (!targetEvent) return;

      targetEvent.date = nextIso;
      targetEvent.weekday = fromISODate(nextIso).getDay();
      targetEvent.start = latestStart;
      targetEvent.end = latestEnd;

      saveData();
      render();
      const dObj = fromISODate(nextIso);
      showToast(
        mode === "move"
          ? `Đã chuyển sang ${DAY_SHORT[dObj.getDay()]} ${formatDM(dObj)} (${latestStart}–${latestEnd})`
          : `Đã đổi giờ thành ${latestStart}–${latestEnd}`
      );
    }

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  }

  function renderTimetable() {
    const isDay = state.view === "day";
    const days = isDay ? [state.selectedDate] : getWeekDays(state.selectedDate);
    const selectedIso = toISODate(state.selectedDate);

    els.rangeLabel.textContent = isDay
      ? `${DAY_SHORT[state.selectedDate.getDay()]}, ${formatDM(state.selectedDate)}/${state.selectedDate.getFullYear()}`
      : `${formatDM(days[0])} – ${formatDM(days[6])}`;

    // Header
    els.timetableHeader.className = `tt-header${isDay ? " is-day-view" : ""}`;
    els.timetableHeader.replaceChildren();

    const corner = document.createElement("div");
    corner.className = "tt-corner";
    els.timetableHeader.appendChild(corner);

    days.forEach((d) => {
      const iso = toISODate(d);
      const cell = document.createElement("div");
      cell.className = `tt-day-head${iso === todayIso ? " is-today" : ""}${iso === selectedIso ? " is-selected" : ""}`;
      cell.addEventListener("click", () => {
        state.selectedDate = new Date(d.getFullYear(), d.getMonth(), d.getDate());
        state.miniMonth = new Date(d.getFullYear(), d.getMonth(), 1);
        render();
      });

      const pill = document.createElement("span");
      pill.className = "tt-day-pill";
      pill.textContent = `${DAY_SHORT[d.getDay()]} ${d.getDate()}`;
      cell.appendChild(pill);
      els.timetableHeader.appendChild(cell);
    });

    // Body
    const totalHours = END_HOUR - START_HOUR;
    const totalHeight = totalHours * HOUR_HEIGHT;

    els.timetableBody.className = `tt-body${isDay ? " is-day-view" : ""}`;
    els.timetableBody.replaceChildren();

    const hoursCol = document.createElement("div");
    hoursCol.className = "tt-hours-col";
    for (let h = START_HOUR; h < END_HOUR; h++) {
      const lbl = document.createElement("div");
      lbl.className = "tt-hour-label";
      lbl.textContent = `${String(h).padStart(2, "0")}:00`;
      hoursCol.appendChild(lbl);
    }
    els.timetableBody.appendChild(hoursCol);

    days.forEach((d) => {
      const iso = toISODate(d);
      const col = document.createElement("div");
      col.className = `tt-day-col${iso === todayIso ? " is-today" : ""}`;
      col.dataset.date = iso;
      col.style.height = `${totalHeight}px`;

      col.addEventListener("click", (e) => {
        if (suppressNextClick || e.target !== col) return;
        const rect = col.getBoundingClientRect();
        const clickY = Math.max(0, e.clientY - rect.top);
        const minsFromStart = Math.floor((clickY / HOUR_HEIGHT) * 2) * 30;
        const startMin = START_HOUR * 60 + minsFromStart;
        const endMin = Math.min(END_HOUR * 60, startMin + 60);
        openEventModal(null, {
          date: iso,
          start: formatMinutes(startMin),
          end: formatMinutes(endMin),
        });
      });

      const laidOut = layoutOverlappingEvents(eventsForDate(state.data.events, d));
      laidOut.forEach(({ event, col: colIdx, colCount }) => {
        const sMin = parseMinutes(event.start);
        const eMin = parseMinutes(event.end);
        const topPx = ((sMin - START_HOUR * 60) / 60) * HOUR_HEIGHT;
        const heightPx = Math.max(24, ((eMin - sMin) / 60) * HOUR_HEIGHT - 2);
        const widthPct = 100 / colCount;

        const block = document.createElement("button");
        block.type = "button";
        block.className = `event-block ${COLORS[event.color]?.cls || "ev-sky"}`;
        block.style.top = `${topPx + 1}px`;
        block.style.height = `${heightPx}px`;
        block.style.left = `calc(${colIdx * widthPct}% + 3px)`;
        block.style.width = `calc(${widthPct}% - 6px)`;
        block.addEventListener("click", (e) => {
          e.stopPropagation();
          if (suppressNextClick) return;
          openEventModal(event);
        });

        block.addEventListener("pointerdown", (e) => {
          if (e.target.closest(".event-resize-handle")) return;
          startEventInteraction(e, event, block, "move");
        });

        const titleEl = document.createElement("span");
        titleEl.className = "event-title";
        titleEl.textContent = event.title;
        block.appendChild(titleEl);

        const timeEl = document.createElement("span");
        timeEl.className = "event-time";
        timeEl.textContent = `${event.start}–${event.end}${event.repeatWeekly ? " ↻" : ""}`;
        block.appendChild(timeEl);

        if (event.location && heightPx >= 56) {
          const locEl = document.createElement("span");
          locEl.className = "event-loc";
          locEl.textContent = event.location;
          block.appendChild(locEl);
        }

        const resizeHandle = document.createElement("span");
        resizeHandle.className = "event-resize-handle";
        resizeHandle.title = "Kéo để đổi thời lượng";
        resizeHandle.addEventListener("pointerdown", (e) => {
          startEventInteraction(e, event, block, "resize");
        });
        block.appendChild(resizeHandle);

        col.appendChild(block);
      });

      els.timetableBody.appendChild(col);
    });

    // Current time indicator
    const now = new Date();
    const nowMins = now.getHours() * 60 + now.getMinutes();
    const showingToday = days.some((d) => toISODate(d) === todayIso);
    if (showingToday && nowMins >= START_HOUR * 60 && nowMins <= END_HOUR * 60) {
      const line = document.createElement("div");
      line.className = "now-line";
      line.style.top = `${((nowMins - START_HOUR * 60) / 60) * HOUR_HEIGHT}px`;
      els.timetableBody.appendChild(line);
    }
  }

  function renderMiniCalendar() {
    const year = state.miniMonth.getFullYear();
    const month = state.miniMonth.getMonth();
    const selectedIso = toISODate(state.selectedDate);

    els.miniCalTitle.textContent = `Tháng ${month + 1}, ${year}`;
    els.miniCalGrid.replaceChildren();

    const firstDay = new Date(year, month, 1);
    const startOffset = (firstDay.getDay() + 6) % 7; // Monday = 0
    const gridStart = addDays(firstDay, -startOffset);

    for (let i = 0; i < 42; i++) {
      const d = addDays(gridStart, i);
      const iso = toISODate(d);
      const isOutside = d.getMonth() !== month;
      const hasEv = eventsForDate(state.data.events, d).length > 0;

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `mini-day${isOutside ? " is-outside" : ""}${iso === todayIso ? " is-today" : ""}${iso === selectedIso ? " is-selected" : ""}${hasEv ? " has-event" : ""}`;
      btn.textContent = String(d.getDate());
      btn.addEventListener("click", () => {
        state.selectedDate = new Date(d.getFullYear(), d.getMonth(), d.getDate());
        state.miniMonth = new Date(d.getFullYear(), d.getMonth(), 1);
        setCalendarOpen(false);
        render();
      });
      els.miniCalGrid.appendChild(btn);
    }
  }

  function renderUpNext() {
    const selectedIso = toISODate(state.selectedDate);
    els.upNextDateTag.textContent = selectedIso === todayIso ? "Hôm nay" : formatDM(state.selectedDate);

    const list = eventsForDate(state.data.events, state.selectedDate);
    els.upNextList.replaceChildren();

    if (list.length === 0) {
      const empty = document.createElement("div");
      empty.className = "upnext-empty";
      empty.textContent = "Chưa có lịch nào trong ngày này. Bấm vào lưới giờ hoặc + Thêm lịch.";
      els.upNextList.appendChild(empty);
      return;
    }

    list.forEach((ev) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "upnext-item";
      btn.addEventListener("click", () => openEventModal(ev));

      const dot = document.createElement("span");
      dot.className = "upnext-dot";
      dot.style.background = COLORS[ev.color]?.dot || COLORS.sky.dot;

      const info = document.createElement("div");
      const title = document.createElement("div");
      title.className = "upnext-title";
      title.textContent = ev.title;

      const sub = document.createElement("div");
      sub.className = "upnext-sub";
      sub.textContent = ev.location ? `${ev.start} – ${ev.end} • ${ev.location}` : `${ev.start} – ${ev.end}`;

      info.append(title, sub);
      btn.append(dot, info);
      els.upNextList.appendChild(btn);
    });
  }

  function render() {
    renderTimetable();
    renderMiniCalendar();
    renderUpNext();
  }

  function openEventModal(ev = null, preset = null) {
    els.formErrorText.hidden = true;
    els.formErrorText.textContent = "";

    if (ev) {
      els.eventDialogTitle.textContent = "Chỉnh sửa lịch";
      els.eventIdInput.value = ev.id;
      els.eventTitleInput.value = ev.title;
      els.eventDateInput.value = ev.date;
      els.eventColorInput.value = ev.color;
      els.eventStartInput.value = ev.start;
      els.eventEndInput.value = ev.end === "24:00" ? "23:59" : ev.end;
      els.eventLocationInput.value = ev.location || "";
      els.eventRepeatInput.checked = Boolean(ev.repeatWeekly);
      els.deleteEventBtn.hidden = false;
    } else {
      els.eventDialogTitle.textContent = "Thêm lịch mới";
      els.eventIdInput.value = "";
      els.eventTitleInput.value = "";
      els.eventDateInput.value = preset?.date || toISODate(state.selectedDate);
      els.eventColorInput.value = "sky";
      els.eventStartInput.value = preset?.start || "09:00";
      els.eventEndInput.value = preset?.end || "10:00";
      els.eventLocationInput.value = "";
      els.eventRepeatInput.checked = false;
      els.deleteEventBtn.hidden = true;
    }

    els.eventDialog.showModal();
    els.eventTitleInput.focus();
  }

  function setCalendarOpen(open) {
    els.miniCalPopover.hidden = !open;
    els.rangeLabelBtn.setAttribute("aria-expanded", String(open));
    if (open) {
      state.miniMonth = new Date(state.selectedDate.getFullYear(), state.selectedDate.getMonth(), 1);
      renderMiniCalendar();
    }
  }

  // Event bindings
  els.rangeLabelBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    setCalendarOpen(els.miniCalPopover.hidden);
  });

  els.miniCalPopover.addEventListener("click", (e) => {
    e.stopPropagation();
  });

  document.addEventListener("click", () => {
    if (!els.miniCalPopover.hidden) setCalendarOpen(false);
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !els.miniCalPopover.hidden) setCalendarOpen(false);
  });

  els.prevRangeBtn.addEventListener("click", () => {
    state.selectedDate = addDays(state.selectedDate, state.view === "day" ? -1 : -7);
    state.miniMonth = new Date(state.selectedDate.getFullYear(), state.selectedDate.getMonth(), 1);
    render();
  });

  els.nextRangeBtn.addEventListener("click", () => {
    state.selectedDate = addDays(state.selectedDate, state.view === "day" ? 1 : 7);
    state.miniMonth = new Date(state.selectedDate.getFullYear(), state.selectedDate.getMonth(), 1);
    render();
  });

  els.goTodayBtn.addEventListener("click", () => {
    state.selectedDate = new Date(todayDate.getFullYear(), todayDate.getMonth(), todayDate.getDate());
    state.miniMonth = new Date(todayDate.getFullYear(), todayDate.getMonth(), 1);
    render();
  });

  els.viewToggle.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-view]");
    if (!btn) return;
    state.view = btn.dataset.view;
    els.viewToggle.querySelectorAll("[data-view]").forEach((el) => {
      const active = el === btn;
      el.classList.toggle("is-active", active);
      el.setAttribute("aria-selected", String(active));
    });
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

  els.openAddModalBtn.addEventListener("click", () => openEventModal(null));
  els.closeDialogBtn.addEventListener("click", () => els.eventDialog.close());
  els.cancelDialogBtn.addEventListener("click", () => els.eventDialog.close());

  els.eventDialog.addEventListener("click", (e) => {
    if (e.target === els.eventDialog) els.eventDialog.close();
  });

  els.eventForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const title = els.eventTitleInput.value.trim();
    const date = els.eventDateInput.value;
    const start = els.eventStartInput.value;
    const end = els.eventEndInput.value;

    const err = validateEventRange(start, end);
    if (err) {
      els.formErrorText.textContent = err;
      els.formErrorText.hidden = false;
      return;
    }
    if (!title || !date) return;

    const id = els.eventIdInput.value;
    const payload = {
      id: id || `ev-${Date.now()}`,
      title,
      date,
      weekday: fromISODate(date).getDay(),
      start,
      end,
      color: els.eventColorInput.value,
      location: els.eventLocationInput.value.trim(),
      repeatWeekly: els.eventRepeatInput.checked,
    };

    if (id) {
      const idx = state.data.events.findIndex((x) => x.id === id);
      if (idx !== -1) state.data.events[idx] = payload;
      showToast("Đã cập nhật lịch");
    } else {
      state.data.events.push(payload);
      showToast("Đã thêm lịch mới");
    }

    state.selectedDate = fromISODate(date);
    state.miniMonth = new Date(state.selectedDate.getFullYear(), state.selectedDate.getMonth(), 1);
    saveData();
    els.eventDialog.close();
    render();
  });

  els.deleteEventBtn.addEventListener("click", () => {
    const id = els.eventIdInput.value;
    if (!id) return;
    state.data.events = state.data.events.filter((x) => x.id !== id);
    saveData();
    els.eventDialog.close();
    render();
    showToast("Đã xóa lịch");
  });

  els.resetDemoBtn.addEventListener("click", () => {
    if (!window.confirm("Xóa toàn bộ lịch trên thời khóa biểu?")) return;
    state.data = { events: [], clearedByUser: true };
    state.selectedDate = new Date(todayDate.getFullYear(), todayDate.getMonth(), todayDate.getDate());
    state.miniMonth = new Date(todayDate.getFullYear(), todayDate.getMonth(), 1);
    saveData();
    render();
    showToast("Đã xóa toàn bộ dữ liệu");
  });

  const loadBuiltinBtn = document.getElementById("loadBuiltinBtn");
  if (loadBuiltinBtn) {
    loadBuiltinBtn.addEventListener("click", () => {
      if (state.data.events.length > 0 && !window.confirm(`Thay thế ${state.data.events.length} lịch hiện tại bằng TKB học kỳ (49 buổi)?`)) {
        return;
      }
      state.data = createBuiltinData();
      saveData();
      render();
      showToast(`Đã nạp ${state.data.events.length} buổi học`);
    });
  }

  const importJsonBtn = document.getElementById("importJsonBtn");
  const exportJsonBtn = document.getElementById("exportJsonBtn");
  const importJsonInput = document.getElementById("importJsonInput");

  if (exportJsonBtn) {
    exportJsonBtn.addEventListener("click", () => {
      const blob = new Blob([JSON.stringify({ events: state.data.events }, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `thoikhoabieu-${todayIso}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast(`Đã xuất ${state.data.events.length} buổi học`);
    });
  }

  if (importJsonBtn && importJsonInput) {
    importJsonBtn.addEventListener("click", () => {
      importJsonInput.value = "";
      importJsonInput.click();
    });
    importJsonInput.addEventListener("change", async () => {
      const file = importJsonInput.files?.[0];
      if (!file) return;
      try {
        const parsed = JSON.parse(await file.text());
        const rawList = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.events) ? parsed.events : null;
        if (!rawList) throw new Error("invalid");
        const imported = rawList
          .filter((ev) => ev && ev.title && ev.date && ev.start && ev.end)
          .map((ev, i) => ({
            id: String(ev.id || `imp-${Date.now()}-${i}`),
            title: String(ev.title),
            date: String(ev.date),
            weekday: Number.isInteger(ev.weekday) ? ev.weekday : fromISODate(String(ev.date)).getDay(),
            start: String(ev.start),
            end: String(ev.end),
            color: COLORS[ev.color] ? ev.color : "sky",
            location: String(ev.location || ""),
            repeatWeekly: Boolean(ev.repeatWeekly),
          }));
        if (state.data.events.length > 0 && !window.confirm(`Thay thế ${state.data.events.length} lịch cũ bằng ${imported.length} buổi mới?`)) {
          return;
        }
        state.data = { events: imported };
        saveData();
        render();
        showToast(`Đã nhập ${imported.length} buổi học`);
      } catch {
        showToast("File JSON không hợp lệ");
      }
    });
  }

  document.querySelectorAll("[data-soon]").forEach((btn) => {
    btn.addEventListener("click", () => {
      showToast(`${btn.dataset.soon} sẽ có ở bản tiếp theo`);
    });
  });

  render();
  if (els.timetableScroll) {
    els.timetableScroll.scrollTop = 7.5 * HOUR_HEIGHT;
  }
})();
