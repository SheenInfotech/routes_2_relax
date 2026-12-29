(function () {
  const form = document.getElementById("offer-form");
  const formHeading = document.getElementById("offer-form-heading");
  const formStatus = document.getElementById("offer-form-status");
  const saveButton = document.getElementById("offer-save");
  const cancelButton = document.getElementById("offer-cancel-edit");
  const titleInput = document.getElementById("offer-title");
  const descriptionInput = document.getElementById("offer-description");
  const labelInput = document.getElementById("offer-label");
  const priceLabelInput = document.getElementById("offer-price-label");
  const startsAtInput = document.getElementById("offer-starts-at");
  const endsAtInput = document.getElementById("offer-ends-at");
  const sortOrderInput = document.getElementById("offer-sort-order");
  const activeInput = document.getElementById("offer-active");
  const recordsBody = document.getElementById("offers-records");
  const countElement = document.getElementById("offers-count");
  const moreButton = document.getElementById("offers-more");
  const refreshButton = document.getElementById("offers-refresh");
  const stateFilter = document.getElementById("offer-state-filter");
  const searchInput = document.getElementById("admin-search");
  const pageSize = 100;
  const newOfferWindow = 24 * 60 * 60 * 1000;
  const selectFields = "id, title, description, offer_label, price_label, active, starts_at, ends_at, sort_order, created_at";
  let client = null;
  let offers = [];
  let offset = 0;
  let hasMore = true;
  let isLoading = false;
  let editingId = null;

  function setStatus(message, isError) {
    formStatus.textContent = message;
    formStatus.classList.toggle("is-error", Boolean(isError));
  }

  function isNewOffer(offer) {
    const createdAt = new Date(offer.created_at).getTime();
    const age = Date.now() - createdAt;
    return Number.isFinite(createdAt) && age >= 0 && age < newOfferWindow;
  }

  function localDateTimeValue(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      return "";
    }
    date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
    return date.toISOString().slice(0, 16);
  }

  function setDateDefaults() {
    const starts = new Date();
    const ends = new Date(starts.getTime() + 7 * 24 * 60 * 60 * 1000);
    startsAtInput.value = localDateTimeValue(starts);
    endsAtInput.value = localDateTimeValue(ends);
  }

  function resetForm() {
    form.reset();
    editingId = null;
    formHeading.textContent = "Create an offer";
    saveButton.textContent = "Create offer";
    cancelButton.hidden = true;
    setDateDefaults();
    setStatus("");
  }

  function offerState(offer) {
    if (!offer.active) {
      return "inactive";
    }
    const now = Date.now();
    if (new Date(offer.starts_at).getTime() > now) {
      return "scheduled";
    }
    if (new Date(offer.ends_at).getTime() <= now) {
      return "expired";
    }
    return "live";
  }

  function formatDate(value) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString();
  }

  function addCell(row, value) {
    const cell = document.createElement("td");
    cell.textContent = value === null || value === undefined || value === "" ? "—" : String(value);
    row.appendChild(cell);
    return cell;
  }

  function renderOffers() {
    const query = searchInput.value.trim().toLocaleLowerCase();
    const selectedState = stateFilter.value;
    const filteredOffers = offers.filter(function (offer) {
      const state = offerState(offer);
      const matchesState = selectedState === "all" || state === selectedState;
      const matchesText = !query || Object.keys(offer).some(function (key) {
        const value = offer[key];
        return value !== null && value !== undefined
          && String(value).toLocaleLowerCase().includes(query);
      });
      return matchesState && matchesText;
    });

    recordsBody.replaceChildren();
    filteredOffers.forEach(function (offer) {
      const row = document.createElement("tr");
      const isNew = isNewOffer(offer);
      if (isNew) {
        row.classList.add("needs-attention");
      }
      addCell(row, offer.title);
      addCell(row, offer.offer_label);
      addCell(row, offer.price_label);
      addCell(row, formatDate(offer.starts_at));
      addCell(row, formatDate(offer.ends_at));

      const stateCell = addCell(row, "");
      const statePill = document.createElement("span");
      statePill.className = "status-pill";
      statePill.textContent = offerState(offer);
      stateCell.appendChild(statePill);
      if (isNew) {
        const newPill = document.createElement("span");
        newPill.className = "attention-pill";
        newPill.textContent = "New";
        stateCell.appendChild(newPill);
      }

      const actions = document.createElement("td");
      const editButton = document.createElement("button");
      editButton.type = "button";
      editButton.className = "button row-action";
      editButton.dataset.action = "edit";
      editButton.dataset.id = offer.id;
      editButton.textContent = "Edit";
      actions.appendChild(editButton);

      const toggleButton = document.createElement("button");
      toggleButton.type = "button";
      toggleButton.className = "button button-outline row-action";
      toggleButton.dataset.action = "toggle";
      toggleButton.dataset.id = offer.id;
      toggleButton.textContent = offer.active ? "Deactivate" : "Activate";
      actions.appendChild(toggleButton);
      row.appendChild(actions);
      recordsBody.appendChild(row);
    });

    if (!filteredOffers.length) {
      const row = document.createElement("tr");
      const cell = addCell(row, offers.length ? "No offers match these filters." : "No offers have been created.");
      cell.colSpan = 7;
      recordsBody.appendChild(row);
    }

    countElement.textContent = filteredOffers.length + " shown · " + offers.length + " loaded";
    moreButton.hidden = !hasMore;
  }

  async function loadOffersPage(append) {
    const start = append ? offset : 0;
    const result = await client
      .from("offers")
      .select(selectFields)
      .order("sort_order", { ascending: true })
      .order("ends_at", { ascending: true })
      .range(start, start + pageSize - 1);
    if (result.error) {
      throw result.error;
    }

    const page = result.data || [];
    offers = append ? offers.concat(page) : page;
    offset = start + page.length;
    hasMore = page.length === pageSize;
    renderOffers();
  }

  async function refreshOffers() {
    if (isLoading || !client) {
      return;
    }
    isLoading = true;
    refreshButton.disabled = true;
    moreButton.disabled = true;
    setStatus("Loading offers…");
    try {
      await loadOffersPage(false);
      setStatus("");
    } catch (error) {
      console.error("Could not load admin offers:", error);
      setStatus("Offers could not be loaded. Please try again.", true);
    } finally {
      isLoading = false;
      refreshButton.disabled = false;
      moreButton.disabled = false;
    }
  }

  async function loadOlderOffers() {
    if (isLoading || !hasMore || !client) {
      return;
    }
    isLoading = true;
    moreButton.disabled = true;
    setStatus("Loading older offers…");
    try {
      await loadOffersPage(true);
      setStatus("");
    } catch (error) {
      console.error("Could not load older offers:", error);
      setStatus("Older offers could not be loaded. Please try again.", true);
    } finally {
      isLoading = false;
      moreButton.disabled = false;
    }
  }

  function editOffer(offer) {
    editingId = offer.id;
    titleInput.value = offer.title;
    descriptionInput.value = offer.description;
    labelInput.value = offer.offer_label;
    priceLabelInput.value = offer.price_label || "";
    startsAtInput.value = localDateTimeValue(offer.starts_at);
    endsAtInput.value = localDateTimeValue(offer.ends_at);
    sortOrderInput.value = offer.sort_order;
    activeInput.checked = offer.active;
    formHeading.textContent = "Edit offer";
    saveButton.textContent = "Save changes";
    cancelButton.hidden = false;
    setStatus("");
    titleInput.focus();
  }

  async function toggleOffer(offer, button) {
    button.disabled = true;
    try {
      const result = await client
        .from("offers")
        .update({ active: !offer.active })
        .eq("id", offer.id)
        .select("id, active")
        .single();
      if (result.error) {
        throw result.error;
      }

      offer.active = result.data.active;
      renderOffers();
      setStatus(offer.active ? "Offer activated." : "Offer deactivated.");
    } catch (error) {
      console.error("Could not change offer activation:", error);
      setStatus("Offer activation could not be changed. Please try again.", true);
      button.disabled = false;
    }
  }

  function getFormPayload() {
    startsAtInput.setCustomValidity("");
    endsAtInput.setCustomValidity("");
    sortOrderInput.setCustomValidity("");

    const startsAt = new Date(startsAtInput.value);
    const endsAt = new Date(endsAtInput.value);
    if (Number.isNaN(startsAt.getTime())) {
      startsAtInput.setCustomValidity("Enter a valid start date and time.");
    } else if (Number.isNaN(endsAt.getTime())) {
      endsAtInput.setCustomValidity("Enter a valid end date and time.");
    } else if (endsAt <= startsAt) {
      endsAtInput.setCustomValidity("The end date must be after the start date.");
    }

    const sortOrder = Number(sortOrderInput.value || 0);
    if (!Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > 10000) {
      sortOrderInput.setCustomValidity("Display order must be a whole number from 0 to 10000.");
    }
    if (!form.reportValidity()) {
      return null;
    }

    return {
      title: titleInput.value.trim(),
      description: descriptionInput.value.trim(),
      offer_label: labelInput.value.trim(),
      price_label: priceLabelInput.value.trim() || null,
      active: activeInput.checked,
      starts_at: startsAt.toISOString(),
      ends_at: endsAt.toISOString(),
      sort_order: sortOrder
    };
  }

  async function saveOffer(event) {
    event.preventDefault();
    const payload = getFormPayload();
    if (!payload || !client) {
      return;
    }

    const wasEditing = Boolean(editingId);
    saveButton.disabled = true;
    cancelButton.disabled = true;
    setStatus(wasEditing ? "Saving changes…" : "Creating offer…");
    try {
      const result = wasEditing
        ? await client.from("offers").update(payload).eq("id", editingId).select(selectFields).single()
        : await client.from("offers").insert(payload).select(selectFields).single();
      if (result.error) {
        throw result.error;
      }

      resetForm();
      setStatus(wasEditing ? "Offer updated." : "Offer created.");
      try {
        await loadOffersPage(false);
      } catch (error) {
        console.error("Offer saved, but the list could not be refreshed:", error);
        setStatus("Offer saved, but the list could not be refreshed. Use Refresh offers.", true);
      }
    } catch (error) {
      console.error("Could not save offer:", error);
      const message = error && typeof error.message === "string" && error.message.trim()
        ? error.message.trim()
        : "Unknown database error.";
      setStatus("Offer could not be saved: " + message, true);
    } finally {
      saveButton.disabled = false;
      cancelButton.disabled = false;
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
    if (!result.data || result.data.offers !== true) {
      return;
    }

    await refreshOffers();
  }

  form.addEventListener("submit", saveOffer);
  cancelButton.addEventListener("click", resetForm);
  recordsBody.addEventListener("click", function (event) {
    if (!(event.target instanceof Element)) {
      return;
    }
    const button = event.target.closest("button[data-action][data-id]");
    if (!button) {
      return;
    }
    const offer = offers.find(function (item) {
      return item.id === button.dataset.id;
    });
    if (!offer) {
      return;
    }
    if (button.dataset.action === "edit") {
      editOffer(offer);
    } else if (button.dataset.action === "toggle") {
      toggleOffer(offer, button);
    }
  });
  searchInput.addEventListener("input", renderOffers);
  stateFilter.addEventListener("change", renderOffers);
  refreshButton.addEventListener("click", refreshOffers);
  moreButton.addEventListener("click", loadOlderOffers);
  setDateDefaults();

  initialize().catch(function (error) {
    console.error("Could not initialize admin offer management:", error);
    setStatus("Offers could not be initialized. Verify admin access and database setup.", true);
  });
}());
