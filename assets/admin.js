(function () {
  const statusElement = document.getElementById("admin-status");
  const content = document.getElementById("admin-content");
  const searchInput = document.getElementById("admin-search");
  const statusFilter = document.getElementById("admin-status-filter");
  const statusFilterField = document.getElementById("admin-status-filter-field");
  const reviewStatusFilter = document.getElementById("review-status-filter");
  const refreshButton = document.getElementById("admin-refresh");
  const accountEmail = document.getElementById("admin-account-email");
  const accountAccess = document.getElementById("admin-account-access");
  const tabs = Array.from(document.querySelectorAll('[role="tab"]'));
  const pageSize = 100;
  const queues = {
    callback_requests: {
      body: document.getElementById("callbacks-records"),
      count: document.getElementById("callbacks-count"),
      more: document.getElementById("callbacks-more"),
      select: "id, name, phone, best_time, trip, status, created_at",
      records: [],
      offset: 0,
      hasMore: true
    },
    enquiries: {
      body: document.getElementById("enquiries-records"),
      count: document.getElementById("enquiries-count"),
      more: document.getElementById("enquiries-more"),
      select: "id, name, phone, email, package_name, preferred_date, date_flexibility, adults, children, infants, message, status, created_at",
      records: [],
      offset: 0,
      hasMore: true
    },
    reviews: {
      body: document.getElementById("reviews-records"),
      count: document.getElementById("reviews-count"),
      more: document.getElementById("reviews-more"),
      select: "id, display_name, rating, package_name, feedback, approved, created_at",
      records: [],
      offset: 0,
      hasMore: true
    }
  };
  let client = null;
  let permissions = null;
  let requestInProgress = false;

  function setStatus(message, isError) {
    statusElement.textContent = message;
    statusElement.classList.toggle("is-error", Boolean(isError));
  }

  function addCell(row, value, className) {
    const cell = document.createElement("td");
    cell.textContent = value === null || value === undefined || value === "" ? "—" : String(value);
    if (className) {
      cell.className = className;
    }
    row.appendChild(cell);
    return cell;
  }

  function formatDate(value) {
    if (!value) {
      return "—";
    }
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString();
  }

  function matchesSearch(record) {
    const query = searchInput.value.trim().toLocaleLowerCase();
    return !query || Object.keys(record).some(function (key) {
      const value = record[key];
      return value !== null && value !== undefined
        && String(value).toLocaleLowerCase().includes(query);
    });
  }

  function matchesQueueFilters(record) {
    return (statusFilter.value === "all" || record.status === statusFilter.value)
      && matchesSearch(record);
  }

  function addStatusCell(row, value, needsAttention) {
    const cell = addCell(row, "");
    const statusPill = document.createElement("span");
    statusPill.className = "status-pill";
    statusPill.textContent = value;
    cell.appendChild(statusPill);
    if (needsAttention) {
      row.classList.add("needs-attention");
      const attentionPill = document.createElement("span");
      attentionPill.className = "attention-pill";
      attentionPill.textContent = "Needs attention";
      cell.appendChild(attentionPill);
    }
  }

  function addActionButton(row, tableName, record) {
    const actionCell = document.createElement("td");
    const actionButton = document.createElement("button");
    actionButton.type = "button";
    actionButton.className = "button row-action";
    actionButton.dataset.table = tableName;
    actionButton.dataset.id = record.id;
    if (tableName === "reviews") {
      actionButton.dataset.approved = String(!record.approved);
      actionButton.textContent = record.approved ? "Unapprove" : "Approve";
    } else {
      actionButton.dataset.nextStatus = record.status === "resolved" ? "open" : "resolved";
      actionButton.textContent = record.status === "resolved" ? "Reopen" : "Mark resolved";
    }
    actionCell.appendChild(actionButton);
    row.appendChild(actionCell);
  }

  function renderQueue(tableName) {
    const queue = queues[tableName];
    const records = queue.records.filter(matchesQueueFilters);
    queue.body.replaceChildren();

    records.forEach(function (record) {
      const row = document.createElement("tr");
      if (tableName === "callback_requests") {
        addCell(row, record.name);
        addCell(row, record.phone);
        addCell(row, record.best_time);
        addCell(row, record.trip, "details");
        addCell(row, formatDate(record.created_at));
      } else {
        addCell(row, record.name);
        addCell(row, record.phone);
        addCell(row, record.email);
        addCell(row, record.package_name, "details");
        addCell(row, [record.preferred_date, record.date_flexibility].filter(Boolean).join(" · "));
        addCell(row, "Adults: " + record.adults + ", children: " + record.children + ", infants: " + record.infants);
        addCell(row, record.message, "details");
        addCell(row, formatDate(record.created_at));
      }

      addStatusCell(row, record.status, record.status === "open");
      addActionButton(row, tableName, record);
      queue.body.appendChild(row);
    });

    if (!records.length) {
      const row = document.createElement("tr");
      const message = queue.records.length ? "No records match these filters." : "No records loaded.";
      const cell = addCell(row, message);
      cell.colSpan = tableName === "callback_requests" ? 7 : 10;
      queue.body.appendChild(row);
    }

    queue.count.textContent = records.length + " shown · " + queue.records.length + " loaded";
    queue.more.hidden = !queue.hasMore;
  }

  function renderReviews() {
    const queue = queues.reviews;
    const selectedStatus = reviewStatusFilter.value;
    const records = queue.records.filter(function (record) {
      const matchesStatus = selectedStatus === "all"
        || (selectedStatus === "approved" && record.approved)
        || (selectedStatus === "pending" && !record.approved);
      return matchesStatus && matchesSearch(record);
    });
    queue.body.replaceChildren();

    records.forEach(function (record) {
      const row = document.createElement("tr");
      addCell(row, record.display_name || "Verified traveller");
      addCell(row, "★".repeat(Number(record.rating)) + " (" + record.rating + "/5)");
      addCell(row, record.package_name, "details");
      addCell(row, record.feedback, "details");
      addCell(row, formatDate(record.created_at));
      addStatusCell(row, record.approved ? "Approved" : "Pending", !record.approved);
      addActionButton(row, "reviews", record);
      queue.body.appendChild(row);
    });

    if (!records.length) {
      const row = document.createElement("tr");
      const message = queue.records.length ? "No reviews match these filters." : "No reviews loaded.";
      const cell = addCell(row, message);
      cell.colSpan = 7;
      queue.body.appendChild(row);
    }

    queue.count.textContent = records.length + " shown · " + queue.records.length + " loaded";
    queue.more.hidden = !queue.hasMore;
  }

  function renderAll() {
    renderQueue("callback_requests");
    renderQueue("enquiries");
    renderReviews();
  }

  async function loadPage(tableName, append) {
    const queue = queues[tableName];
    const start = append ? queue.offset : 0;
    const result = await client
      .from(tableName)
      .select(queue.select)
      .order("created_at", { ascending: false })
      .range(start, start + pageSize - 1);
    if (result.error) {
      throw result.error;
    }

    queue.records = append ? queue.records.concat(result.data || []) : (result.data || []);
    queue.offset = start + (result.data || []).length;
    queue.hasMore = (result.data || []).length === pageSize;
    if (tableName === "reviews") {
      renderReviews();
    } else {
      renderQueue(tableName);
    }
  }

  async function refreshInbox() {
    if (requestInProgress) {
      return;
    }
    requestInProgress = true;
    refreshButton.disabled = true;
    setStatus("Loading permitted admin records…");
    try {
      const tables = [
        ["callback_requests", "callbacks"],
        ["enquiries", "enquiries"],
        ["reviews", "reviews"]
      ].filter(function (entry) {
        return permissions[entry[1]];
      });
      await Promise.all(tables.map(function (entry) {
        return loadPage(entry[0], false);
      }));
      setStatus("");
    } catch (error) {
      console.error("Could not load the admin inbox:", error);
      setStatus("The inbox could not be loaded. Check your connection and try again.", true);
    } finally {
      requestInProgress = false;
      refreshButton.disabled = false;
    }
  }

  async function loadOlder(tableName, button) {
    if (requestInProgress || !queues[tableName].hasMore) {
      return;
    }
    requestInProgress = true;
    button.disabled = true;
    setStatus("Loading older records…");
    try {
      await loadPage(tableName, true);
      setStatus("");
    } catch (error) {
      console.error("Could not load older admin records:", error);
      setStatus("Older records could not be loaded. Please try again.", true);
    } finally {
      requestInProgress = false;
      button.disabled = false;
    }
  }

  async function updateRecord(tableName, id, changes, button) {
    button.disabled = true;
    try {
      const result = await client
        .from(tableName)
        .update(changes)
        .eq("id", id)
        .select(tableName === "reviews" ? "id, approved" : "id, status")
        .single();
      if (result.error) {
        throw result.error;
      }

      const record = queues[tableName].records.find(function (item) {
        return item.id === id;
      });
      if (record) {
        const key = tableName === "reviews" ? "approved" : "status";
        record[key] = result.data[key];
      }
      if (tableName === "reviews") {
        renderReviews();
        setStatus(result.data.approved ? "Review approved and published." : "Review unapproved and hidden.");
      } else {
        renderQueue(tableName);
        setStatus("Record status updated.");
      }
    } catch (error) {
      console.error("Could not update admin record:", error);
      setStatus("The record could not be updated. Please try again.", true);
      button.disabled = false;
    }
  }

  function activateTab(tab, shouldFocus) {
    if (tab.hidden) {
      return;
    }
    tabs.forEach(function (candidate) {
      const isSelected = candidate === tab;
      candidate.setAttribute("aria-selected", String(isSelected));
      candidate.tabIndex = isSelected ? 0 : -1;
      document.getElementById(candidate.getAttribute("aria-controls")).hidden = !isSelected;
    });
    statusFilterField.hidden = tab.id !== "callbacks-tab" && tab.id !== "enquiries-tab";
    if (shouldFocus) {
      tab.focus();
    }
  }

  async function initialize() {
    if (!window.R2RAuth) {
      throw new Error("Supabase authentication is unavailable.");
    }

    client = await window.R2RAuth.ready;
    const currentUser = window.R2RAuth.getUser();
    if (!currentUser) {
      window.location.replace("index.html#login");
      return;
    }

    const accessResult = await client.rpc("get_admin_permissions");
    if (accessResult.error) {
      throw accessResult.error;
    }
    permissions = accessResult.data;
    if (!permissions || typeof permissions !== "object"
      || !["callbacks", "enquiries", "reviews", "offers", "manage_admins"]
        .some(function (permission) { return permissions[permission] === true; })) {
      setStatus("Access denied. This account is not approved for the admin inbox.", true);
      return;
    }

    accountEmail.textContent = currentUser.email || "Email unavailable";
    const permissionLabels = [
      ["callbacks", "Callback requests"],
      ["enquiries", "Trip enquiries"],
      ["reviews", "Reviews"],
      ["offers", "Offers"]
    ];
    const accessSummary = permissions.manage_admins === true
      ? "Super-admin · Full access"
      : permissionLabels.filter(function (entry) {
        return permissions[entry[0]] === true;
      }).map(function (entry) {
        return entry[1];
      }).join(", ");
    accountAccess.textContent = accessSummary;

    tabs.forEach(function (tab) {
      tab.hidden = permissions[tab.dataset.permission] !== true;
    });
    content.hidden = false;
    const firstAvailableTab = tabs.find(function (tab) {
      return !tab.hidden;
    });
    activateTab(firstAvailableTab, false);
    await refreshInbox();
  }

  searchInput.addEventListener("input", renderAll);
  statusFilter.addEventListener("change", renderAll);
  reviewStatusFilter.addEventListener("change", renderReviews);
  refreshButton.addEventListener("click", refreshInbox);
  tabs.forEach(function (tab) {
    tab.addEventListener("click", function () {
      activateTab(tab, false);
    });
    tab.addEventListener("keydown", function (event) {
      const availableTabs = tabs.filter(function (candidate) {
        return !candidate.hidden;
      });
      const currentIndex = availableTabs.indexOf(tab);
      if (currentIndex < 0) {
        return;
      }
      let nextIndex = currentIndex;
      if (event.key === "ArrowRight") {
        nextIndex = (currentIndex + 1) % availableTabs.length;
      } else if (event.key === "ArrowLeft") {
        nextIndex = (currentIndex - 1 + availableTabs.length) % availableTabs.length;
      } else if (event.key === "Home") {
        nextIndex = 0;
      } else if (event.key === "End") {
        nextIndex = availableTabs.length - 1;
      } else {
        return;
      }
      event.preventDefault();
      activateTab(availableTabs[nextIndex], true);
    });
  });

  Object.keys(queues).forEach(function (tableName) {
    queues[tableName].more.addEventListener("click", function (event) {
      loadOlder(tableName, event.currentTarget);
    });
  });

  content.addEventListener("click", function (event) {
    if (!(event.target instanceof Element)) {
      return;
    }
    const button = event.target.closest("button[data-table][data-id]");
    if (!button || !Object.prototype.hasOwnProperty.call(queues, button.dataset.table)) {
      return;
    }
    if (button.dataset.table === "reviews") {
      updateRecord("reviews", button.dataset.id, {
        approved: button.dataset.approved === "true"
      }, button);
    } else {
      updateRecord(button.dataset.table, button.dataset.id, {
        status: button.dataset.nextStatus
      }, button);
    }
  });

  initialize().catch(function (error) {
    console.error("Could not verify admin access:", error);
    setStatus("Admin access could not be verified. Please sign in and try again.", true);
  });
}());
