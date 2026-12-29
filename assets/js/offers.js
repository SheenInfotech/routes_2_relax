(function () {
  const section = document.getElementById("limited-time-offers");
  const status = document.getElementById("offers-status");
  const offerSlide = document.getElementById("offer-slide");
  const offerTitle = document.getElementById("offer-title");
  const offerLabel = document.getElementById("offer-label");
  const offerDescription = document.getElementById("offer-description");
  const offerPrice = document.getElementById("offer-price");
  const offerExpiry = document.getElementById("offer-expiry");
  const offerControls = document.getElementById("offer-controls");
  const offerPosition = document.getElementById("offer-position");
  const previousOfferButton = document.getElementById("offer-previous");
  const nextOfferButton = document.getElementById("offer-next");
  const autoPlayToggle = document.getElementById("offer-autoplay-toggle");
  const offerSlider = document.getElementById("offer-slider");
  const popup = document.getElementById("offers-dialog");
  const popupOffers = document.getElementById("popup-offers");
  const popupClose = document.getElementById("offers-dialog-close");
  const marquee = document.getElementById("offer-marquee");
  const marqueeTrack = document.getElementById("offer-marquee-track");
  const marqueeContent = document.getElementById("offer-marquee-content");
  const marqueeDuplicate = document.getElementById("offer-marquee-duplicate");
  const marqueeToggle = document.getElementById("offer-marquee-toggle");

  if (!section || !status || !offerSlide || !offerTitle || !offerLabel || !offerDescription
    || !offerPrice || !offerExpiry || !offerControls || !offerPosition || !previousOfferButton
    || !nextOfferButton || !autoPlayToggle || !offerSlider || !popup || !popupOffers || !popupClose
    || !marquee || !marqueeTrack || !marqueeContent || !marqueeDuplicate || !marqueeToggle) {
    throw new Error("The limited-time offers section is missing required markup.");
  }

  const reducedMotionQuery = window.matchMedia
    ? window.matchMedia("(prefers-reduced-motion: reduce)")
    : { matches: false };
  const offerChangeInterval = 5000;
  let activeOffers = [];
  let activeOfferIndex = 0;
  let autoRotationTimer = null;
  let isAutoRotationPaused = false;
  let isOfferHovered = false;
  let isOfferFocused = false;

  function formatDate(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      return "";
    }
    return date.toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric"
    });
  }

  function createOfferCard(offer) {
    const card = document.createElement("article");
    card.className = "package-offer";

    const copy = document.createElement("div");
    copy.className = "package-offer-copy";
    const details = document.createElement("div");

    const label = document.createElement("span");
    label.className = "active-offer-label";
    label.textContent = "Limited-time offer";
    details.appendChild(label);

    const title = document.createElement("h3");
    title.textContent = offer.title;
    details.appendChild(title);

    const description = document.createElement("p");
    description.textContent = offer.description;
    details.appendChild(description);
    copy.appendChild(details);
    card.appendChild(copy);

    const actions = document.createElement("div");
    actions.className = "package-offer-actions";
    const price = document.createElement("div");
    price.className = "package-offer-price";
    price.appendChild(document.createTextNode(offer.offer_label));

    if (offer.price_label) {
      const priceNote = document.createElement("small");
      priceNote.textContent = offer.price_label;
      price.appendChild(priceNote);
    }

    const expiry = formatDate(offer.ends_at);
    if (expiry) {
      const expiryNote = document.createElement("small");
      expiryNote.textContent = "Offer ends " + expiry;
      price.appendChild(expiryNote);
    }

    const link = document.createElement("a");
    link.className = "button";
    link.href = "contact.html#contact-form";
    link.textContent = "Enquire now";
    actions.appendChild(price);
    actions.appendChild(link);
    card.appendChild(actions);

    return card;
  }

  function createMarqueeItem(offer) {
    const item = document.createElement("span");
    item.setAttribute("role", "listitem");
    item.textContent = offer.title + " — " + offer.offer_label;
    return item;
  }

  function renderActiveOffer() {
    const offer = activeOffers[activeOfferIndex];
    if (!offer) {
      return;
    }

    offerTitle.textContent = offer.title;
    offerLabel.textContent = offer.offer_label;
    offerDescription.textContent = offer.description;
    offerPrice.textContent = offer.price_label || "";
    offerPrice.hidden = !offer.price_label;
    const expiry = formatDate(offer.ends_at);
    offerExpiry.textContent = expiry ? "Offer ends " + expiry : "";
    offerExpiry.hidden = !expiry;
    offerPosition.textContent = (activeOfferIndex + 1) + " of " + activeOffers.length;
    previousOfferButton.disabled = activeOffers.length < 2;
    nextOfferButton.disabled = activeOffers.length < 2;
    autoPlayToggle.disabled = activeOffers.length < 2 || reducedMotionQuery.matches;
    autoPlayToggle.textContent = reducedMotionQuery.matches
      ? "Auto-play off"
      : (isAutoRotationPaused ? "Resume auto-play" : "Pause auto-play");
    autoPlayToggle.setAttribute("aria-pressed", String(isAutoRotationPaused));
  }

  function moveOffer(step) {
    if (activeOffers.length < 2) {
      return;
    }
    activeOfferIndex = (activeOfferIndex + step + activeOffers.length) % activeOffers.length;
    renderActiveOffer();
    syncAutoRotation();
  }

  function syncAutoRotation() {
    if (autoRotationTimer !== null) {
      clearInterval(autoRotationTimer);
      autoRotationTimer = null;
    }

    if (activeOffers.length < 2 || isAutoRotationPaused || isOfferHovered || isOfferFocused
      || reducedMotionQuery.matches || document.hidden || popup.open) {
      return;
    }

    autoRotationTimer = setInterval(function () {
      moveOffer(1);
    }, offerChangeInterval);
  }

  function renderMarquee(offers) {
    marqueeContent.replaceChildren();
    marqueeDuplicate.replaceChildren();
    offers.forEach(function (offer) {
      marqueeContent.appendChild(createMarqueeItem(offer));
      marqueeDuplicate.appendChild(createMarqueeItem(offer));
    });
    marqueeTrack.style.setProperty("--offer-marquee-duration", Math.max(30, offers.length * 9) + "s");
    marquee.hidden = false;
  }

  async function loadOffers() {
    if (!window.R2RAuth) {
      throw new Error("Supabase authentication client is unavailable.");
    }

    const client = await window.R2RAuth.ready;
    const result = await client
      .from("offers")
      .select("id, title, description, offer_label, price_label, starts_at, ends_at, sort_order")
      .eq("active", true)
      .order("sort_order", { ascending: true })
      .order("ends_at", { ascending: true });

    if (result.error) {
      throw result.error;
    }

    activeOffers = result.data || [];
    if (!activeOffers.length) {
      return;
    }

    activeOffers.forEach(function (offer) {
      popupOffers.appendChild(createOfferCard(offer));
    });
    renderActiveOffer();
    offerSlide.hidden = false;
    offerControls.hidden = false;
    section.hidden = false;
    renderMarquee(activeOffers);
    popup.showModal();
    syncAutoRotation();
  }

  previousOfferButton.addEventListener("click", function () {
    moveOffer(-1);
  });
  nextOfferButton.addEventListener("click", function () {
    moveOffer(1);
  });
  autoPlayToggle.addEventListener("click", function () {
    if (reducedMotionQuery.matches) {
      return;
    }
    isAutoRotationPaused = !isAutoRotationPaused;
    renderActiveOffer();
    syncAutoRotation();
  });
  offerSlider.addEventListener("pointerenter", function () {
    isOfferHovered = true;
    syncAutoRotation();
  });
  offerSlider.addEventListener("pointerleave", function () {
    isOfferHovered = false;
    syncAutoRotation();
  });
  offerSlider.addEventListener("focusin", function () {
    isOfferFocused = true;
    syncAutoRotation();
  });
  offerSlider.addEventListener("focusout", function (event) {
    isOfferFocused = offerSlider.contains(event.relatedTarget);
    syncAutoRotation();
  });
  document.addEventListener("visibilitychange", syncAutoRotation);
  if (reducedMotionQuery.addEventListener) {
    reducedMotionQuery.addEventListener("change", function () {
      renderActiveOffer();
      syncAutoRotation();
    });
  }
  marqueeToggle.addEventListener("click", function () {
    const isPaused = marquee.classList.toggle("is-paused");
    marqueeToggle.setAttribute("aria-pressed", String(isPaused));
    marqueeToggle.textContent = isPaused ? "Resume" : "Pause";
  });
  popupClose.addEventListener("click", function () {
    popup.close();
  });
  popup.addEventListener("close", syncAutoRotation);
  popup.addEventListener("click", function (event) {
    if (event.target === popup) {
      popup.close();
    }
  });

  loadOffers().catch(function (error) {
    console.error("Could not load active offers:", error);
    status.textContent = "Current offers are temporarily unavailable.";
    section.hidden = false;
  });
}());
