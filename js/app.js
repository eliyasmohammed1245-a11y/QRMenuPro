    const BUSINESS_ID = QRMenuConfig.resolveBusinessId();

    let menuData = null;
    let selectedCategoryId = null;

    document.addEventListener("DOMContentLoaded", loadMenu);
    function imageSrc(url, w) {
      if (!url || /^(data|blob):/.test(url)) return url;
      const m = url.match(/drive\.google\.com\/(?:file\/d\/|uc\?[^#]*?id=|open\?id=|thumbnail\?[^#]*?id=)([\w-]+)/);
      return m ? "https://lh3.googleusercontent.com/d/" + m[1] + "=w" + (w || 1000) : url;
    }

    function el(tag, cls, text) {
      const n = document.createElement(tag);
      if (cls) n.className = cls;
      if (text != null) n.textContent = text;
      return n;
    }

    // ---------- data normalisation (tolerates older / alternative field names) ----------
    function pick() {
      for (let i = 0; i < arguments.length; i++) {
        const v = arguments[i];
        if (v !== undefined && v !== null && String(v).trim() !== "") return String(v).trim();
      }
      return "";
    }

    function pad2(n) { return (n < 10 ? "0" : "") + n; }

    // Accepts "08:00", "8:00:00", "8:00 AM", "8 PM", ISO "...T08:00:00", or a Sheets time fraction.
    // Returns 24-hour "HH:MM", or "" when it cannot be understood.
    function normalizeTime(v) {
      if (v === undefined || v === null) return "";
      if (typeof v === "number") {
        if (!isFinite(v) || v < 0 || v >= 1) return "";
        const t = Math.round(v * 1440) % 1440;
        return pad2(Math.floor(t / 60)) + ":" + pad2(t % 60);
      }
      const str = String(v).trim();
      if (!str) return "";
      let h, mi, ap = "", m;
      if ((m = str.match(/T(\d{1,2}):(\d{2})/))) {
        h = +m[1]; mi = +m[2];
      } else if ((m = str.match(/^(\d{1,2}):(\d{2})(?::\d{2}(?:\.\d+)?)?\s*([ap])\.?m?\.?$/i)) ||
                 (m = str.match(/^(\d{1,2}):(\d{2})(?::\d{2}(?:\.\d+)?)?()$/)) ) {
        h = +m[1]; mi = +m[2]; ap = (m[3] || "").toLowerCase();
      } else if ((m = str.match(/^(\d{1,2})\s*([ap])\.?m?\.?$/i))) {
        h = +m[1]; mi = 0; ap = m[2].toLowerCase();
      } else {
        return "";
      }
      if (ap) {
        if (h < 1 || h > 12) return "";
        if (ap === "p" && h < 12) h += 12;
        if (ap === "a" && h === 12) h = 0;
      }
      if (h > 23 || mi > 59) return "";
      return pad2(h) + ":" + pad2(mi);
    }

    function parseBranches(v) {
      let list = v;
      if (typeof list === "string") {
        if (!list.trim()) return [];
        try { list = JSON.parse(list); } catch (e) { return []; }
      }
      if (!Array.isArray(list)) return [];
      return list
        .map(function(x) { return { name: pick(x && x.name), address: pick(x && x.address) }; })
        .filter(function(x) { return x.name || x.address; });
    }

    function normalizeBusiness(raw) {
      const b = raw && typeof raw === "object" ? raw : {};
      return Object.assign({}, b, {
        name: pick(b.name, b.restaurantName),
        description: pick(b.description, b.welcomeMessage),
        about: pick(b.about, b.aboutText, b.aboutUs),
        phone: pick(b.phone, b.phoneNumber),
        address: pick(b.address),
        opensAt: normalizeTime(b.opensAt) || normalizeTime(b.openTime),
        closesAt: normalizeTime(b.closesAt) || normalizeTime(b.closeTime),
        openingHours: pick(b.openingHours),
        instagram: pick(b.instagram),
        facebook: pick(b.facebook),
        tikTok: pick(b.tikTok, b.tiktok),
        branches: parseBranches(b.branches),
        logo: pick(b.logo, b.logoUrl),
        coverImage: pick(b.coverImage, b.cover)
      });
    }

    let lastRaw = "";

    function renderAll(data) {
      menuData = Object.assign({}, data, {
        business: normalizeBusiness(data && data.business),
        items: (data && Array.isArray(data.items)) ? data.items : []
      });
      applyRestaurantDetails();
      renderHomeCategories();
      renderHomeMenu(menuData.items);
      renderCategories();
      renderPayments();
    }

    // isRefresh === true -> silent background refresh (no cache paint, no error screen)
    function loadMenu(isRefresh) {
      const silent = isRefresh === true;

      // show the last saved menu instantly, then refresh quietly
      if (!silent) {
        try {
          const cached = JSON.parse(
            localStorage.getItem("menuCache_" + BUSINESS_ID) || "null"
          );
          if (cached && cached.success) {
            lastRaw = JSON.stringify(cached);
            renderAll(cached);
          }
        } catch (e) {}
      }

      QRMenuAPI.getPublicMenu(BUSINESS_ID)
        .then(function(data) {

          if (!data || !data.success) {
            if (menuData || silent) return;
            showError("Could not load restaurant menu.");
            return;
          }

          // the server response is always the source of truth for restaurant details
          const raw = JSON.stringify(data);
          if (raw !== lastRaw) {
            lastRaw = raw;
            try {
              renderAll(data);
            } catch (e) {
              console.error(e);
              if (!menuData) showError("Could not display the menu.");
              return;
            }
          }

          try {
            localStorage.setItem("menuCache_" + BUSINESS_ID, raw);
          } catch (e) {}

        })
        .catch(function(error) {
          if (menuData || silent) return;
          showError((error && error.message) || "Something went wrong.");
        });
    }

    function applyRestaurantDetails() {

      const b = menuData.business;

      document.documentElement.style.setProperty(
        "--primary", b.primaryColor || "#202B46"
      );

      document.getElementById("restaurantName").textContent =
        b.name || "Our Restaurant";

      document.getElementById("restaurantDescription").textContent =
        b.description || "Discover our delicious menu.";

      renderAbout(b);

      if (b.logo) {
        const logoEl = document.getElementById("restaurantLogo");
        logoEl.referrerPolicy = "no-referrer";
        logoEl.onerror = function() {
          logoEl.style.display = "none";
          document.getElementById("logoPlaceholder").style.display = "flex";
        };
        logoEl.src = imageSrc(b.logo, 300);
        document.getElementById("restaurantLogo").style.display = "block";
        document.getElementById("logoPlaceholder").style.display = "none";
      } else {
        document.getElementById("logoPlaceholder").textContent =
          (b.name || "R").charAt(0).toUpperCase();
      }

      if (b.coverImage) {
        document.getElementById("restaurantHero").style.backgroundImage =
          "url('" + imageSrc(b.coverImage, 1000).replace(/'/g, "%27") + "')";
      }

    }

    function renderHomeCategories() {

      const container = document.getElementById("homeCategories");
      container.innerHTML = "";

      addCategoryChip("All", null, true);

      menuData.categories.forEach(category => {
        addCategoryChip(category.name, category.id, false);
      });

    }

    function addCategoryChip(name, id, active) {

      const container = document.getElementById("homeCategories");

      const button = document.createElement("button");
      button.className = "category-chip" + (active ? " active" : "");
      button.textContent = name;

      button.onclick = function() {

        document.querySelectorAll(".category-chip").forEach(chip => {
          chip.classList.remove("active");
        });

        button.classList.add("active");

        document.getElementById("searchInput").value = "";

        const filtered = id === null
          ? menuData.items
          : menuData.items.filter(
              item => String(item.categoryId) === String(id)
            );

        renderHomeMenu(filtered);

      };

      container.appendChild(button);
    }

    function renderCategories() {

      const container = document.getElementById("categoryList");
      container.innerHTML = "";

      if (!menuData.categories.length) {
        container.innerHTML = '<div class="empty-message">No categories available yet.</div>';
        return;
      }

      const grid = el("div", "cat-grid");

      menuData.categories.forEach(category => {

        const items = menuData.items.filter(
          item => String(item.categoryId) === String(category.id)
        );
        const photo = category.image || category.imageUrl ||
          (items.find(item => item.image) || {}).image || "";

        const tile = el("button", "cat-tile");
        tile.type = "button";

        if (photo) {
          const img = document.createElement("img");
          img.alt = "";
          img.loading = "lazy";
          img.decoding = "async";
          img.referrerPolicy = "no-referrer";
          img.src = imageSrc(photo, 500);
          tile.appendChild(img);
        } else {
          tile.classList.add("no-photo");
          tile.appendChild(el("span", "cat-initial", category.name.charAt(0).toUpperCase()));
        }

        const text = el("span", "cat-text");
        text.append(
          el("strong", null, category.name),
          el("small", null, items.length + (items.length === 1 ? " item" : " items"))
        );

        const arrow = el("span", "cat-arrow");
        arrow.innerHTML = '<svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>';

        tile.append(el("span", "cat-shade"), text, arrow);
        tile.onclick = function() { openCategory(category.id); };
        grid.appendChild(tile);

      });

      container.appendChild(grid);

    }

    function openCategory(categoryId) {

      selectedCategoryId = categoryId;

      const category = menuData.categories.find(
        item => String(item.id) === String(categoryId)
      );

      document.getElementById("categoryList").style.display = "none";
      document.getElementById("categoryItems").style.display = "block";

      document.getElementById("selectedCategoryName").textContent =
        category ? category.name : "Menu";

      const filtered = menuData.items.filter(
        item => String(item.categoryId) === String(categoryId)
      );

      document.getElementById("selectedCategoryCount").textContent =
        filtered.length + (filtered.length === 1 ? " ITEM" : " ITEMS");

      renderMenu(filtered, "categoryMenu");
      showPage("categories");

    }

    function backToCategories() {
      document.getElementById("categoryList").style.display = "block";
      document.getElementById("categoryItems").style.display = "none";
      selectedCategoryId = null;
    }

    function renderMenu(items, containerId) {

      const container = typeof containerId === "string"
        ? document.getElementById(containerId)
        : containerId;
      container.innerHTML = "";

      

      if (!items.length) {
        container.innerHTML =
          '<div class="empty-message">No menu items available.</div>';
        return;
      }

      items.forEach(item => {

        const card = document.createElement("article");
        card.className = "food-card";

        if (item.image) {
          const image = document.createElement("img");
          image.className = "food-image";
          image.src = imageSrc(item.image, 700);
          image.decoding = "async";
          image.referrerPolicy = "no-referrer";
          image.alt = item.name;
          image.loading = "lazy";
          card.appendChild(image);
        }

        const info = document.createElement("div");
        info.className = "food-info";

        const name = document.createElement("h3");
        name.textContent = item.name;

        const description = document.createElement("p");
        description.textContent = item.description || "";

        info.append(name, description);

        if (menuData.business.showPrices) {
          const price = document.createElement("div");
          price.className = "food-price";
          price.textContent = formatPrice(item.price);
          info.appendChild(price);
        }

        card.appendChild(info);
        container.appendChild(card);

      });

    }

    function renderHomeMenu(items, searchTitle) {

      const container = document.getElementById("homeMenu");
      container.innerHTML = "";

      if (!items.length) {
        container.innerHTML =
          '<div class="empty-message">No menu items available.</div>';
        return;
      }

      const groups = [];

      if (searchTitle) {
        groups.push({ title: searchTitle, items: items });
      } else {
        const known = new Set();
        menuData.categories.forEach(category => {
          known.add(String(category.id));
          const list = items.filter(
            item => String(item.categoryId) === String(category.id)
          );
          if (list.length) groups.push({ title: category.name, items: list });
        });
        const rest = items.filter(item => !known.has(String(item.categoryId)));
        if (rest.length) groups.push({ title: "Menu", items: rest });
      }

      groups.forEach(group => {

        const section = document.createElement("section");
        section.className = "menu-group";

        const head = document.createElement("div");
        head.className = "section-heading";

        const title = document.createElement("h2");
        title.textContent = group.title;

        const count = document.createElement("span");
        count.className = "item-count";
        count.textContent = group.items.length +
          (group.items.length === 1 ? " ITEM" : " ITEMS");

        head.append(title, count);

        const grid = document.createElement("div");
        grid.className = "menu-grid";
        renderMenu(group.items, grid);

        section.append(head, grid);
        container.appendChild(section);

      });

    }

    // ---------- opening hours + live status ----------
    function fmt12(v) {
      const p = String(v).split(":");
      let h = parseInt(p[0], 10);
      const ap = h >= 12 ? "PM" : "AM";
      h = h % 12 || 12;
      return h + ":" + (p[1] || "00") + " " + ap;
    }

    function toMin(hhmm) {
      const p = hhmm.split(":");
      return parseInt(p[0], 10) * 60 + parseInt(p[1], 10);
    }

    // Legacy free-text hours such as "8:00 AM - 10:00 PM": needs two clear times, otherwise unknown.
    function parseHoursText(text) {
      if (/24\s*(\/\s*7|hours|hrs)/i.test(text)) return { start: 0, end: 0, always: true };
      const re = /(\d{1,2}):(\d{2})\s*(am|pm)?|(\d{1,2})\s*(am|pm)/gi;
      const times = [];
      let m;
      while (times.length < 2 && (m = re.exec(text))) {
        const t = normalizeTime(m[0].replace(/\s+/g, " ").trim());
        if (t) times.push(toMin(t));
      }
      if (times.length !== 2) return null;
      return { start: times[0], end: times[1], always: times[0] === times[1] };
    }

    // -> { label, start, end, always, known } ; structured settings win over legacy text
    function getHours(b) {
      b = b || {};
      const o = normalizeTime(b.opensAt);
      const c = normalizeTime(b.closesAt);
      if (o && c) {
        const start = toMin(o), end = toMin(c);
        return {
          label: fmt12(o) + " \u2013 " + fmt12(c),
          start: start, end: end,
          always: start === end || (start === 0 && end >= 1439),
          known: true
        };
      }
      const text = pick(b.openingHours);
      if (text) {
        const parsed = parseHoursText(text);
        return {
          label: text.replace(/\s+-\s+/g, " \u2013 "),
          start: parsed ? parsed.start : 0,
          end: parsed ? parsed.end : 0,
          always: parsed ? parsed.always : false,
          known: !!parsed
        };
      }
      return null;
    }

    // minutes since midnight, in the restaurant's time zone when one is provided
    function minutesNow(tz) {
      const d = new Date();
      if (tz) {
        try {
          const parts = new Intl.DateTimeFormat("en-GB", {
            timeZone: tz, hour: "2-digit", minute: "2-digit", hourCycle: "h23"
          }).formatToParts(d);
          const h = +parts.find(function(p) { return p.type === "hour"; }).value;
          const mi = +parts.find(function(p) { return p.type === "minute"; }).value;
          return (h % 24) * 60 + mi;
        } catch (e) {}
      }
      return d.getHours() * 60 + d.getMinutes();
    }

    // true = open, false = closed, null = unknown. Handles hours that cross midnight.
    function getOpenState() {
      const b = menuData && menuData.business;
      const hrs = getHours(b);
      if (!hrs || !hrs.known) return null;
      if (hrs.always) return true;
      const now = minutesNow(b && b.timezone);
      return hrs.start < hrs.end
        ? (now >= hrs.start && now < hrs.end)
        : (now >= hrs.start || now < hrs.end);
    }

    function updateOpenStatus() {
      const b = menuData && menuData.business;
      const hrs = getHours(b);
      const isOpen = getOpenState();

      // hours pill (home)
      const hoursPill = document.getElementById("openingHoursPill");
      if (hoursPill) {
        hoursPill.hidden = !hrs;
        document.getElementById("openingHours").textContent = hrs ? hrs.label : "";
      }

      // live status pill (home)
      const pill = document.getElementById("openStatus");
      if (isOpen !== null) {
        pill.hidden = false;
        pill.classList.toggle("is-closed", !isOpen);
        document.getElementById("openStatusText").textContent = isOpen ? "Open Now" : "Closed";
      } else {
        pill.hidden = true;
      }

      // live status (about)
      const about = document.getElementById("aboutStatus");
      if (about) {
        about.hidden = isOpen === null;
        about.className = "about-status" + (isOpen === false ? " is-closed" : "");
        about.textContent = isOpen ? "\u25CF Open Now" : "\u25CF Closed";
      }
    }

    function socialUrl(kind, value) {
      const v = String(value || "").trim();
      if (!v) return "";
      if (/^https?:\/\//i.test(v)) return v;
      if (/^(www\.)?[a-z0-9-]+(\.[a-z0-9-]+)+\//i.test(v)) return "https://" + v;   // "instagram.com/name"
      const handle = v.replace(/^@/, "").replace(/^\/+/, "");
      if (!handle || /[\s:]/.test(handle)) return "";
      if (kind === "instagram") return "https://instagram.com/" + handle;
      if (kind === "facebook") return "https://facebook.com/" + handle;
      return "https://tiktok.com/@" + handle;
    }

    const ABOUT_ICONS = {
      phone: '<svg viewBox="0 0 24 24"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/></svg>',
      pin: '<svg viewBox="0 0 24 24"><path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>',
      clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>'
    };

    const SOCIAL_PLATFORMS = {
      instagram: {
        label: "Instagram", cls: "ig",
        svg: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r="1.1" fill="currentColor" stroke="none"/></svg>'
      },
      facebook: {
        label: "Facebook", cls: "fb",
        svg: '<svg class="solid" viewBox="0 0 24 24" aria-hidden="true"><path d="M13.5 21v-8h2.7l.4-3.2h-3.1V7.8c0-.9.3-1.5 1.6-1.5h1.7V3.4c-.3 0-1.3-.1-2.4-.1-2.4 0-4.1 1.5-4.1 4.2v2.3H7.5V13h2.8v8h3.2z"/></svg>'
      },
      tiktok: {
        label: "TikTok", cls: "tt",
        svg: '<svg class="solid" viewBox="0 0 24 24" aria-hidden="true"><path d="M16.6 3h-3.1v11.6a2.6 2.6 0 1 1-2.6-2.6c.3 0 .5 0 .8.1V8.9a5.7 5.7 0 1 0 4.9 5.6V9.2c1.1.8 2.4 1.2 3.7 1.2V7.3c-1.9-.1-3.5-1.7-3.7-4.3z"/></svg>'
      }
    };

    function renderAbout(b) {
      b = b || {};
      document.getElementById("aboutName").textContent = b.name || "";

      // welcome message + about text (only what exists)
      const welcome = b.description || "";
      const about = b.about || "";
      const welcomeEl = document.getElementById("aboutWelcome");
      const aboutEl = document.getElementById("aboutDescription");
      const sameText = welcome && about && welcome === about;
      welcomeEl.textContent = welcome && about && !sameText ? welcome : "";
      welcomeEl.hidden = !welcomeEl.textContent;
      aboutEl.textContent = about || welcome;
      aboutEl.hidden = !aboutEl.textContent;
      document.getElementById("aboutStory").hidden = !(welcome || about);

      const logo = document.getElementById("aboutLogo");
      logo.innerHTML = "";
      if (b.logo) {
        const img = document.createElement("img");
        img.alt = "";
        img.referrerPolicy = "no-referrer";
        img.onerror = function() { logo.textContent = (b.name || "R").charAt(0).toUpperCase(); };
        img.src = imageSrc(b.logo, 300);
        logo.appendChild(img);
      } else {
        logo.textContent = (b.name || "R").charAt(0).toUpperCase();
      }

      const hero = document.getElementById("aboutHero");
      hero.style.backgroundImage = b.coverImage
        ? "url('" + imageSrc(b.coverImage, 1000).replace(/'/g, "%27") + "')" : "";

      // contact & hours: only rows that have real data; the whole card hides when empty
      const list = document.getElementById("aboutContacts");
      list.innerHTML = "";

      function row(icon, label, value, href) {
        const node = el(href ? "a" : "div", "contact-row");
        if (href) {
          node.href = href;
          if (/^https?:/.test(href)) { node.target = "_blank"; node.rel = "noopener noreferrer"; }
        }
        const ic = el("span", "contact-icon");
        ic.innerHTML = icon;
        const txt = el("span", "contact-text");
        txt.append(el("small", null, label), el("strong", null, value));
        node.append(ic, txt);
        list.appendChild(node);
      }

      if (b.phone) row(ABOUT_ICONS.phone, "Phone", b.phone, "tel:" + String(b.phone).replace(/[^\d+]/g, ""));
      if (b.address) row(ABOUT_ICONS.pin, "Address", b.address,
        "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(b.address));
      const hrs = getHours(b);
      if (hrs) row(ABOUT_ICONS.clock, "Opening hours", hrs.label, "");
      document.getElementById("aboutContactCard").hidden = !list.children.length;

      // additional branches (optional): hidden entirely when none
      const branchBox = document.getElementById("aboutBranches");
      branchBox.innerHTML = "";
      (b.branches || []).forEach(function(br) {
        const node = el(br.address ? "a" : "div", "branch-row");
        if (br.address) {
          node.href = "https://www.google.com/maps/search/?api=1&query=" +
            encodeURIComponent((br.name ? br.name + " " : "") + br.address);
          node.target = "_blank";
          node.rel = "noopener noreferrer";
        }
        const ic = el("span", "contact-icon");
        ic.innerHTML = ABOUT_ICONS.pin;
        const txt = el("span", "branch-text");
        if (br.name) txt.appendChild(el("strong", null, br.name));
        if (br.address) txt.appendChild(el("span", null, br.address));
        node.append(ic, txt);
        branchBox.appendChild(node);
      });
      document.getElementById("aboutBranchesCard").hidden = !branchBox.children.length;

      // social links: a platform appears only when its URL exists
      const social = document.getElementById("aboutSocial");
      social.innerHTML = "";
      [["instagram", b.instagram], ["facebook", b.facebook], ["tiktok", b.tikTok]].forEach(function(s) {
        const url = socialUrl(s[0], s[1]);
        if (!url) return;
        const p = SOCIAL_PLATFORMS[s[0]];
        const a = el("a", "social-btn");
        a.href = url; a.target = "_blank"; a.rel = "noopener noreferrer";
        a.setAttribute("aria-label", p.label);
        const ic = el("span", "social-icon " + p.cls); ic.innerHTML = p.svg;
        a.append(ic, el("span", null, p.label));
        social.appendChild(a);
      });
      document.getElementById("aboutSocialCard").hidden = !social.children.length;

      updateOpenStatus();
    }

    // keep the Open Now / Closed status honest while the page stays open
    setInterval(function() {
      if (menuData) updateOpenStatus();
    }, 30000);

    // pick up manager changes (hours, social links, branches...) without a manual reload
    document.addEventListener("visibilitychange", function() {
      if (!document.hidden && menuData) { updateOpenStatus(); loadMenu(true); }
    });
    setInterval(function() {
      if (!document.hidden && menuData) loadMenu(true);
    }, 300000);

    function formatPrice(price) {

      const currency = menuData && menuData.business && menuData.business.currency;
      return Number(price).toLocaleString() + (currency ? " " + currency : "");

    }

    function renderPayments() {

      const container = document.getElementById("paymentList");
      container.innerHTML = "";

      const methods = menuData.paymentMethods || [];

      if (!methods.length) {
        container.innerHTML =
          '<div class="empty-message">No payment methods available yet.</div>';
        return;
      }

      methods.forEach(method => {

        const name = method.name || method.methodName || "Payment";
        const card = el("div", "pay-card");

        const head = el("div", "pay-head");
        const logoBox = el("div", "pay-logo");
        const logoUrl = method.logoUrl || method.logo || method.logoURL || "";

        function initial() { logoBox.textContent = name.charAt(0).toUpperCase(); }

        if (logoUrl) {
          const img = document.createElement("img");
          img.alt = "";
          img.referrerPolicy = "no-referrer";
          img.onerror = function() { logoBox.innerHTML = ""; initial(); };
          img.src = imageSrc(logoUrl, 200);
          logoBox.appendChild(img);
        } else {
          initial();
        }

        const title = el("div", "pay-title");
        title.appendChild(el("h3", null, name));
        if (method.accountHolder) title.appendChild(el("span", null, method.accountHolder));
        head.append(logoBox, title);
        card.appendChild(head);

        if (method.accountNumber) {
          const box = el("div", "pay-account");
          const row = el("div", "pay-account-row");
          const copy = el("button", "pay-copy", "Copy");
          copy.type = "button";
          copy.onclick = function() { copyAccount(method.accountNumber, copy); };
          row.append(el("strong", null, method.accountNumber), copy);
          box.append(el("small", null, "Account number"), row);
          card.appendChild(box);
        }

        if (method.instructions) {
          card.appendChild(el("p", "pay-note", method.instructions));
        }

        if (method.paymentLink) {
          const link = el("a", "pay-link", "Open payment link");
          link.href = method.paymentLink;
          link.target = "_blank";
          link.rel = "noopener noreferrer";
          card.appendChild(link);
        }

        container.appendChild(card);

      });

    }

    function copyAccount(number, button) {

      if (navigator.clipboard && window.isSecureContext) {

        navigator.clipboard.writeText(number)
          .then(() => {
            button.textContent = "Copied!";
            setTimeout(() => button.textContent = "Copy", 1800);
          })
          .catch(() => {
            window.prompt("Copy account number:", number);
          });

      } else {
        window.prompt("Copy account number:", number);
      }

    }

    function showPage(page) {

      document.querySelectorAll(".page").forEach(section => {
        section.classList.remove("active");
      });

      document.getElementById(page + "Page").classList.add("active");

      document.querySelectorAll(".nav-item").forEach(button => {
        button.classList.toggle(
          "active",
          button.dataset.page === page
        );
      });

      window.scrollTo(0, 0);

    }

    function searchMenu() {

      if (!menuData) return;

      const query = document.getElementById("searchInput")
        .value.toLowerCase().trim();

      const results = menuData.items.filter(item =>
        item.name.toLowerCase().includes(query) ||
        (item.description || "").toLowerCase().includes(query)
      );

      renderHomeMenu(query ? results : menuData.items, query ? "Search Results" : null);

    }

    function clearSearch() {

      document.getElementById("searchInput").value = "";

      renderHomeMenu(menuData.items);

    }

    function showError(message) {

      document.getElementById("homeMenu").innerHTML =
        '<div class="empty-message">' +
        escapeHTML(message) +
        '</div>';

    }

    function escapeHTML(value) {

      return String(value).replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
      })[character]);

    }
