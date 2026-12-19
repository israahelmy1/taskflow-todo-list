/* =========================================================
   TaskFlow - script.js
   الملف ده فيه كل منطق التطبيق:
   1) الحالة (State)
   2) التعامل مع Local Storage
   3) العمليات: إضافة / تعديل / حذف / إتمام
   4) الفلترة والبحث والعدادات
   5) رسم الواجهة (Render)
   6) ربط الأحداث (Events)
   ========================================================= */

(function () {
  "use strict";

  /* ---------- 1) الثوابت ---------- */

  // اسم المفتاح اللي بنحفظ بيه المهام في Local Storage
  const STORAGE_KEY = "taskflow.tasks.v1";

  const PRIORITY_LABELS = {
    low: "Low",
    medium: "Medium",
    high: "High"
  };

  /* ---------- 2) الحالة (State) ---------- */
  // كل بيانات التطبيق في مكان واحد
  const state = {
    tasks: [],        // مصفوفة المهام
    filter: "all",    // all | active | completed
    query: "",        // نص البحث
    editingId: null   // id المهمة اللي بنعدلها حاليًا (أو null)
  };

  /* ---------- 3) عناصر الصفحة (DOM) ---------- */
  const els = {
    form: document.getElementById("task-form"),
    titleInput: document.getElementById("task-title"),
    priorityInput: document.getElementById("task-priority"),
    dueInput: document.getElementById("task-due"),
    formError: document.getElementById("form-error"),
    searchInput: document.getElementById("search-input"),
    list: document.getElementById("task-list"),
    emptyState: document.getElementById("empty-state"),
    emptyTitle: document.getElementById("empty-title"),
    emptyText: document.getElementById("empty-text"),
    resetBtn: document.getElementById("reset-btn"),
    clearCompletedBtn: document.getElementById("clear-completed-btn"),
    storageNotice: document.getElementById("storage-notice"),
    summaryText: document.getElementById("summary-text"),
    progressBar: document.getElementById("progress-bar"),
    statTotal: document.getElementById("stat-total"),
    statRemaining: document.getElementById("stat-remaining"),
    statCompleted: document.getElementById("stat-completed"),
    navCountAll: document.getElementById("nav-count-all"),
    navCountActive: document.getElementById("nav-count-active"),
    navCountCompleted: document.getElementById("nav-count-completed"),
    // أزرار الفلترة (في الشريط الجانبي وفي التابات) بنجمعهم مع بعض
    filterButtons: document.querySelectorAll("[data-filter]")
  };

  /* ---------- 4) Local Storage ---------- */

  // تحميل المهام: لو البيانات تالفة أو المتصفح مانع التخزين مش هيكسر التطبيق
  function loadTasks() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];

      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];

      // نتأكد إن كل عنصر شكله سليم قبل ما نستخدمه
      return parsed
        .filter(function (item) {
          return item && typeof item.id === "string" && typeof item.title === "string";
        })
        .map(function (item) {
          return {
            id: item.id,
            title: item.title,
            completed: Boolean(item.completed),
            priority: PRIORITY_LABELS[item.priority] ? item.priority : "medium",
            dueDate: typeof item.dueDate === "string" ? item.dueDate : "",
            createdAt: Number(item.createdAt) || Date.now()
          };
        });
    } catch (error) {
      console.warn("TaskFlow: could not read saved tasks.", error);
      return [];
    }
  }

  // حفظ المهام: لو فشل الحفظ بنظهر تنبيه للمستخدم
  function saveTasks() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.tasks));
      els.storageNotice.hidden = true;
    } catch (error) {
      console.warn("TaskFlow: could not save tasks.", error);
      els.storageNotice.hidden = false;
    }
  }

  /* ---------- 5) أدوات مساعدة ---------- */

  // إنشاء id فريد لكل مهمة
  function createId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  // تحويل "YYYY-MM-DD" إلى تاريخ محلي (بدون مشاكل الـ timezone)
  function parseLocalDate(value) {
    const parts = value.split("-").map(Number);
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }

  function formatDate(value) {
    return parseLocalDate(value).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric"
    });
  }

  // هل التاريخ فات؟ (قبل النهاردة)
  function isOverdue(task) {
    if (!task.dueDate || task.completed) return false;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return parseLocalDate(task.dueDate) < today;
  }

  // إنشاء عنصر HTML بسرعة (بنستخدم textContent عشان نمنع أي كود خبيث)
  function createEl(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  }

  /* ---------- 6) العمليات على المهام ---------- */

  // إضافة مهمة جديدة
  function addTask(title, priority, dueDate) {
    state.tasks.unshift({
      id: createId(),
      title: title,
      completed: false,
      priority: priority,
      dueDate: dueDate,
      createdAt: Date.now()
    });
    saveTasks();
    render();
  }

  // تبديل حالة الإتمام
  function toggleTask(id) {
    const task = state.tasks.find(function (t) { return t.id === id; });
    if (!task) return;
    task.completed = !task.completed;
    saveTasks();
    render();
  }

  // حذف مهمة
  function deleteTask(id) {
    state.tasks = state.tasks.filter(function (t) { return t.id !== id; });
    if (state.editingId === id) state.editingId = null;
    saveTasks();
    render();
  }

  // حفظ تعديل العنوان (بيرجع false لو العنوان فاضي)
  function updateTaskTitle(id, newTitle) {
    const title = newTitle.trim();
    if (!title) return false;

    const task = state.tasks.find(function (t) { return t.id === id; });
    if (!task) return false;

    task.title = title;
    state.editingId = null;
    saveTasks();
    render();
    return true;
  }

  // مسح كل المهام المكتملة
  function clearCompleted() {
    state.tasks = state.tasks.filter(function (t) { return !t.completed; });
    if (state.editingId && !state.tasks.some(function (t) { return t.id === state.editingId; })) {
      state.editingId = null;
    }
    saveTasks();
    render();
  }

  /* ---------- 7) الفلترة والبحث والعدادات ---------- */

  // المهام اللي هتظهر حسب الفلتر + البحث (الاتنين شغالين مع بعض)
  function getVisibleTasks() {
    const query = state.query.trim().toLowerCase();

    return state.tasks.filter(function (task) {
      const matchesFilter =
        state.filter === "all" ||
        (state.filter === "active" && !task.completed) ||
        (state.filter === "completed" && task.completed);

      const matchesQuery = !query || task.title.toLowerCase().includes(query);

      return matchesFilter && matchesQuery;
    });
  }

  function getCounts() {
    const total = state.tasks.length;
    const completed = state.tasks.filter(function (t) { return t.completed; }).length;
    return { total: total, completed: completed, remaining: total - completed };
  }

  function setFilter(filter) {
    state.filter = filter;
    render();
  }

  function resetFilters() {
    state.filter = "all";
    state.query = "";
    els.searchInput.value = "";
    render();
  }

  /* ---------- 8) رسم الواجهة (Render) ---------- */

  // تحديث العدادات والإحصائيات
  function renderCounters() {
    const counts = getCounts();

    els.statTotal.textContent = counts.total;
    els.statRemaining.textContent = counts.remaining;
    els.statCompleted.textContent = counts.completed;

    els.navCountAll.textContent = counts.total;
    els.navCountActive.textContent = counts.remaining;
    els.navCountCompleted.textContent = counts.completed;

    const percent = counts.total ? Math.round((counts.completed / counts.total) * 100) : 0;
    els.progressBar.style.width = percent + "%";

    if (counts.total === 0) {
      els.summaryText.textContent = "Nothing here yet.";
    } else {
      els.summaryText.textContent =
        counts.remaining + " remaining · " + counts.completed + " completed · " + counts.total + " total";
    }

    els.clearCompletedBtn.disabled = counts.completed === 0;
  }

  // تحديث شكل أزرار الفلترة (الشريط الجانبي + التابات) عشان يفضلوا متزامنين
  function renderFilterButtons() {
    els.filterButtons.forEach(function (btn) {
      const isActive = btn.dataset.filter === state.filter;
      btn.classList.toggle("is-active", isActive);

      if (btn.classList.contains("tab")) {
        btn.setAttribute("aria-pressed", String(isActive));
      } else if (isActive) {
        btn.setAttribute("aria-current", "page");
      } else {
        btn.removeAttribute("aria-current");
      }
    });
  }

  // بناء عنصر مهمة واحدة
  function buildTaskItem(task) {
    const li = createEl("li", "task" + (task.completed ? " is-completed" : ""));
    li.dataset.id = task.id;

    // الـ Checkbox
    const checkbox = createEl("input", "task-check");
    checkbox.type = "checkbox";
    checkbox.checked = task.completed;
    checkbox.dataset.action = "toggle";
    checkbox.setAttribute("aria-label", "Mark \"" + task.title + "\" as completed");
    li.appendChild(checkbox);

    const body = createEl("div", "task-body");
    const actions = createEl("div", "task-actions");

    if (state.editingId === task.id) {
      // ----- وضع التعديل -----
      const editInput = createEl("input", "input edit-input");
      editInput.type = "text";
      editInput.value = task.title;
      editInput.maxLength = 120;
      editInput.dataset.role = "edit-input";
      editInput.setAttribute("aria-label", "Edit task title");
      body.appendChild(editInput);

      const saveBtn = createEl("button", "link-btn primary", "Save");
      saveBtn.type = "button";
      saveBtn.dataset.action = "save";

      const cancelBtn = createEl("button", "link-btn", "Cancel");
      cancelBtn.type = "button";
      cancelBtn.dataset.action = "cancel";

      actions.append(saveBtn, cancelBtn);
    } else {
      // ----- الوضع العادي -----
      body.appendChild(createEl("div", "task-title", task.title));

      const meta = createEl("div", "task-meta");

      // بادج الأولوية
      meta.appendChild(
        createEl("span", "badge badge-" + task.priority, PRIORITY_LABELS[task.priority])
      );

      // التاريخ
      if (task.dueDate) {
        meta.appendChild(createEl("span", "due", "Due " + formatDate(task.dueDate)));
      }

      // بادج متأخرة / مكتملة
      if (isOverdue(task)) {
        meta.appendChild(createEl("span", "badge badge-overdue", "Overdue"));
      }
      if (task.completed) {
        meta.appendChild(createEl("span", "badge badge-done", "Completed"));
      }

      body.appendChild(meta);

      const editBtn = createEl("button", "link-btn", "Edit");
      editBtn.type = "button";
      editBtn.dataset.action = "edit";

      const deleteBtn = createEl("button", "link-btn danger", "Delete");
      deleteBtn.type = "button";
      deleteBtn.dataset.action = "delete";

      actions.append(editBtn, deleteBtn);
    }

    li.append(body, actions);
    return li;
  }

  // الحالة الفارغة (إما مفيش مهام خالص أو مفيش نتائج مطابقة)
  function renderEmptyState(visibleCount) {
    if (visibleCount > 0) {
      els.emptyState.hidden = true;
      return;
    }

    els.emptyState.hidden = false;

    if (state.tasks.length === 0) {
      els.emptyTitle.textContent = "No tasks yet";
      els.emptyText.textContent = "Add your first task above to get started.";
      els.resetBtn.hidden = true;
    } else {
      els.emptyTitle.textContent = "No matching tasks";
      els.emptyText.textContent = "Nothing matches your current filter or search. Try a different one.";
      els.resetBtn.hidden = false;
    }
  }

  // الدالة الرئيسية: بترسم كل حاجة من الأول
  function render() {
    const visible = getVisibleTasks();

    els.list.innerHTML = "";
    visible.forEach(function (task) {
      els.list.appendChild(buildTaskItem(task));
    });

    renderCounters();
    renderFilterButtons();
    renderEmptyState(visible.length);

    // لو في مهمة في وضع التعديل نحط عليها الفوكس
    if (state.editingId) {
      const input = els.list.querySelector('[data-role="edit-input"]');
      if (input) {
        input.focus();
        input.select();
      }
    }
  }

  /* ---------- 9) رسائل الخطأ ---------- */

  function showFormError(message) {
    els.formError.textContent = message;
    els.formError.hidden = false;
    els.titleInput.classList.add("is-invalid");
    els.titleInput.setAttribute("aria-invalid", "true");
  }

  function clearFormError() {
    els.formError.hidden = true;
    els.formError.textContent = "";
    els.titleInput.classList.remove("is-invalid");
    els.titleInput.removeAttribute("aria-invalid");
  }

  /* ---------- 10) ربط الأحداث (Events) ---------- */

  // إرسال الفورم (Enter أو زرار Add)
  els.form.addEventListener("submit", function (event) {
    event.preventDefault();

    const title = els.titleInput.value.trim();

    // منع المهام الفاضية أو اللي فيها مسافات بس
    if (!title) {
      showFormError("Please enter a task title.");
      els.titleInput.focus();
      return;
    }

    clearFormError();
    addTask(title, els.priorityInput.value, els.dueInput.value);

    // تفريغ الفورم والرجوع للكتابة
    els.titleInput.value = "";
    els.dueInput.value = "";
    els.priorityInput.value = "medium";
    els.titleInput.focus();
  });

  // اختفاء رسالة الخطأ أول ما المستخدم يبدأ يكتب
  els.titleInput.addEventListener("input", function () {
    if (!els.formError.hidden) clearFormError();
  });

  // البحث المباشر
  els.searchInput.addEventListener("input", function () {
    state.query = els.searchInput.value;
    render();
  });

  // أزرار الفلترة (الشريط الجانبي + التابات)
  els.filterButtons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      setFilter(btn.dataset.filter);
    });
  });

  // زرار مسح الفلاتر من الحالة الفارغة
  els.resetBtn.addEventListener("click", resetFilters);

  // زرار مسح المهام المكتملة
  els.clearCompletedBtn.addEventListener("click", clearCompleted);

  // Event Delegation: مستمع واحد للقائمة كلها بدل مستمع لكل مهمة
  els.list.addEventListener("click", function (event) {
    const target = event.target.closest("[data-action]");
    if (!target) return;

    const item = target.closest(".task");
    if (!item) return;

    const id = item.dataset.id;
    const action = target.dataset.action;

    if (action === "delete") {
      deleteTask(id);
    } else if (action === "edit") {
      state.editingId = id;
      render();
    } else if (action === "cancel") {
      state.editingId = null;
      render();
    } else if (action === "save") {
      const input = item.querySelector('[data-role="edit-input"]');
      if (!updateTaskTitle(id, input.value)) {
        // العنوان فاضي: نوضح الخطأ ونفضل في وضع التعديل
        input.classList.add("is-invalid");
        input.focus();
      }
    }
  });

  // تغيير الـ checkbox
  els.list.addEventListener("change", function (event) {
    const target = event.target;
    if (target.dataset.action !== "toggle") return;
    const item = target.closest(".task");
    if (item) toggleTask(item.dataset.id);
  });

  // اختصارات الكيبورد في وضع التعديل: Enter للحفظ و Escape للإلغاء
  els.list.addEventListener("keydown", function (event) {
    const target = event.target;
    if (target.dataset.role !== "edit-input") return;

    const item = target.closest(".task");
    if (!item) return;

    if (event.key === "Enter") {
      event.preventDefault();
      if (!updateTaskTitle(item.dataset.id, target.value)) {
        target.classList.add("is-invalid");
      }
    } else if (event.key === "Escape") {
      event.preventDefault();
      state.editingId = null;
      render();
    }
  });

  // إزالة علامة الخطأ من حقل التعديل أثناء الكتابة
  els.list.addEventListener("input", function (event) {
    if (event.target.dataset.role === "edit-input") {
      event.target.classList.remove("is-invalid");
    }
  });

  /* ---------- 11) بداية التشغيل ---------- */
  function init() {
    state.tasks = loadTasks();
    render();
  }

  init();
})();