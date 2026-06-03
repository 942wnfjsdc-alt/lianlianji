const storageKey = "lianlianji.records.v1";
const typeClass = {
  "练背": "back",
  "练臀": "glutes",
  "拉伸": "stretch",
};
const typeOrder = ["练背", "练臀", "拉伸"];
const weekdayNames = ["日", "一", "二", "三", "四", "五", "六"];

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js").catch(() => {});
  });
}

const form = document.querySelector("#entryForm");
const dateInput = document.querySelector("#dateInput");
const durationInput = document.querySelector("#durationInput");
const moodInput = document.querySelector("#moodInput");
const notesInput = document.querySelector("#notesInput");
const filterInput = document.querySelector("#filterInput");
const historyList = document.querySelector("#historyList");
const emptyState = document.querySelector("#emptyState");
const recordTemplate = document.querySelector("#recordTemplate");
const typeSummary = document.querySelector("#typeSummary");
const weekStrip = document.querySelector("#weekStrip");

let records = loadRecords();

dateInput.value = toDateInputValue(new Date());
render();

form.addEventListener("submit", (event) => {
  event.preventDefault();

  const formData = new FormData(form);
  const record = {
    id: crypto.randomUUID(),
    date: formData.get("date"),
    type: formData.get("type"),
    duration: Number(formData.get("duration")),
    mood: formData.get("mood"),
    notes: String(formData.get("notes") || "").trim(),
    createdAt: new Date().toISOString(),
  };

  records = [record, ...records];
  saveRecords();
  notesInput.value = "";
  durationInput.value = record.type === "拉伸" ? "20" : "45";
  moodInput.value = "刚好";
  render();
});

document.querySelectorAll("[data-preset]").forEach((button) => {
  button.addEventListener("click", () => {
    notesInput.value = button.dataset.preset;
    notesInput.focus();
  });
});

document.querySelector("#exportButton").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(records, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `练练记-${toDateInputValue(new Date())}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
});

filterInput.addEventListener("change", renderHistory);

historyList.addEventListener("click", (event) => {
  const button = event.target.closest("[data-delete-id]");
  if (!button) return;
  records = records.filter((record) => record.id !== button.dataset.deleteId);
  saveRecords();
  render();
});

document.querySelectorAll('input[name="type"]').forEach((input) => {
  input.addEventListener("change", () => {
    if (input.checked && !notesInput.value.trim()) {
      durationInput.value = input.value === "拉伸" ? "20" : "45";
    }
  });
});

function render() {
  const today = new Date();
  document.querySelector("#totalCount").textContent = records.length;
  document.querySelector("#weekCount").textContent = getThisWeekRecords(today).length;
  document.querySelector("#streakCount").textContent = getStreakCount(today);
  renderWeekStrip(today);
  renderTypeSummary();
  renderHistory();
}

function renderWeekStrip(today) {
  weekStrip.innerHTML = "";
  const weekStart = startOfWeek(today);
  const trainedDates = new Set(records.map((record) => record.date));

  for (let index = 0; index < 7; index += 1) {
    const date = addDays(weekStart, index);
    const dateValue = toDateInputValue(date);
    const pill = document.createElement("div");
    pill.className = `day-pill${trainedDates.has(dateValue) ? " active" : ""}`;
    pill.textContent = weekdayNames[date.getDay()];
    pill.title = `${dateValue}${trainedDates.has(dateValue) ? " 已训练" : ""}`;
    weekStrip.append(pill);
  }
}

function renderTypeSummary() {
  typeSummary.innerHTML = "";
  typeOrder.forEach((type) => {
    const count = records.filter((record) => record.type === type).length;
    const tile = document.createElement("article");
    tile.className = "summary-tile";
    tile.innerHTML = `<span>${type}</span><strong>${count}</strong>`;
    typeSummary.append(tile);
  });
}

function renderHistory() {
  const filter = filterInput.value;
  const visibleRecords = records
    .filter((record) => filter === "全部" || record.type === filter)
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));

  historyList.innerHTML = "";
  emptyState.classList.toggle("hidden", visibleRecords.length > 0);

  visibleRecords.forEach((record) => {
    const item = recordTemplate.content.firstElementChild.cloneNode(true);
    const type = item.querySelector(".record-type");
    type.textContent = record.type;
    type.classList.add(typeClass[record.type]);
    item.querySelector("time").textContent = formatDate(record.date);
    item.querySelector(".record-notes").textContent = record.notes || "没有写内容，只把这次训练记下来了。";
    item.querySelector(".duration").textContent = `${record.duration} 分钟`;
    item.querySelector(".mood").textContent = record.mood;
    item.querySelector(".delete-button").dataset.deleteId = record.id;
    historyList.append(item);
  });
}

function getThisWeekRecords(today) {
  const start = startOfWeek(today);
  const end = addDays(start, 7);
  return records.filter((record) => {
    const date = parseLocalDate(record.date);
    return date >= start && date < end;
  });
}

function getStreakCount(today) {
  const trainedDates = new Set(records.map((record) => record.date));
  let cursor = parseLocalDate(toDateInputValue(today));
  let count = 0;

  while (trainedDates.has(toDateInputValue(cursor))) {
    count += 1;
    cursor = addDays(cursor, -1);
  }

  return count;
}

function loadRecords() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || "[]");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function saveRecords() {
  localStorage.setItem(storageKey, JSON.stringify(records));
}

function startOfWeek(date) {
  const copy = parseLocalDate(toDateInputValue(date));
  const day = copy.getDay() || 7;
  copy.setDate(copy.getDate() - day + 1);
  return copy;
}

function addDays(date, days) {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return copy;
}

function parseLocalDate(value) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function toDateInputValue(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDate(value) {
  const date = parseLocalDate(value);
  return `${date.getMonth() + 1}月${date.getDate()}日 周${weekdayNames[date.getDay()]}`;
}
