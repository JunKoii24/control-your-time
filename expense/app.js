// Control Your Time — Expense Tracker Demo (pure client-side, integer VND)
(function (root) {
  const STORAGE_KEY = "cyt_expense_v1";

  const DEFAULT_EXPENSE_CATEGORIES = [
    { id: "food", label: "Ăn uống", icon: "🍜", bg: "#FDF0E8" },
    { id: "transport", label: "Di chuyển", icon: "🚌", bg: "#E6F4F1" },
    { id: "bills", label: "Hóa đơn", icon: "⚡", bg: "#E7F2FB" },
    { id: "fun", label: "Giải trí", icon: "🎮", bg: "#F5F8D6" },
    { id: "shopping", label: "Mua sắm", icon: "🛍️", bg: "#F6EBF7" },
  ];

  const INCOME_CATEGORIES = [
    { id: "salary", label: "Lương", icon: "💼", bg: "#E6F4F1" },
    { id: "freelance", label: "Làm thêm", icon: "✨", bg: "#F5F8D6" },
    { id: "other_in", label: "Khác", icon: "🎁", bg: "#E7F2FB" },
  ];

  const CATEGORY_PALETTE = ["#FDF0E8", "#E6F4F1", "#E7F2FB", "#F5F8D6", "#F6EBF7"];
  const QUICK_EMOJIS = ["🍜", "☕", "🚌", "⚡", "🎮", "🛍️", "📚", "🏥", "🐾", "🏠", "✈️", "🎁"];

  const DEFAULT_BUDGETS = {
    food: 3000000,
    transport: 1000000,
    bills: 2500000,
    fun: 1200000,
    shopping: 1500000,
  };

  const DEFAULT_SPENDING_CAP = 5000000;

  // Smoothly shifts solid bar color from cool mint (0%) -> warm yellow (55%) -> red (100%+)
  function getCapBarColor(total, cap) {
    if (total <= 0) return "#EAE7DC";
    if (!cap || cap <= 0) return "#CFE7E2";
    const ratio = total / cap;
    if (ratio > 1) return "#E85D5A";
    const clamped = Math.max(0, Math.min(1, ratio));
    const hue = Math.round(155 - clamped * 150);
    const sat = Math.round(48 + clamped * 36);
    const light = Math.round(78 - clamped * 15);
    return `hsl(${hue}, ${sat}%, ${light}%)`;
  }

  function pad2(n) {
    return String(n).padStart(2, "0");
  }

  function toISODate(date) {
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
  }

  function monthKeyFromDate(date) {
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}`;
  }

  function createSeedTransactions(referenceDate) {
    const base = new Date(referenceDate.getFullYear(), referenceDate.getMonth(), referenceDate.getDate());
    const daysAgo = (d) => {
      const copy = new Date(base);
      copy.setDate(copy.getDate() - d);
      return toISODate(copy);
    };

    const monthOffsetDate = (monthsAgo, day) => {
      const d = new Date(base.getFullYear(), base.getMonth() - monthsAgo, day);
      return toISODate(d);
    };

    return [
      { id: "tx-1", type: "income", amount: 14500000, category: "salary", note: "Lương tháng", date: daysAgo(12) },
      { id: "tx-2", type: "income", amount: 2200000, category: "freelance", note: "Thiết kế landing page", date: daysAgo(5) },
      { id: "tx-3", type: "expense", amount: 1850000, category: "bills", note: "Tiền phòng & điện nước", date: daysAgo(10) },
      { id: "tx-4", type: "expense", amount: 65000, category: "food", note: "Cơm trưa văn phòng", date: daysAgo(6) },
      { id: "tx-5", type: "expense", amount: 120000, category: "transport", note: "Đổ xăng xe máy", date: daysAgo(5) },
      { id: "tx-6", type: "expense", amount: 240000, category: "fun", note: "Xem phim cuối tuần", date: daysAgo(4) },
      { id: "tx-7", type: "expense", amount: 310000, category: "food", note: "Đi ăn lẩu cùng bạn", date: daysAgo(3) },
      { id: "tx-8", type: "expense", amount: 450000, category: "shopping", note: "Mua sổ tay & bút mực", date: daysAgo(2) },
      { id: "tx-9", type: "expense", amount: 48000, category: "food", note: "Cà phê muối sáng", date: daysAgo(1) },
      { id: "tx-10", type: "expense", amount: 85000, category: "food", note: "Bún bò & trà tắc", date: daysAgo(0) },
      { id: "tx-11", type: "expense", amount: 35000, category: "transport", note: "Gửi xe & vé xe buýt", date: daysAgo(0) },
      // Previous months sample for monthly comparison chart
      { id: "tx-p1", type: "income", amount: 14500000, category: "salary", note: "Lương tháng trước", date: monthOffsetDate(1, 5) },
      { id: "tx-p2", type: "expense", amount: 1850000, category: "bills", note: "Tiền phòng & điện nước", date: monthOffsetDate(1, 6) },
      { id: "tx-p3", type: "expense", amount: 1950000, category: "food", note: "Ăn uống tháng trước", date: monthOffsetDate(1, 18) },
      { id: "tx-p4", type: "expense", amount: 2600000, category: "food", note: "Ăn uống & sinh hoạt", date: monthOffsetDate(2, 15) },
      { id: "tx-p5", type: "expense", amount: 1800000, category: "bills", note: "Hóa đơn cố định", date: monthOffsetDate(2, 8) },
      { id: "tx-p6", type: "expense", amount: 3100000, category: "shopping", note: "Chi tiêu tháng", date: monthOffsetDate(3, 14) },
    ];
  }

  function summarizeMonth(transactions, monthKey) {
    let income = 0;
    let expense = 0;
    let piggySent = 0;
    let incomeCount = 0;
    let expenseCount = 0;
    const byCategory = {};

    for (const tx of transactions) {
      if (!tx.date.startsWith(monthKey)) continue;
      if (tx.type === "income") {
        income += tx.amount;
        incomeCount += 1;
      } else if (tx.type === "piggy") {
        piggySent += tx.amount;
      } else {
        expense += tx.amount;
        expenseCount += 1;
        byCategory[tx.category] = (byCategory[tx.category] || 0) + tx.amount;
      }
    }

    const balance = income - expense - piggySent;
    const remainingPct = income > 0 ? Math.max(0, Math.round((balance / income) * 100)) : 0;
    const savingRate = income > 0 ? Math.round(((balance + piggySent) / income) * 100) : 0;
    return { income, expense, piggySent, balance, incomeCount, expenseCount, remainingPct, savingRate, byCategory };
  }

  function computeMonthlyComparison(transactions, currentMonth, count = 6) {
    const result = [];
    for (let i = count - 1; i >= 0; i -= 1) {
      const d = new Date(currentMonth.getFullYear(), currentMonth.getMonth() - i, 1);
      const key = monthKeyFromDate(d);
      const total = transactions
        .filter((tx) => tx.type === "expense" && tx.date.startsWith(key))
        .reduce((sum, tx) => sum + tx.amount, 0);
      result.push({
        key,
        year: d.getFullYear(),
        month: d.getMonth(),
        shortLabel: `T${d.getMonth() + 1}`,
        fullLabel: `Tháng ${d.getMonth() + 1}/${d.getFullYear()}`,
        total,
      });
    }
    return result;
  }

  // Export pure helpers for Node self-check
  if (typeof module !== "undefined" && module.exports) {
    module.exports = { summarizeMonth, computeMonthlyComparison, createSeedTransactions, getCapBarColor };
  }

  if (typeof document === "undefined") return;

  const vndFmt = new Intl.NumberFormat("vi-VN");
  const formatVnd = (n) => `${vndFmt.format(Math.round(n))} ₫`;

  const today = new Date();
  const state = {
    currentMonth: new Date(today.getFullYear(), today.getMonth(), 1),
    filter: "all",
    search: "",
    editingBudgetCat: null,
    data: loadData(),
  };

  function loadData() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.transactions) && parsed.budgets) {
          const expenseCategories =
            Array.isArray(parsed.expenseCategories) && parsed.expenseCategories.length > 0
              ? parsed.expenseCategories
              : DEFAULT_EXPENSE_CATEGORIES.map((c) => ({ ...c }));
          return {
            transactions: parsed.transactions,
            budgets: parsed.budgets,
            expenseCategories,
            piggyBank: Number.isFinite(parsed.piggyBank) ? parsed.piggyBank : 0,
            piggyHistory: Array.isArray(parsed.piggyHistory) ? parsed.piggyHistory : [],
            spendingCap:
              Number.isFinite(parsed.spendingCap) && parsed.spendingCap > 0
                ? parsed.spendingCap
                : DEFAULT_SPENDING_CAP,
            loans: Array.isArray(parsed.loans) ? parsed.loans : [],
          };
        }
      }
    } catch {
      // Fall back to seed data if storage is unavailable or corrupted
    }
    return {
      transactions: [],
      budgets: { ...DEFAULT_BUDGETS },
      expenseCategories: DEFAULT_EXPENSE_CATEGORIES.map((c) => ({ ...c })),
      piggyBank: 0,
      piggyHistory: [],
      spendingCap: DEFAULT_SPENDING_CAP,
      loans: [],
    };
  }

  function saveData() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.data));
    } catch {
      showToast("Không thể lưu vào trình duyệt (chế độ riêng tư?)");
    }
  }

  function getCategories(type) {
    return type === "income" ? INCOME_CATEGORIES : state.data.expenseCategories;
  }

  function findCategory(type, id) {
    return (
      getCategories(type).find((c) => c.id === id) || {
        id,
        label: "Khác",
        icon: "•",
        bg: "#F5F3EC",
      }
    );
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    el.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("is-visible"), 2400);
  }

  function render() {
    const monthKey = monthKeyFromDate(state.currentMonth);
    const monthName = `Tháng ${state.currentMonth.getMonth() + 1}, ${state.currentMonth.getFullYear()}`;
    document.getElementById("monthLabel").textContent = monthName;

    const summary = summarizeMonth(state.data.transactions, monthKey);
    document.getElementById("incomeValue").textContent = formatVnd(summary.income);
    document.getElementById("incomeMeta").textContent = `${summary.incomeCount} khoản thu`;
    document.getElementById("expenseValue").textContent = formatVnd(summary.expense);
    document.getElementById("expenseMeta").textContent = `${summary.expenseCount} khoản chi`;
    document.getElementById("balanceValue").textContent = formatVnd(summary.balance);
    document.getElementById("balanceMeta").textContent =
      summary.balance < 0
        ? "Đang vượt thu nhập"
        : state.data.piggyBank > 0
          ? `Trong heo: ${formatVnd(state.data.piggyBank)}`
          : `Tiết kiệm ${summary.savingRate}%`;
    document.querySelector(".stat-balance").classList.toggle("is-negative", summary.balance < 0);

    const sendBtn = document.getElementById("sendToPiggyBtn");
    sendBtn.disabled = summary.balance <= 0;

    renderRemainingRing(summary);
    renderMonthlyChart();
    renderBudgets(summary.byCategory);
    renderTransactions(monthKey);
    renderPiggyCard();
    renderLoanCard();
  }

  function renderRemainingRing(summary) {
    const svg = document.getElementById("remainingRingSvg");
    const NS = "http://www.w3.org/2000/svg";
    svg.textContent = "";

    const cx = 90;
    const cy = 90;
    const r = 64;
    const circumference = 2 * Math.PI * r;

    const makeEl = (tag, attrs) => {
      const el = document.createElementNS(NS, tag);
      for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
      return el;
    };

    // Subtle outer tick marks (stationery gauge feel)
    for (let i = 0; i < 36; i += 1) {
      const angle = (i * 10 * Math.PI) / 180;
      const x1 = cx + Math.cos(angle) * 80;
      const y1 = cy + Math.sin(angle) * 80;
      const x2 = cx + Math.cos(angle) * 85;
      const y2 = cy + Math.sin(angle) * 85;
      svg.appendChild(
        makeEl("line", {
          x1: x1.toFixed(1),
          y1: y1.toFixed(1),
          x2: x2.toFixed(1),
          y2: y2.toFixed(1),
          stroke: "rgba(31, 36, 33, 0.25)",
          "stroke-width": i % 3 === 0 ? "1.6" : "1",
          "stroke-linecap": "round",
        })
      );
    }

    // Base track
    svg.appendChild(
      makeEl("circle", {
        cx,
        cy,
        r,
        fill: "#FAF9F5",
        stroke: "#EAE7DC",
        "stroke-width": "18",
      })
    );

    const total = summary.income;
    const isResetAfterPiggy = summary.piggySent > 0 && summary.balance === 0;
    if (total > 0 && !isResetAfterPiggy) {
      const remainVal = Math.max(0, summary.balance);
      const segments = [
        { value: remainVal, color: "#E8F09C" },
        { value: summary.piggySent, color: "#CFE7E2" },
        { value: Math.min(summary.expense, total), color: "#F5B7A5" },
      ];
      let offset = 0;
      for (const seg of segments) {
        if (seg.value <= 0) continue;
        const frac = Math.min(1, seg.value / total);
        const len = frac * circumference;
        svg.appendChild(
          makeEl("circle", {
            cx,
            cy,
            r,
            fill: "none",
            stroke: seg.color,
            "stroke-width": "18",
            "stroke-dasharray": `${len.toFixed(2)} ${(circumference - len).toFixed(2)}`,
            "stroke-dashoffset": (-offset).toFixed(2),
            transform: `rotate(-90 ${cx} ${cy})`,
          })
        );
        offset += len;
      }
    }

    // Crisp ink inner & outer ring borders
    svg.appendChild(makeEl("circle", { cx, cy, r: r + 9, fill: "none", stroke: "#1F2421", "stroke-width": "1.3" }));
    svg.appendChild(makeEl("circle", { cx, cy, r: r - 9, fill: "none", stroke: "#1F2421", "stroke-width": "1.3" }));

    document.getElementById("ringPercent").textContent = isResetAfterPiggy ? "0%" : `${summary.remainingPct}%`;
    document.getElementById("ringAmount").textContent = formatVnd(isResetAfterPiggy ? 0 : summary.balance);
    document.getElementById("legendRemain").textContent = formatVnd(Math.max(0, summary.balance));
    document.getElementById("legendExpense").textContent = formatVnd(summary.expense);
    document.getElementById("legendPiggy").textContent = formatVnd(state.data.piggyBank);

    const tag = document.getElementById("ringStatusTag");
    if (isResetAfterPiggy) tag.textContent = "Đã gửi lợn • Đã đặt lại";
    else if (summary.income === 0) tag.textContent = "Chưa có thu nhập";
    else if (summary.balance < 0) tag.textContent = "Vượt ngân sách";
    else tag.textContent = `Còn ${summary.remainingPct}% thu nhập`;
  }

  function renderPiggyCard() {
    document.getElementById("piggyTotalValue").textContent = formatVnd(state.data.piggyBank);
    const count = state.data.piggyHistory.length;
    document.getElementById("piggyMeta").textContent =
      count > 0 ? `${count} lần gửi tiết kiệm` : "Chưa có lần gửi nào";

    const withdrawBtn = document.getElementById("withdrawPiggyBtn");
    withdrawBtn.disabled = state.data.piggyBank <= 0;

    const list = document.getElementById("piggyHistoryList");
    list.textContent = "";

    if (count === 0) {
      const li = document.createElement("li");
      li.className = "piggy-empty";
      li.textContent = "Bấm \"Gửi lợn\" ở thẻ Còn lại để bỏ toàn bộ tiền dư vào heo đất.";
      list.appendChild(li);
      return;
    }

    for (const item of state.data.piggyHistory.slice(0, 4)) {
      const li = document.createElement("li");
      li.className = "piggy-history-item";
      const left = document.createElement("span");
      left.textContent = item.label;
      const right = document.createElement("strong");
      right.textContent = `+${formatVnd(item.amount)}`;
      li.append(left, right);
      list.appendChild(li);
    }
  }

  function renderMonthlyChart() {
    const months = computeMonthlyComparison(state.data.transactions, state.currentMonth, 6);
    const activeKey = monthKeyFromDate(state.currentMonth);
    const cap = state.data.spendingCap || DEFAULT_SPENDING_CAP;
    const maxVal = Math.max(...months.map((m) => m.total), cap, 500000);

    const cur = months[months.length - 1];
    const prev = months[months.length - 2];
    let compareText = "Chưa có tháng trước";
    if (prev && prev.total > 0) {
      const diffPct = Math.round(((cur.total - prev.total) / prev.total) * 100);
      compareText =
        diffPct > 0
          ? `Tăng ${diffPct}% so với ${prev.shortLabel}`
          : diffPct < 0
            ? `Giảm ${Math.abs(diffPct)}% so với ${prev.shortLabel}`
            : `Bằng ${prev.shortLabel}`;
    } else if (cur.total > 0) {
      compareText = "Tháng đầu có chi tiêu";
    }

    document.getElementById("monthlyRangeLabel").textContent =
      `${months[0].fullLabel} – ${cur.fullLabel} • bấm cột để xem`;
    document.getElementById("monthlyCompareTag").textContent = compareText;
    document.getElementById("chartMaxLabel").textContent = formatVnd(maxVal);

    const capInput = document.getElementById("spendingCapInput");
    if (document.activeElement !== capInput) capInput.value = cap;

    const curRatio = cap > 0 ? Math.round((cur.total / cap) * 100) : 0;
    const ratioEl = document.getElementById("capRatioLabel");
    ratioEl.textContent = `${curRatio}% trần`;
    ratioEl.classList.toggle("is-over", cur.total > cap);

    const alertTag = document.getElementById("capAlertTag");
    if (cur.total > cap) {
      alertTag.hidden = false;
      alertTag.textContent = `⚠ Vượt trần +${formatVnd(cur.total - cap)}`;
    } else {
      alertTag.hidden = true;
    }

    // Position dashed cap line inside the 146px bar stage (34px top padding + 146px bar area)
    const BAR_HEIGHT = 146;
    const capPxFromBottom = Math.round((cap / maxVal) * BAR_HEIGHT);
    const capLine = document.getElementById("capLine");
    capLine.style.top = `${34 + (BAR_HEIGHT - capPxFromBottom)}px`;
    document.getElementById("capLineLabel").textContent = `Trần ${formatVnd(cap)}`;

    const container = document.getElementById("monthlyChart");
    container.textContent = "";

    for (const m of months) {
      const col = document.createElement("button");
      col.type = "button";
      col.className = "dash-col" + (m.key === activeKey ? " is-selected" : "");
      col.setAttribute("role", "listitem");
      col.setAttribute("aria-label", `${m.fullLabel}: ${formatVnd(m.total)}`);

      const tip = document.createElement("span");
      tip.className = "dash-tooltip";
      tip.textContent = formatVnd(m.total);

      const bars = document.createElement("div");
      bars.className = "solid-bars";

      const bar = document.createElement("div");
      const isEmpty = m.total === 0;
      const isOver = m.total > cap;
      bar.className = "solid-bar" + (isEmpty ? " is-empty" : "");
      const heightPx = isEmpty ? 6 : Math.max(10, Math.round((m.total / maxVal) * BAR_HEIGHT));
      bar.style.height = `${heightPx}px`;
      bar.style.backgroundColor = getCapBarColor(m.total, cap);

      if (isOver) {
        const badge = document.createElement("span");
        badge.className = "bar-over-badge";
        badge.textContent = "!";
        bar.appendChild(badge);
      }

      bars.appendChild(bar);

      const label = document.createElement("span");
      label.className = "dash-day";
      label.textContent = m.shortLabel;

      col.append(tip, bars, label);
      col.addEventListener("click", () => {
        state.currentMonth = new Date(m.year, m.month, 1);
        render();
      });
      container.appendChild(col);
    }
  }

  function renderLoanCard() {
    const loans = state.data.loans || [];
    const total = loans.reduce((sum, l) => sum + l.amount, 0);
    document.getElementById("loanTotalTag").textContent = `Tổng: ${formatVnd(total)}`;

    const list = document.getElementById("loanList");
    list.textContent = "";

    if (loans.length === 0) {
      const li = document.createElement("li");
      li.className = "piggy-empty";
      li.textContent = "Chưa có khoản vay nào.";
      list.appendChild(li);
      return;
    }

    const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const sorted = [...loans].sort((a, b) => a.dueDate.localeCompare(b.dueDate));

    for (const loan of sorted) {
      const li = document.createElement("li");
      li.className = "loan-item";

      const info = document.createElement("div");
      const name = document.createElement("div");
      name.className = "loan-name";
      name.textContent = loan.name;

      const [y, m, d] = loan.dueDate.split("-").map(Number);
      const due = new Date(y, m - 1, d);
      const diffDays = Math.round((due - todayStart) / 86400000);
      const dueText = document.createElement("div");
      dueText.className = "loan-due-text" + (diffDays < 0 ? " is-overdue" : "");
      const formattedDue = `${pad2(d)}/${pad2(m)}/${y}`;
      const status =
        diffDays < 0
          ? `Quá hạn ${Math.abs(diffDays)} ngày`
          : diffDays === 0
            ? "Đến hạn hôm nay"
            : `Còn ${diffDays} ngày`;
      dueText.textContent = `Hạn: ${formattedDue} • ${status}`;

      info.append(name, dueText);

      const amount = document.createElement("div");
      amount.className = "loan-amount";
      amount.textContent = formatVnd(loan.amount);

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "tx-del";
      delBtn.title = "Đánh dấu đã trả / xóa";
      delBtn.setAttribute("aria-label", `Xóa khoản vay ${loan.name}`);
      delBtn.textContent = "✕";
      delBtn.addEventListener("click", () => {
        state.data.loans = state.data.loans.filter((item) => item.id !== loan.id);
        saveData();
        renderLoanCard();
        showToast("Đã xóa khoản vay");
      });

      li.append(info, amount, delBtn);
      list.appendChild(li);
    }
  }

  function renderBudgets(byCategory) {
    const list = document.getElementById("budgetList");
    list.textContent = "";

    let totalSpent = 0;
    let totalLimit = 0;

    for (const cat of state.data.expenseCategories) {
      const spent = byCategory[cat.id] || 0;
      const limit = state.data.budgets[cat.id] || 1000000;
      totalSpent += spent;
      totalLimit += limit;
      const pct = Math.min(100, Math.round((spent / limit) * 100));

      const row = document.createElement("button");
      row.type = "button";
      row.className = "budget-row";
      row.addEventListener("click", () => openBudgetDialog(cat, limit));

      const top = document.createElement("div");
      top.className = "budget-top";

      const name = document.createElement("span");
      name.className = "budget-name";
      name.textContent = `${cat.icon} ${cat.label}`;

      const nums = document.createElement("span");
      nums.className = "budget-nums";
      const strong = document.createElement("strong");
      strong.textContent = formatVnd(spent);
      nums.append(strong, ` / ${formatVnd(limit)}`);

      top.append(name, nums);

      const track = document.createElement("div");
      track.className = "budget-track";
      const fill = document.createElement("div");
      fill.className = "budget-fill" + (spent > limit ? " is-over" : pct >= 80 ? " is-warn" : "");
      fill.style.width = `${pct}%`;
      track.appendChild(fill);

      row.append(top, track);
      list.appendChild(row);
    }

    const overallPct = totalLimit > 0 ? Math.round((totalSpent / totalLimit) * 100) : 0;
    document.getElementById("budgetTotalTag").textContent = `${overallPct}% ngân sách`;
  }

  function renderTransactions(monthKey) {
    const query = state.search.trim().toLowerCase();
    const items = state.data.transactions
      .filter((tx) => tx.date.startsWith(monthKey) && tx.type !== "piggy")
      .filter((tx) => (state.filter === "all" ? true : tx.type === state.filter))
      .filter((tx) => {
        if (!query) return true;
        const cat = findCategory(tx.type, tx.category);
        return tx.note.toLowerCase().includes(query) || cat.label.toLowerCase().includes(query);
      })
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.id.localeCompare(a.id)));

    document.getElementById("txCountLabel").textContent = `${items.length} giao dịch`;

    const list = document.getElementById("txList");
    list.textContent = "";

    if (items.length === 0) {
      const empty = document.createElement("li");
      empty.className = "empty-state";
      empty.textContent = "Chưa có giao dịch nào trong mục này.";
      list.appendChild(empty);
      return;
    }

    for (const tx of items) {
      const cat = findCategory(tx.type, tx.category);
      const li = document.createElement("li");
      li.className = "tx-item";

      const badge = document.createElement("div");
      badge.className = "tx-badge";
      badge.style.background = cat.bg;
      badge.textContent = cat.icon;

      const main = document.createElement("div");
      main.className = "tx-main";
      const note = document.createElement("div");
      note.className = "tx-note";
      note.textContent = tx.note;
      const meta = document.createElement("div");
      meta.className = "tx-meta";
      const [y, m, d] = tx.date.split("-");
      meta.textContent = `${cat.label} • ${d}/${m}/${y}`;
      main.append(note, meta);

      const amount = document.createElement("div");
      amount.className = "tx-amount" + (tx.type === "income" ? " is-income" : "");
      amount.textContent = `${tx.type === "income" ? "+" : "-"}${formatVnd(tx.amount)}`;

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "tx-del";
      delBtn.setAttribute("aria-label", `Xóa ${tx.note}`);
      delBtn.textContent = "✕";
      delBtn.addEventListener("click", () => {
        state.data.transactions = state.data.transactions.filter((t) => t.id !== tx.id);
        saveData();
        render();
        showToast("Đã xóa giao dịch");
      });

      li.append(badge, main, amount, delBtn);
      list.appendChild(li);
    }
  }

  function populateCategories(type) {
    const select = document.getElementById("txCategory");
    select.textContent = "";
    for (const cat of getCategories(type)) {
      const opt = document.createElement("option");
      opt.value = cat.id;
      opt.textContent = `${cat.icon} ${cat.label}`;
      select.appendChild(opt);
    }
  }

  function renderEmojiPicker(selected) {
    const picker = document.getElementById("emojiPicker");
    picker.textContent = "";
    for (const emoji of QUICK_EMOJIS) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "emoji-chip" + (emoji === selected ? " is-selected" : "");
      btn.textContent = emoji;
      btn.addEventListener("click", () => {
        document.getElementById("budgetIconInput").value = emoji;
        renderEmojiPicker(emoji);
      });
      picker.appendChild(btn);
    }
  }

  function openBudgetDialog(cat, currentLimit) {
    const isEdit = Boolean(cat);
    state.editingBudgetCat = isEdit ? cat.id : null;
    document.getElementById("budgetDialogTitle").textContent = isEdit
      ? "Chỉnh danh mục ngân sách"
      : "Thêm danh mục ngân sách";
    document.getElementById("budgetIconInput").value = isEdit ? cat.icon : "📌";
    document.getElementById("budgetLabelInput").value = isEdit ? cat.label : "";
    document.getElementById("budgetLimitInput").value = isEdit ? currentLimit : 1000000;
    document.getElementById("budgetSubmitBtn").textContent = isEdit ? "Cập nhật" : "Thêm mục";

    const delBtn = document.getElementById("deleteCategoryBtn");
    delBtn.hidden = !isEdit || state.data.expenseCategories.length <= 1;

    renderEmojiPicker(isEdit ? cat.icon : "");
    document.getElementById("budgetDialog").showModal();
    document.getElementById("budgetLabelInput").focus();
  }

  // Light-dismiss fallback when clicking backdrop on native <dialog>
  function wireDialogBackdropClose(dialog) {
    dialog.addEventListener("click", (e) => {
      if (e.target === dialog) dialog.close();
    });
  }

  function init() {
    const txDialog = document.getElementById("txDialog");
    const budgetDialog = document.getElementById("budgetDialog");
    const loanDialog = document.getElementById("loanDialog");
    wireDialogBackdropClose(txDialog);
    wireDialogBackdropClose(budgetDialog);
    wireDialogBackdropClose(loanDialog);

    document.querySelectorAll("[data-close-dialog]").forEach((btn) => {
      btn.addEventListener("click", () => document.getElementById(btn.dataset.closeDialog).close());
    });

    document.querySelectorAll("[data-soon]").forEach((btn) => {
      btn.addEventListener("click", () => showToast(`${btn.dataset.soon}: sẽ ghép vào sau bản demo Chi tiêu`));
    });

    document.getElementById("prevMonthBtn").addEventListener("click", () => {
      state.currentMonth = new Date(state.currentMonth.getFullYear(), state.currentMonth.getMonth() - 1, 1);
      render();
    });

    document.getElementById("nextMonthBtn").addEventListener("click", () => {
      state.currentMonth = new Date(state.currentMonth.getFullYear(), state.currentMonth.getMonth() + 1, 1);
      render();
    });

    document.getElementById("openAddModalBtn").addEventListener("click", () => {
      const form = document.getElementById("txForm");
      form.reset();
      populateCategories("expense");
      document.getElementById("txDate").value = toISODate(today);
      txDialog.showModal();
    });

    document.querySelectorAll('input[name="type"]').forEach((radio) => {
      radio.addEventListener("change", (e) => populateCategories(e.target.value));
    });

    document.getElementById("txForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const amount = Math.round(Number(fd.get("amount")));
      if (!Number.isFinite(amount) || amount <= 0) return;

      const dateStr = String(fd.get("date"));
      state.data.transactions.unshift({
        id: `tx-${Date.now()}`,
        type: String(fd.get("type")),
        amount,
        category: String(fd.get("category")),
        note: String(fd.get("note")).trim(),
        date: dateStr,
      });

      const [y, m] = dateStr.split("-").map(Number);
      state.currentMonth = new Date(y, m - 1, 1);
      saveData();
      txDialog.close();
      render();
      showToast("Đã thêm giao dịch mới");
    });

    document.getElementById("addCategoryBtn").addEventListener("click", () => {
      openBudgetDialog(null, 1000000);
    });

    document.getElementById("budgetForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const icon = document.getElementById("budgetIconInput").value.trim() || "📌";
      const label = document.getElementById("budgetLabelInput").value.trim();
      const limit = Math.round(Number(document.getElementById("budgetLimitInput").value));
      if (!label || !Number.isFinite(limit) || limit <= 0) return;

      if (state.editingBudgetCat) {
        const target = state.data.expenseCategories.find((c) => c.id === state.editingBudgetCat);
        if (target) {
          target.icon = icon;
          target.label = label;
        }
        state.data.budgets[state.editingBudgetCat] = limit;
        showToast(`Đã cập nhật "${label}"`);
      } else {
        const id = `cat-${Date.now()}`;
        const bg = CATEGORY_PALETTE[state.data.expenseCategories.length % CATEGORY_PALETTE.length];
        state.data.expenseCategories.push({ id, label, icon, bg });
        state.data.budgets[id] = limit;
        showToast(`Đã thêm danh mục "${label}"`);
      }

      saveData();
      budgetDialog.close();
      render();
    });

    document.getElementById("deleteCategoryBtn").addEventListener("click", () => {
      if (!state.editingBudgetCat || state.data.expenseCategories.length <= 1) return;
      const target = state.data.expenseCategories.find((c) => c.id === state.editingBudgetCat);
      state.data.expenseCategories = state.data.expenseCategories.filter(
        (c) => c.id !== state.editingBudgetCat
      );
      delete state.data.budgets[state.editingBudgetCat];
      saveData();
      budgetDialog.close();
      render();
      showToast(`Đã xóa danh mục "${target ? target.label : ""}"`);
    });

    document.querySelectorAll(".filter-pill").forEach((pill) => {
      pill.addEventListener("click", () => {
        state.filter = pill.dataset.filter;
        document.querySelectorAll(".filter-pill").forEach((p) => {
          const active = p === pill;
          p.classList.toggle("is-active", active);
          p.setAttribute("aria-selected", String(active));
        });
        render();
      });
    });

    document.getElementById("searchInput").addEventListener("input", (e) => {
      state.search = e.target.value;
      render();
    });

    document.getElementById("sendToPiggyBtn").addEventListener("click", () => {
      const monthKey = monthKeyFromDate(state.currentMonth);
      const summary = summarizeMonth(state.data.transactions, monthKey);
      if (summary.balance <= 0) return;

      const amount = summary.balance;
      const isCurrentMonth =
        state.currentMonth.getFullYear() === today.getFullYear() &&
        state.currentMonth.getMonth() === today.getMonth();
      const transferDate = isCurrentMonth
        ? toISODate(today)
        : `${monthKey}-01`;

      state.data.transactions.unshift({
        id: `piggy-${Date.now()}`,
        type: "piggy",
        amount,
        category: "piggy",
        note: "Chuyển vào Heo đất",
        date: transferDate,
      });
      state.data.piggyBank += amount;
      state.data.piggyHistory.unshift({
        id: `ph-${Date.now()}`,
        label: `Gửi từ Tháng ${state.currentMonth.getMonth() + 1}/${state.currentMonth.getFullYear()}`,
        amount,
      });

      saveData();
      render();
      showToast(`Đã gửi ${formatVnd(amount)} vào Heo đất!`);
    });

    document.getElementById("withdrawPiggyBtn").addEventListener("click", () => {
      if (state.data.piggyBank <= 0) return;
      const amount = state.data.piggyBank;
      const monthKey = monthKeyFromDate(state.currentMonth);
      const isCurrentMonth =
        state.currentMonth.getFullYear() === today.getFullYear() &&
        state.currentMonth.getMonth() === today.getMonth();

      // Reclaim current-month piggy transfers first so income/piggySent never inflate on repeated send/withdraw
      let remainingToReturn = amount;
      state.data.transactions = state.data.transactions.filter((tx) => {
        if (tx.type === "piggy" && tx.date.startsWith(monthKey) && remainingToReturn > 0) {
          if (tx.amount <= remainingToReturn) {
            remainingToReturn -= tx.amount;
            return false;
          }
          tx.amount -= remainingToReturn;
          remainingToReturn = 0;
        }
        return true;
      });

      if (remainingToReturn > 0) {
        state.data.transactions.unshift({
          id: `in-piggy-${Date.now()}`,
          type: "income",
          amount: remainingToReturn,
          category: "other_in",
          note: "Rút từ Heo đất",
          date: isCurrentMonth ? toISODate(today) : `${monthKey}-01`,
        });
      }

      state.data.piggyBank = 0;
      state.data.piggyHistory = [];

      saveData();
      render();
      showToast(`Đã rút ${formatVnd(amount)} từ Heo đất`);
    });

    document.getElementById("spendingCapInput").addEventListener("input", (e) => {
      const val = Math.round(Number(e.target.value));
      if (!Number.isFinite(val) || val <= 0) return;
      state.data.spendingCap = val;
      saveData();
      renderMonthlyChart();
    });

    const loanDueInput = document.getElementById("loanDueInput");
    const getDefaultDueIso = () =>
      toISODate(new Date(today.getFullYear(), today.getMonth(), today.getDate() + 14));

    document.getElementById("openLoanModalBtn").addEventListener("click", () => {
      document.getElementById("loanForm").reset();
      loanDueInput.value = getDefaultDueIso();
      loanDialog.showModal();
      document.getElementById("loanNameInput").focus();
    });

    document.getElementById("loanForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const name = document.getElementById("loanNameInput").value.trim();
      const amount = Math.round(Number(document.getElementById("loanAmountInput").value));
      const dueDate = loanDueInput.value;
      if (!name || !Number.isFinite(amount) || amount <= 0 || !dueDate) return;

      state.data.loans.unshift({
        id: `loan-${Date.now()}`,
        name,
        amount,
        dueDate,
      });
      saveData();
      loanDialog.close();
      renderLoanCard();
      showToast("Đã thêm khoản vay");
    });

    document.getElementById("resetDemoBtn").addEventListener("click", () => {
      if (!window.confirm("Xóa toàn bộ giao dịch, heo đất và khoản vay?")) return;
      state.data = {
        transactions: [],
        budgets: { ...DEFAULT_BUDGETS },
        expenseCategories: DEFAULT_EXPENSE_CATEGORIES.map((c) => ({ ...c })),
        piggyBank: 0,
        piggyHistory: [],
        spendingCap: DEFAULT_SPENDING_CAP,
        loans: [],
      };
      state.currentMonth = new Date(today.getFullYear(), today.getMonth(), 1);
      state.filter = "all";
      state.search = "";
      document.getElementById("searchInput").value = "";
      saveData();
      render();
      showToast("Đã xóa toàn bộ dữ liệu");
    });

    render();
  }

  document.addEventListener("DOMContentLoaded", init);
})(typeof window !== "undefined" ? window : globalThis);
