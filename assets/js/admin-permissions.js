(function () {
  const searchInput = document.getElementById("permission-search");
  const searchButton = document.getElementById("permission-search-button");
  const recordsBody = document.getElementById("permission-records");
  const statusElement = document.getElementById("permission-status");
  const permissionNames = ["callbacks", "enquiries", "reviews", "offers"];
  let client = null;
  let isLoading = false;

  function setStatus(message, isError) {
    statusElement.textContent = message;
    statusElement.classList.toggle("is-error", Boolean(isError));
  }

  function addPermissionCheckbox(row, permission, target) {
    const cell = document.createElement("td");
    cell.className = "permission-check";
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.dataset.permission = permission;
    checkbox.checked = target.is_super_admin || target["can_" + permission];
    checkbox.disabled = target.is_super_admin;
    checkbox.setAttribute("aria-label", permission + " tab access for " + (target.email || target.user_id));
    cell.appendChild(checkbox);
    row.appendChild(cell);
  }

  function renderTargets(targets) {
    recordsBody.replaceChildren();
    targets.forEach(function (target) {
      const row = document.createElement("tr");
      row.dataset.userId = target.user_id;
      const accountCell = document.createElement("td");
      accountCell.className = "permission-account";
      accountCell.textContent = target.email || target.user_id;
      row.appendChild(accountCell);
      permissionNames.forEach(function (permission) {
        addPermissionCheckbox(row, permission, target);
      });

      const actionsCell = document.createElement("td");
      const saveButton = document.createElement("button");
      saveButton.type = "button";
      saveButton.className = "button row-action";
      saveButton.dataset.userId = target.user_id;
      saveButton.textContent = target.is_super_admin ? "SQL-managed" : "Save access";
      saveButton.disabled = target.is_super_admin;
      actionsCell.appendChild(saveButton);
      row.appendChild(actionsCell);
      recordsBody.appendChild(row);
    });

    if (!targets.length) {
      const row = document.createElement("tr");
      const cell = document.createElement("td");
      cell.colSpan = 6;
      cell.textContent = searchInput.value.trim()
        ? "No registered accounts match that email."
        : "No tab-specific admin accounts are assigned yet. Search for an account email to grant access.";
      row.appendChild(cell);
      recordsBody.appendChild(row);
    }
  }

  async function loadTargets() {
    if (isLoading || !client) {
      return;
    }
    isLoading = true;
    searchButton.disabled = true;
    setStatus("Loading admin access…");
    try {
      const result = await client.rpc("list_admin_permission_targets", {
        search_term: searchInput.value.trim()
      });
      if (result.error) {
        throw result.error;
      }
      renderTargets(result.data || []);
      setStatus("");
    } catch (error) {
      console.error("Could not load admin permission targets:", error);
      setStatus("Admin access could not be loaded. Please try again.", true);
    } finally {
      isLoading = false;
      searchButton.disabled = false;
    }
  }

  async function savePermissions(button) {
    if (isLoading || !client) {
      return;
    }
    const row = button.closest("tr");
    const checkboxes = Array.from(row.querySelectorAll("input[data-permission]"));
    const selected = {};
    checkboxes.forEach(function (checkbox) {
      selected[checkbox.dataset.permission] = checkbox.checked;
    });

    isLoading = true;
    button.disabled = true;
    setStatus("Saving admin access…");
    try {
      const result = await client.rpc("set_admin_permissions", {
        target_user_id: button.dataset.userId,
        p_callbacks: selected.callbacks,
        p_enquiries: selected.enquiries,
        p_reviews: selected.reviews,
        p_offers: selected.offers
      });
      if (result.error) {
        throw result.error;
      }
      isLoading = false;
      await loadTargets();
      setStatus("Admin access saved.");
    } catch (error) {
      console.error("Could not save admin permissions:", error);
      setStatus("Admin access could not be saved. Please try again.", true);
    } finally {
      isLoading = false;
      button.disabled = false;
    }
  }

  async function initialize() {
    if (!window.R2RAuth) {
      throw new Error("Supabase authentication is unavailable.");
    }
    client = await window.R2RAuth.ready;
    if (!window.R2RAuth.getUser()) {
      return;
    }

    const result = await client.rpc("get_admin_permissions");
    if (result.error) {
      throw result.error;
    }
    if (!result.data || result.data.manage_admins !== true) {
      return;
    }
    await loadTargets();
  }

  searchButton.addEventListener("click", loadTargets);
  searchInput.addEventListener("keydown", function (event) {
    if (event.key === "Enter") {
      loadTargets();
    }
  });
  recordsBody.addEventListener("click", function (event) {
    if (!(event.target instanceof Element)) {
      return;
    }
    const button = event.target.closest("button[data-user-id]");
    if (button && !button.disabled) {
      savePermissions(button);
    }
  });

  initialize().catch(function (error) {
    console.error("Could not initialize admin permission management:", error);
    setStatus("Admin permission management could not be initialized.", true);
  });
}());
