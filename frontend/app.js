import {
  withFixed,
  fixedMatch,
  relocate,
  widthValue,
  matcherLabel,
  matchValues,
  clickAction,
} from "./options.mjs";
import { stockIcon, visibility } from "./sidebar.mjs";
import { parseDocument, stringify } from "yaml";
import * as mdi from "@mdi/js";
import defaults from "./settings.json";
export function mount(root, initial, api) {
  const { panels, apps = [] } = initial;
  const settings = {
    ...defaults,
    "Installed app settings": apps.map(([slug, title]) => [
      "app/" + slug + "/config",
      title + " settings",
      "application-cog-outline",
    ]),
  };
  let revision = initial.revision,
    config = initial.config;

  const $ = (id) => root.getElementById(id),
    esc = (x) =>
      String(x ?? "")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;");
  const paths = Object.fromEntries(
    Object.entries(mdi).map(([k, v]) => [
      k
        .replace(/^mdi/, "")
        .replace(/[A-Z]/g, (m) => "-" + m.toLowerCase())
        .slice(1),
      v,
    ]),
  );
  function icon(k) {
    return (
      '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' +
      ((k === "spook:ghost" ? paths.ghost : null) ||
        paths[k?.replace(/^mdi:/, "")] ||
        paths["shape-outline"]) +
      '"/></svg>'
    );
  }
  const catalog = [...panels, ...initial.otherPanels].map(
    ([k, n, i, reason]) => ["/" + k, n, i, reason],
  );
  const fixed = (x) => fixedMatch(x, initial.fixed);
  function panel(x) {
    return (
      !x.new_item &&
      catalog.find(([k, n]) =>
        x.match === "href"
          ? k === x.item
          : n.toLowerCase() === x.item.toLowerCase(),
      )
    );
  }
  const name = (x) => x.name || fixed(x)?.label || panel(x)?.[1] || x.item,
    symbol = (x) =>
      x.section_header
        ? "format-header-2"
        : x.icon ||
          fixed(x)?.icon ||
          panel(x)?.[2] ||
          (!x.new_item &&
            x.match === "href" &&
            stockIcon(x.item.replace(/^\//, ""))) ||
          "view-dashboard-outline";
  const btn = (id, t, cls = "") =>
      '<button class="' + cls + '" id="' + id + '">' + t + "</button>",
    field = (k, t, v = "", hint = "") =>
      "<label>" +
      t +
      '<input id="f' +
      k +
      '" value="' +
      esc(v) +
      '" placeholder="' +
      esc(hint) +
      '"></label>',
    check = (k, t, v) =>
      '<label><input type="checkbox" id="f' +
      k +
      '" ' +
      (v ? "checked" : "") +
      "> " +
      t +
      "</label>";
  const val = (k) => $("f" + k).value.trim(),
    fail = (t) => ($("error").textContent = t);
  function pop(h, b) {
    $("heading").textContent = h;
    $("body").innerHTML = b;
    fail("");
    $("modal").showModal();
    $("modal").scrollTop = 0;
  }
  $("close").onclick = () => $("modal").close();
  let data = structuredClone(config),
    profile = -1,
    tab = 0,
    history = [],
    future = [],
    source = "Saved configuration",
    drag;
  const current = () => data.exceptions?.[profile] || data,
    items = () => current().order || [],
    nativeReason = (x) => panel(x)?.[3],
    hidden = (x) => x.hide ?? (!x.new_item && current().hide_all),
    status = (x) => visibility(hidden(x), nativeReason(x)),
    yaml = () =>
      stringify(data, { lineWidth: 0, aliasDuplicateObjects: false });
  function state() {
    return structuredClone({ data, profile, source });
  }
  function change(fn) {
    history.push(state());
    future = [];
    fn();
    $("modal").close();
    render();
  }
  function travel(a, b) {
    b.push(state());
    ({ data, profile, source } = a.pop());
    render();
  }
  $("undo").onclick = () => travel(history, future);
  $("redo").onclick = () => travel(future, history);
  for (const [k, i] of Object.entries({
    logo: "page-layout-sidebar-left",
    undo: "undo",
    redo: "redo",
  }))
    $(k).innerHTML = icon(i);
  function extra(inactive = false) {
    return catalog
      .filter(([, , , reason]) => Boolean(reason) === inactive)
      .filter(
        ([k]) =>
          !items().some(
            (x) => panel(x)?.[0] === k || (x.new_item && x.href === k),
          ),
      )
      .map(([item]) => ({ item, match: "href", exact: true }));
  }
  // Keep user interface order separate from the serialized rules. An automatic
  // panel joins the YAML only when the user explicitly edits it or reorders it.
  function rows() {
    const list = [...items()];
    const order = profile === -1 ? initial.displayOrder : [];
    for (const x of extra()) {
      const index = order.indexOf(x.item);
      const at =
        index < 0
          ? -1
          : list.findIndex((rule) => {
              const path = rule.new_item ? rule.href : panel(rule)?.[0];
              return order.indexOf(path) > index;
            });
      list.splice(at < 0 ? list.length : at, 0, x);
    }
    return withFixed(list.concat(extra(true)), initial.fixed);
  }
  function insertRule(x, position) {
    const list = (current().order ??= []);
    // Custom Sidebar puts configured pins ahead of implicit fixed buttons.
    // Keep preceding fixed buttons in place when editing a later one.
    if (x.bottom && fixed(x)) {
      for (const row of rows()) {
        if (fixed(row) === fixed(x)) break;
        if (row.bottom && fixed(row) && !list.includes(row)) {
          list.push(row);
          position = list.length;
        }
      }
    }
    list.splice(position ?? list.length, 0, x);
  }
  function preview() {
    const c = current(),
      s = $("screen"),
      list = rows()
        .filter(
          (x) =>
            !status(x).off &&
            (nativeReason(x) !== "Visibility unknown" || items().includes(x)),
        )
        .sort((a, b) => !!a.bottom - !!b.bottom);
    const color = (k, d) => (CSS.supports("color", c[k]) ? c[k] : d);
    s.style.backgroundColor = color(
      "sidebar_background",
      "var(--sidebar-background-color, var(--studio-surface))",
    );
    s.innerHTML =
      '<div class="link">' +
      icon("menu") +
      '<div class="grow">' +
      esc(c.title || "Home Assistant") +
      "<small>" +
      esc(c.subtitle) +
      "</small></div></div>";
    const paint = (el, prop, key, fallback = "") => {
      if (!el) return;
      el.style[prop] = color(key, fallback);
    };
    paint(s, "borderColor", "sidebar_border_color");
    paint(s.firstElementChild, "backgroundColor", "menu_background");
    paint(s.firstElementChild, "color", "title_color");
    paint(s.querySelector("small"), "color", "subtitle_color");
    let first = true;
    let bottomStarted = false;
    for (const x of list) {
      if (x.bottom && !bottomStarted) {
        bottomStarted = true;
        const gap = document.createElement("div");
        gap.className = "bottom-gap";
        s.append(gap);
      }
      const el = document.createElement("div");
      el.className = "link";
      const selected = first && !x.section_header;
      if (selected) first = false;
      const value = (k, d = "") =>
        CSS.supports("color", x[k]) ? x[k] : color(k, d);
      el.innerHTML =
        (x.section_header ? "" : icon(symbol(x))) +
        '<div class="grow">' +
        esc(name(x)) +
        "<small>" +
        esc(x.info) +
        "</small></div>" +
        (x.notification
          ? '<span class="badge">' + esc(x.notification) + "</span>"
          : "");
      if (x.section_header) el.style.fontWeight = "750";
      function draw(hover) {
        const tone = (key, fallback) => {
          const base = selected
            ? value(key + "_selected", fallback)
            : value(key, fallback);
          return hover ? value(key + "_hover", base) : base;
        };
        const bg = selected
          ? value("selection_background", "var(--studio-tint)")
          : value("item_background");
        el.style.backgroundColor = hover
          ? value("item_background_hover", bg)
          : bg;
        el.style.color = tone(
          "text_color",
          selected
            ? "var(--sidebar-selected-text-color, var(--studio-accent))"
            : "var(--sidebar-text-color, var(--studio-text))",
        );
        el.querySelector("small").style.color = tone("info_color", "inherit");
        const svg = el.querySelector("svg"),
          badge = el.querySelector(".badge");
        if (svg)
          svg.style.color = tone(
            "icon_color",
            selected
              ? "var(--sidebar-selected-icon-color, currentColor)"
              : "var(--sidebar-icon-color, currentColor)",
          );
        if (badge) {
          badge.style.backgroundColor = tone("notification_color", "");
          badge.style.color = tone("notification_text_color", "");
        }
      }
      draw(false);
      if (!x.section_header) {
        el.onmouseenter = () => draw(true);
        el.onmouseleave = () => draw(false);
      }
      s.append(el);
      if (x.divider === true) {
        const hr = document.createElement("hr");
        hr.style.borderColor = value("divider_color");
        s.append(hr);
      }
    }
    $("count").textContent = list.length + " listed";
  }
  function render() {
    $("undo").disabled = !history.length;
    $("redo").disabled = !future.length;
    $("status").textContent = source + " · Draft";
    $("tabs").innerHTML = ["Items", "Appearance", "Profiles", "YAML"]
      .map((t, i) => btn("tab" + i, t, i === tab ? "active" : ""))
      .join("");
    [...$("tabs").children].forEach(
      (b, i) =>
        (b.onclick = () => {
          tab = i;
          render();
        }),
    );
    const c = current(),
      box = $("content");
    box.innerHTML =
      profile < 0
        ? ""
        : "<p>Editing exception " +
          (profile + 1) +
          " · " +
          esc(matcherLabel(c)) +
          "</p>";
    preview();
    if (tab === 1) return appearance(box, c);
    if (tab === 2) return profiles(box);
    if (tab === 3) {
      box.innerHTML =
        '<textarea readonly aria-label="Generated YAML"></textarea><p>Includes all profiles. Use Import to load a different file.</p>';
      box.firstChild.value = yaml();
      return;
    }
    const zones = [false, true].map((bottom) => {
      const area = document.createElement("section");
      area.className = "zone";
      area.id = bottom ? "pinned" : "regular";
      area.innerHTML = bottom
        ? "<h2>Pinned to bottom</h2><small>Pin an item to place it above Settings. Drag here to move it to the end.</small>"
        : "<h2>Menu order</h2><small>Drag or use the arrows to reorder. Use the pin to change groups.</small>";
      area.ondragover = (ev) => {
        if (drag != null) {
          ev.preventDefault();
          area.classList.add("over");
        }
      };
      area.ondragleave = () => area.classList.remove("over");
      area.ondrop = (ev) => {
        ev.preventDefault();
        area.classList.remove("over");
        if (drag != null) move(drag, bottom, Infinity);
      };
      box.append(area);
      return area;
    });
    const display = rows();
    display.forEach((x, i) => {
      const index = items().indexOf(x);
      const automatic = index < 0;
      const group = display.filter((r) => !!r.bottom === !!x.bottom);
      const local = group.indexOf(x);
      const next = group.slice(local + 1).find((r) => items().includes(r));
      const position = next ? items().indexOf(next) : items().length;
      const el = document.createElement("div");
      el.draggable = true;
      const { off, native, action } = status(x);
      el.className = "row" + (off ? " off" : "");
      el.innerHTML =
        '<span class="grip">' +
        icon("drag-vertical") +
        '</span><span class="tile">' +
        icon(symbol(x)) +
        '</span><button class="flat grow">' +
        esc(name(x)) +
        "<small>" +
        esc(
          x.section_header
            ? "Section"
            : x.new_item
              ? x.href || "Action"
              : automatic
                ? fixed(x)
                  ? x.item === "/profile"
                    ? "Profile"
                    : "Fixed navigation"
                  : "Home Assistant"
                : x.item,
        ) +
        (hidden(x) === true ? " · Hidden by Custom Sidebar" : "") +
        (native || nativeReason(x) === "Visibility unknown"
          ? " · " + esc(nativeReason(x))
          : "") +
        (x.target === "_blank" ? " · New tab" : "") +
        (x.on_click
          ? " · " + esc(x.on_click.type || x.on_click.action || "Action")
          : "") +
        (typeof x.hide === "string" ? " · Dynamic" : "") +
        '</small></button><div class="row-actions">' +
        [
          "chevron-up",
          "chevron-down",
          x.bottom ? "pin-off-outline" : "pin-outline",
          off ? "eye-off-outline" : "eye-outline",
          "pencil-outline",
        ]
          .map(
            (k, j) =>
              '<button class="mini" title="' +
              [
                "Move up",
                "Move down",
                x.bottom ? "Move to menu" : "Pin to bottom",
                action,
                "Edit",
              ][j] +
              '">' +
              icon(k) +
              "</button>",
          )
          .join("") +
        "</div>";
      const [a, u, d, pin, h, e] = el.querySelectorAll("button");
      for (const control of [u, d, pin, h, e])
        control.setAttribute("aria-label", control.title + " · " + name(x));
      a.onclick = e.onclick = () =>
        edit(x, automatic ? undefined : index, position);
      u.disabled = !local;
      d.disabled = local === group.length - 1;
      u.onclick = () => move(i, !!x.bottom, local - 1);
      d.onclick = () => move(i, !!x.bottom, local + 1);
      pin.onclick = () => {
        const target = display.filter((r) => !!r.bottom !== !!x.bottom);
        const at = target.findIndex((r) =>
          x.bottom ? !items().includes(r) && nativeReason(r) : fixed(r),
        );
        move(i, !x.bottom, at < 0 ? target.length : at);
      };
      h.disabled = !native && typeof x.hide === "string";
      h.onclick = () => {
        if (native) return explainVisibility(x);
        change(() => {
          if (automatic) insertRule(x, position);
          x.hide = !hidden(x);
          ranks();
        });
      };
      el.ondragstart = (ev) => {
        drag = i;
        ev.dataTransfer.setData("text/plain", String(i));
      };
      el.ondragover = (ev) => {
        ev.stopPropagation();
        ev.preventDefault();
        el.classList.add("drag");
      };
      el.ondragleave = () => el.classList.remove("drag");
      el.ondragend = () => {
        drag = null;
        zones.forEach((z) => z.classList.remove("over"));
        el.classList.remove("drag");
      };
      el.ondrop = (ev) => {
        ev.preventDefault();
        el.classList.remove("drag");
        ev.stopPropagation();
        if (drag != null && drag !== i) move(drag, !!x.bottom, local);
      };
      zones[Number(!!x.bottom)].append(el);
    });
    box.insertAdjacentHTML(
      "beforeend",
      btn("more", "＋ Add item", "full") +
        '<small class="space">Drag a panel to create a rule for it. Other panels follow in Home Assistant’s own order. Removing a rule lets Home Assistant decide visibility. A crossed-out eye means hidden. Select it to show the item or see where to restore it.</small>',
    );
    $("more").onclick = add;
    renderUnavailable(box);
  }
  function explainVisibility(x) {
    const [href, title, iconName, reason] = panel(x);
    pop(
      name(x),
      "<p>" +
        esc(reason) +
        "</p>" +
        "<p>Check Profile → Appearance → Edit to show this panel. For dashboards hidden for everyone, check Settings → Dashboards.</p>" +
        (hidden(x) === true
          ? "<p>Also clear Hidden by Custom Sidebar in the item editor.</p>"
          : "") +
        "<p>A shortcut adds a separate link without changing your profile.</p>" +
        btn("shortcut", "Add shortcut", "primary full"),
    );
    $("shortcut").onclick = () => {
      let label = title;
      let suffix = 2;
      while (items().some((rule) => rule.item === label))
        label = title + " " + suffix++;
      edit({ new_item: true, item: label, href, icon: iconName });
    };
  }
  function renderUnavailable(box) {
    const unavailable = initial.unavailable.filter(
      ([path]) =>
        !items().some((x) => x.item === "/" + path || x.href === "/" + path),
    );
    if (!unavailable.length) return;
    const section = document.createElement("section");
    section.innerHTML = '<h2 class="space">Unavailable panels</h2>';
    const info = document.createElement("p");
    info.textContent =
      "Home Assistant hasn’t registered these pages for this account. They can’t be added as shortcuts here.";
    section.append(info);
    for (const [path, title] of unavailable) {
      const row = document.createElement("div");
      row.className = "row unavailable";
      row.innerHTML =
        '<span class="tile">' +
        icon(stockIcon(path)) +
        '</span><div class="grow"><b>' +
        esc(title) +
        "</b><small>Unavailable · /" +
        esc(path) +
        "</small></div>";
      section.append(row);
    }
    box.append(section);
  }
  function ranks() {
    if (items().some((x) => x.order != null))
      items().forEach((x, i) => (x.order = i + 1));
  }
  function move(i, bottom, position) {
    drag = null;
    change(() => {
      current().order = relocate(rows(), items(), i, bottom, position);
      ranks();
    });
  }
  function add() {
    pop(
      "Add item",
      btn(
        "browseSettings",
        icon("cog-outline") + " From Settings",
        "primary full",
      ) +
        '<p class="space">Existing panels</p>' +
        extra()
          .map((x, i) => btn("opt" + i, icon(symbol(x)) + esc(name(x)), "full"))
          .join("") +
        btn("existing", "Other existing panel", "full") +
        "<hr>" +
        btn("custom", "Custom link", "full") +
        btn("section", "Section heading", "full"),
    );
    $("browseSettings").onclick = pickSettings;
    extra().forEach((x, i) => ($("opt" + i).onclick = () => edit(x)));
    $("existing").onclick = () => edit({ item: "", exact: true });
    $("custom").onclick = () =>
      edit({ item: "", new_item: true, icon: "mdi:link" });
    $("section").onclick = () =>
      edit({ item: "", new_item: true, section_header: true });
  }
  $("add").onclick = add;
  function edit(x, i, position) {
    const section = x.section_header,
      newer = x.new_item;
    pop(
      i == null ? "Add item" : "Edit item",
      field("item", newer ? "Label" : "Original panel text or path", x.item) +
        (newer
          ? ""
          : check("match", "Match by URL path", x.match === "href") +
            check("exact", "Exact match", x.exact)) +
        (!newer || x.name
          ? field("name", "Display name", x.name, name(x))
          : "") +
        field("info", "Secondary text", x.info) +
        (section
          ? ""
          : field(
              "href",
              newer ? "Destination" : "Override destination",
              x.href,
              "/config/automation",
            ) +
            field("icon", "Icon", x.icon, "mdi:home") +
            '<div class="icons" id="icons"></div>' +
            field("notification", "Badge", x.notification) +
            actionForm(x)) +
        check("bottom", "Pin to bottom", x.bottom) +
        colorForm(x, section) +
        (typeof x.hide === "string"
          ? "<small>Visibility controlled by template</small>"
          : check("hide", "Hidden by Custom Sidebar", hidden(x))) +
        (typeof x.divider === "string"
          ? ""
          : check("divider", "Divider below", x.divider)) +
        '<div class="flex">' +
        btn("save", "Save item", "primary grow") +
        (i == null ? "" : btn("remove", "Remove rule", "danger")) +
        "</div>",
    );
    if (!section) {
      const action = x.on_click || {};
      setLines("data", JSON.stringify(action.data, null, 2));
      setLines("code", action.code);
      bindActions();
      const search = () => {
        const q = val("icon").replace(/^mdi:/, "");
        const keys = Object.keys(paths)
          .filter((k) => k.includes(q))
          .slice(0, 80);
        $("icons").innerHTML = keys
          .map(
            (k) =>
              '<button class="mini" title="mdi:' +
              k +
              '">' +
              icon(k) +
              "</button>",
          )
          .join("");
        for (const b of $("icons").children)
          b.onclick = () => {
            $("ficon").value = b.title;
            search();
          };
      };
      $("ficon").oninput = search;
      search();
    }
    bindColors();
    if (i != null)
      $("remove").onclick = () => change(() => items().splice(i, 1));
    $("save").onclick = () => {
      const y = { ...x };
      for (const k of ["item", "name", "info", "href", "icon", "notification"])
        if ($("f" + k) && val(k) !== String(x[k] ?? "").trim()) {
          if (val(k)) y[k] = val(k);
          else delete y[k];
        }
      if (!y.item || items().some((z, j) => j !== i && z.item === y.item))
        return fail("Use a unique, nonempty panel or label.");
      try {
        if (!section) saveAction(y);
        readColors(y);
      } catch (e) {
        return fail(e.message);
      }
      if (newer && !section && (!y.icon || (!y.href && !y.on_click)))
        return fail("Provide an icon and destination.");
      if (
        y.href &&
        /^(javascript|data|vbscript):/i.test(y.href.replace(/\s/g, ""))
      )
        return fail("Use a dashboard path or web address.");
      if (!newer) y.match = $("fmatch").checked ? "href" : "text";
      for (const k of ["exact", "bottom", "divider", "hide"])
        if ($("f" + k)) {
          const v = $("f" + k).checked;
          if (v !== !!(k === "hide" ? hidden(x) : x[k])) y[k] = v;
        }
      change(() => {
        const list = (current().order ??= []);
        if (i == null) insertRule(y, position);
        else list[i] = y;
        if (y.bottom && !x.bottom && !fixed(y)) {
          list.splice(list.indexOf(y), 1);
          const at = list.findIndex((r) => r.bottom && fixed(r));
          list.splice(at < 0 ? list.length : at, 0, y);
        }
        ranks();
        tab = 0;
      });
    };
  }

  function select(k, label, values, selected = "") {
    return (
      "<label>" +
      label +
      '<select id="f' +
      k +
      '">' +
      values
        .map(
          ([key, text]) =>
            '<option value="' +
            esc(key) +
            '" ' +
            (String(selected) === key ? "selected" : "") +
            ">" +
            esc(text) +
            "</option>",
        )
        .join("") +
      "</select></label>"
    );
  }
  const lines = (k, label) =>
    "<label>" +
    label +
    '<textarea class="short" id="f' +
    k +
    '"></textarea></label>';
  function setLines(k, value) {
    $("f" + k).value = Array.isArray(value) ? value.join("\n") : (value ?? "");
  }
  const colorLabels = {
    item_background: "Item background",
    text_color: "Item text",
    info_color: "Secondary text",
    divider_color: "Divider",
    icon_color: "Icon",
    selection_background: "Selection background",
    text_color_selected: "Selected text",
    icon_color_selected: "Selected icon",
    info_color_selected: "Selected secondary text",
    notification_color: "Badge background",
    notification_text_color: "Badge text",
    item_background_hover: "Hover background",
    text_color_hover: "Hover text",
    icon_color_hover: "Hover icon",
    info_color_hover: "Hover secondary text",
  };
  function colorForm(x, section, global = false) {
    const keys = Object.keys(colorLabels).slice(0, section ? 4 : undefined);
    if (global)
      keys.unshift(
        "sidebar_background",
        "title_color",
        "subtitle_color",
        "sidebar_border_color",
        "menu_background",
      );
    return (
      '<details class="options"><summary>' +
      (global ? "Sidebar colors" : "Item colors") +
      "</summary>" +
      keys
        .map(
          (k) =>
            '<div class="swatch">' +
            field(
              global ? "global_" + k : k,
              colorLabels[k] ||
                k.replaceAll("_", " ").replace(/^./, (c) => c.toUpperCase()),
              x[k],
              "Theme default",
            ) +
            '<input type="color" aria-label="Pick ' +
            esc(k.replaceAll("_", " ")) +
            '" data-color="' +
            k +
            '"></div>',
        )
        .join("") +
      "<small>Clear a value to inherit the theme or sidebar color.</small></details>"
    );
  }
  function bindColors(onChange) {
    for (const picker of $(onChange ? "content" : "body").querySelectorAll(
      "[data-color]",
    )) {
      const k = picker.dataset.color,
        input = picker.parentElement.querySelector("label input");
      function sync() {
        picker.value = /^#[0-9a-f]{6}$/i.test(input.value)
          ? input.value
          : "#808080";
      }
      sync();
      input.oninput = () => {
        sync();
        onChange?.(k, input);
      };
      picker.oninput = () => {
        input.value = picker.value;
        onChange?.(k, picker);
      };
      picker.onblur = input.onblur = () => {
        input.dirty = picker.dirty = false;
      };
    }
  }
  function readColors(y) {
    for (const k of Object.keys(colorLabels)) {
      if (!$("f" + k) || val(k) === String(y[k] ?? "").trim()) continue;
      if (val(k)) y[k] = val(k);
      else delete y[k];
    }
  }
  function actionForm(x) {
    const a = x.on_click || {},
      selected = a.action === "open-dialog" ? a.type : a.action;
    const kinds = [
      ["", "No action"],
      ["navigate", "Navigate"],
      ["call-service", "Call service"],
      ["more-info", "Entity details"],
      ["restart", "Restart dialog"],
      ["javascript", "JavaScript"],
    ];
    if (selected && !kinds.some(([k]) => k === selected))
      kinds.push([selected, "Keep imported action"]);
    const targets = [
      ["", "Default"],
      ["_blank", "New tab"],
      ["_self", "Same tab"],
      ["_parent", "Parent"],
      ["_top", "Top window"],
    ];
    if (x.target && !targets.some(([k]) => k === x.target))
      targets.push([x.target, x.target]);
    return (
      '<details class="options" ' +
      (a.action || x.target ? "open" : "") +
      "><summary>Link and click action</summary>" +
      select("target", "Open link in", targets, x.target) +
      select("action", "On click", kinds, selected) +
      '<div data-kind="navigate">' +
      field("path", "Local path", a.path, "/energy") +
      check("replace", "Replace current history entry", a.replace) +
      "</div>" +
      '<div data-kind="call-service">' +
      field("service", "Service", a.service, "light.toggle") +
      lines("data", "Service data (optional JSON object)") +
      "</div>" +
      '<div data-kind="more-info">' +
      field("entity", "Entity ID", a.entity_id, "light.kitchen") +
      "</div>" +
      '<div data-kind="restart"><small>Opens the Home Assistant confirmation dialog.</small></div>' +
      '<div data-kind="javascript"><small>Only add trusted code. It runs in the user’s browser on click.</small>' +
      lines("code", "JavaScript") +
      "</div>" +
      "<small>Actions run only in the live sidebar. Leave the destination empty for a new action-only item. Use # to suppress normal navigation on an existing link.</small></details>"
    );
  }
  function bindActions() {
    $("faction").onchange = () => {
      for (const el of $("body").querySelectorAll("[data-kind]"))
        el.hidden = el.dataset.kind !== val("action");
    };
    $("faction").onchange();
  }
  function saveAction(y) {
    if (val("target")) y.target = val("target");
    else delete y.target;
    const action = clickAction(
      val("action"),
      {
        href: y.href,
        path: val("path"),
        replace: $("freplace").checked,
        service: val("service"),
        data: val("data"),
        entity: val("entity"),
        code: $("fcode").value,
      },
      y.on_click,
    );
    if (action) y.on_click = action;
    else delete y.on_click;
  }
  function behaviour(c) {
    const object = c.width && typeof c.width === "object";
    pop(
      "Sidebar behavior",
      field(
        "wide",
        "Extended width",
        object ? c.width.extended : c.width,
        "280 or 18rem",
      ) +
        field(
          "drawer",
          "Hidden drawer width",
          object ? c.width.hidden : "",
          "Same as extended",
        ) +
        "<small>Use pixels or CSS units. A single extended width applies to both modes.</small>" +
        field("landing", "Default landing path", c.default_path, "/home") +
        lines("allow", "Skip redirect for these paths, one per line") +
        "<small>Reloads also redirect. Include /sidebar-studio to keep direct access to this editor. Wildcards such as /config/* are supported.</small>" +
        select(
          "editable",
          "Native sidebar editing",
          [
            ["", "Default"],
            ["true", "Enabled"],
            ["false", "Disabled"],
            ...(typeof c.sidebar_editable === "string"
              ? [["template", "Keep template"]]
              : []),
          ],
          typeof c.sidebar_editable === "string"
            ? "template"
            : c.sidebar_editable,
        ) +
        btn("saveBehavior", "Save behavior", "primary full"),
    );
    setLines("allow", c.default_path_allowlist);
    $("saveBehavior").onclick = () => {
      try {
        const extended = widthValue(val("wide")),
          hidden = widthValue(val("drawer"));
        for (const w of [extended, hidden])
          if (typeof w === "string" && !CSS.supports("width", w))
            throw Error("Check the sidebar width.");
        const path = val("landing"),
          allow = val("allow")
            .split("\n")
            .map((s) => s.trim())
            .filter(Boolean);
        if (
          (path &&
            !/^\/(?!\/)/.test(path) &&
            !path.startsWith("[[[") &&
            !path.startsWith("{{")) ||
          allow.some((s) => !/^\/(?!\/)/.test(s))
        )
          throw Error("Use local paths starting with /.");
        change(() => {
          if (hidden !== undefined)
            c.width =
              extended === undefined ? { hidden } : { extended, hidden };
          else if (extended !== undefined)
            c.width =
              typeof c.width === "object" && !c.width.hidden
                ? { extended }
                : extended;
          else delete c.width;
          if (path) c.default_path = path;
          else delete c.default_path;
          if (allow.length) c.default_path_allowlist = allow;
          else delete c.default_path_allowlist;
          if (!val("editable")) delete c.sidebar_editable;
          else if (val("editable") !== "template")
            c.sidebar_editable = val("editable") === "true";
        });
      } catch (e) {
        fail(e.message);
      }
    };
  }
  function conditions(index) {
    const c = index == null ? {} : data.exceptions[index];
    const roles = [
      ["", "Either"],
      ["true", "Yes"],
      ["false", "No"],
    ];
    pop(
      index == null ? "New exception" : "Edit conditions",
      "<p>Use one display name or device fragment per line. Leave unused conditions blank.</p>" +
        select(
          "users",
          "Users",
          [
            ["user", "Include"],
            ["not_user", "Exclude"],
          ],
          c.not_user ? "not_user" : "user",
        ) +
        lines("user", "Display names") +
        select(
          "devices",
          "Devices",
          [
            ["device", "Include"],
            ["not_device", "Exclude"],
          ],
          c.not_device ? "not_device" : "device",
        ) +
        lines("device", "Browser or device contains") +
        select("is_admin", "Administrator", roles, c.is_admin) +
        select("is_owner", "Owner", roles, c.is_owner) +
        select(
          "logic",
          "Match",
          [
            ["AND", "All conditions"],
            ["OR", "Any condition"],
          ],
          c.matchers_conditions ?? (index == null ? "AND" : "OR"),
        ) +
        btn(
          "make",
          index == null ? "Create profile" : "Save conditions",
          "primary full",
        ),
    );
    setLines("user", c.user ?? c.not_user);
    setLines("device", c.device ?? c.not_device);
    $("make").onclick = () => {
      const match = {};
      if (val("user")) match[val("users")] = matchValues(val("user"));
      if (val("device")) match[val("devices")] = matchValues(val("device"));
      for (const k of ["is_admin", "is_owner"])
        if (val(k)) match[k] = val(k) === "true";
      if (!Object.keys(match).length)
        return fail("Choose at least one condition.");
      if (Object.keys(match).length > 1)
        match.matchers_conditions = val("logic");
      change(() => {
        if (index == null) {
          const {
            exceptions,
            js_variables,
            js_refs,
            jinja_variables,
            partials,
            extendable_configs,
            ...base
          } = data;
          profile =
            (data.exceptions ??= []).push({
              ...structuredClone(base),
              ...match,
            }) - 1;
        } else {
          for (const k of [
            "user",
            "not_user",
            "device",
            "not_device",
            "is_owner",
            "is_admin",
            "matchers_conditions",
          ])
            delete c[k];
          Object.assign(c, match);
        }
        tab = 0;
      });
    };
  }

  function appearance(box, c) {
    const keys = { title: "Sidebar title", subtitle: "Subtitle" };
    box.innerHTML +=
      '<div class="card"><h2>Appearance</h2>' +
      Object.entries(keys)
        .map(([k, t]) =>
          field(k, t, c[k], k === "title" ? "Home Assistant" : "Optional"),
        )
        .join("") +
      colorForm(c, false, true) +
      btn("behavior", "Sidebar behavior", "full") +
      '<label>Startup mode<select id="mode"><option value="">Home Assistant default</option><option>extended</option><option>narrow</option><option>hidden</option></select></label>' +
      check(
        "hide_all",
        "Hide panels by default (also affects listed panels without explicit visibility)",
        c.hide_all,
      ) +
      "<small>Use the eye controls to show specific panels.</small></div>";
    $("behavior").onclick = () => behaviour(c);
    bindColors((k, el) => {
      if (!el.dirty) {
        history.push(state());
        future = [];
        el.dirty = true;
        $("undo").disabled = false;
        $("redo").disabled = true;
      }
      if (val("global_" + k)) c[k] = val("global_" + k);
      else delete c[k];
      preview();
    });
    $("mode").value = c.sidebar_mode || "";
    for (const k of Object.keys(keys)) {
      const input = $("f" + k);
      input.oninput = () => {
        if (!input.dirty) {
          history.push(state());
          future = [];
          input.dirty = true;
          $("undo").disabled = false;
          $("redo").disabled = true;
        }
        if (val(k)) c[k] = input.value;
        else delete c[k];
        preview();
      };
      input.onblur = () => (input.dirty = false);
    }
    $("mode").onchange = () =>
      change(() => {
        if ($("mode").value) c.sidebar_mode = $("mode").value;
        else delete c.sidebar_mode;
      });
    $("fhide_all").onchange = () =>
      change(() => (c.hide_all = $("fhide_all").checked));
  }
  function profiles(box) {
    const ex = data.exceptions || [];
    box.innerHTML =
      '<div class="card"><h2>Profiles</h2><p>Choose a configuration to edit. Matching exceptions can combine in Home Assistant. This preview shows each one separately.</p>' +
      [data, ...ex]
        .map((x, i) =>
          btn(
            "p" + i,
            (profile === i - 1 ? "✓ " : "") +
              esc(i ? "Exception " + i + " · " + matcherLabel(x) : "Default"),
            "full",
          ),
        )
        .join("") +
      btn("create", "＋ New exception", "primary full") +
      (profile >= 0
        ? btn("conditions", "Edit conditions", "full") +
          btn("delete", "Remove selected exception", "danger full")
        : "") +
      "</div>";
    [data, ...ex].forEach(
      (_, i) =>
        ($("p" + i).onclick = () => {
          profile = i - 1;
          tab = 0;
          render();
        }),
    );
    if (profile >= 0)
      $("delete").onclick = () =>
        change(() => {
          ex.splice(profile, 1);
          profile = -1;
        });
    if (profile >= 0) $("conditions").onclick = () => conditions(profile);
    $("create").onclick = () => conditions();
  }
  function validate(d) {
    const obj = (x) => x && typeof x === "object" && !Array.isArray(x);
    if (
      !obj(d) ||
      !Object.keys(d).length ||
      (d.exceptions !== undefined && !Array.isArray(d.exceptions))
    )
      throw Error(
        "Expected a Custom Sidebar mapping with optional exceptions.",
      );
    for (const c of [d, ...(d.exceptions || [])]) {
      if (!obj(c) || (c.order !== undefined && !Array.isArray(c.order)))
        throw Error("Expected a configuration with an optional order list.");
      const seen = new Set();
      for (const x of c.order || []) {
        if (
          !obj(x) ||
          typeof x.item !== "string" ||
          !x.item.trim() ||
          seen.has(x.item)
        )
          throw Error("Every rule needs a unique item string.");
        seen.add(x.item);
        if (
          (x.icon != null && typeof x.icon !== "string") ||
          (x.new_item &&
            !x.section_header &&
            (!x.icon || (!x.href && !x.on_click))) ||
          (x.section_header && !x.new_item)
        )
          throw Error("Check the icon and destination for " + x.item);
      }
    }
  }
  $("importer").onclick = () => {
    pop(
      "Import configuration",
      '<p class="space">Choose a file or paste YAML. Import replaces this draft and can be undone. Comments, anchors and formatting are lost. Templates are never executed here.</p><input type="file" id="file" accept=".yaml,.yml,.json"><textarea id="paste" aria-label="Paste YAML"></textarea>' +
        btn("load", "Load draft", "primary full") +
        btn("reset", "Restore Saved configuration", "full"),
    );
    $("reset").onclick = () =>
      change(() => {
        data = structuredClone(config);
        source = "Saved configuration";
        profile = -1;
        tab = 0;
      });
    $("file").onchange = async () => {
      if ($("file").files.length)
        $("paste").value = await $("file").files[0].text();
    };
    $("load").onclick = () => {
      try {
        const doc = parseDocument($("paste").value);
        if (doc.errors.length || doc.warnings.length)
          throw doc.errors[0] || doc.warnings[0];
        const d = doc.toJS({ maxAliasCount: 0 });
        validate(d);
        for (const c of [d, ...(d.exceptions || [])])
          if (c.order?.some((x) => x.order != null))
            c.order.sort(
              (a, b) => (a.order ?? Infinity) - (b.order ?? Infinity),
            );
        change(() => {
          data = d;
          source = "Imported file";
          profile = -1;
          tab = 0;
        });
      } catch (e) {
        fail(e.message);
      }
    };
  };
  $("exporter").onclick = () => {
    try {
      validate(data);
    } catch (e) {
      pop("Check configuration", "");
      return fail(e.message);
    }
    pop(
      "Export configuration",
      '<p class="space">For your sensor setup, back up <b>/config/custom-sidebar-config.yaml</b> and replace its contents. Refresh the Custom Sidebar Configuration sensor, then reload the browser.</p><p class="space">This draft contains all profiles. The export omits comments and original formatting. Only install configurations you trust.</p><textarea readonly id="out" aria-label="YAML output"></textarea><div class="flex">' +
        btn("copy", "Copy YAML") +
        btn("download", "Download file", "primary grow") +
        "</div>",
    );
    $("out").value = yaml();
    $("download").onclick = () => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([yaml()], { type: "text/yaml" }));
      a.download = "custom-sidebar-config.yaml";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    };
    $("copy").onclick = async () => {
      try {
        await navigator.clipboard.writeText(yaml());
        $("copy").textContent = "Copied";
      } catch {
        $("out").select();
        fail("Press ⌘C or Ctrl+C to copy.");
      }
    };
  };
  render();

  function pickSettings() {
    const chosen = new Map();
    const existing = new Set(
      items()
        .flatMap((x) => [x.href, x.match === "href" ? x.item : null])
        .filter(Boolean)
        .map((v) => String(v).replace(/\/$/, "")),
    );
    const rules = Object.entries(settings).flatMap(([group, list]) =>
      list.map(([path, item, key]) => ({
        group,
        item,
        icon: "mdi:" + key,
        href: "/config/" + path,
      })),
    );
    pop(
      "Add from Settings",
      '<p class="space">Choose pages to add to this profile. Some require admin access or a configured integration.</p><input type="search" autocomplete="off" id="findPage" aria-label="Search Settings" placeholder="Search pages or paste a Settings URL"><div id="choices"></div><div class="flex">' +
        btn("applyPages", "Add shortcuts", "primary grow") +
        "</div>",
    );
    const apply = $("applyPages"),
      search = $("findPage"),
      box = $("choices");
    function count() {
      apply.disabled = !chosen.size;
      apply.textContent = chosen.size
        ? "Add " + chosen.size + " shortcut" + (chosen.size === 1 ? "" : "s")
        : "Select pages to add";
    }
    function draw() {
      const q = search.value.trim().toLowerCase();
      let matches = rules.filter((r) =>
        q
          .split(/\s+/)
          .every((w) =>
            (
              r.group +
              " " +
              r.item +
              " " +
              r.href +
              " " +
              (r.group.includes("app") || r.group === "Apps"
                ? "add-ons addons"
                : "")
            )
              .toLowerCase()
              .includes(w),
          ),
      );
      let path;
      try {
        const u = new URL(search.value.trim(), "https://home.invalid");
        if (
          /^https?:$/.test(u.protocol) &&
          u.pathname.startsWith("/config/") &&
          /^(https?:\/\/|\/config\/)/i.test(q)
        )
          path = u.pathname.replace(/\/$/, "");
      } catch {}
      if (path) {
        const known = rules.find((r) => r.href === path);
        const parts = path.split("/").slice(2);
        const label = parts.filter((s) => s.length < 24).at(-1) || parts[0];
        matches = [
          known || {
            group: "Pasted page · query and fragment omitted",
            item: label
              .replace(/[-_]/g, " ")
              .replace(/\b\w/g, (c) => c.toUpperCase()),
            icon: "mdi:cog-outline",
            href: path,
          },
        ];
      }
      box.replaceChildren();
      box.scrollTop = 0;
      let last;
      for (const r of matches) {
        if (last !== r.group) {
          const title = document.createElement("small");
          title.textContent = last = r.group;
          box.append(title);
        }
        const el = document.createElement("label"),
          on = existing.has(r.href);
        el.className = "flex";
        el.innerHTML =
          icon(r.icon) +
          '<span class="grow">' +
          esc(r.item) +
          (on ? " · Already added" : "") +
          "<small>" +
          esc(r.href) +
          '</small></span><input type="checkbox">';
        const cb = el.lastChild;
        cb.disabled = on;
        cb.checked = on || chosen.has(r.href);
        cb.onchange = () => {
          if (cb.checked) chosen.set(r.href, r);
          else chosen.delete(r.href);
          count();
        };
        box.append(el);
      }
      if (!matches.length)
        box.textContent =
          "No match. You can also paste the address of a page under /config/.";
    }
    search.oninput = draw;
    draw();
    count();
    search.focus();
    apply.onclick = () =>
      change(() => {
        const list = (current().order ??= []);
        for (const r of chosen.values()) {
          let item = r.item,
            n = 2;
          while (list.some((x) => x.item === item)) item = r.item + " " + n++;
          list.push({ new_item: true, item, href: r.href, icon: r.icon });
        }
        ranks();
        tab = 0;
      });
  }
  $("fromSettings").onclick = pickSettings;
  let backups = initial.backups;
  $("menu").onclick = () =>
    root.host.dispatchEvent(
      new CustomEvent("hass-toggle-menu", { bubbles: true, composed: true }),
    );
  function review(backup) {
    if (!backup) validate(data);
    pop(
      backup ? "Restore backup" : "Save & Apply",
      '<p class="space">' +
        (backup
          ? "Replace the active file and this draft with " + esc(backup) + "?"
          : "Replace custom-sidebar-config.yaml for all profiles? Comments and formatting will be lost. Only save trusted templates and actions.") +
        '</p><p class="space">The current file will be backed up before it changes.</p>' +
        btn(
          "confirmWrite",
          backup ? "Restore file" : "Save & Apply",
          "primary full",
        ),
    );
    $("confirmWrite").onclick = async () => {
      const control = $("confirmWrite");
      control.disabled = true;
      $("close").disabled = true;
      $("modal").oncancel = (e) => e.preventDefault();
      try {
        const r = await api(
          backup
            ? { action: "restore", backup, revision }
            : { action: "save", revision, config: data },
        );
        revision = r.revision;
        backups = r.backups;
        config = r.config;
        data = structuredClone(config);
        history = [];
        future = [];
        source = "Saved configuration";
        profile = -1;
        tab = 0;
        render();
        pop(
          "Configuration saved",
          '<p class="space">' +
            (r.refreshed
              ? "Sensor confirmed. Reload Home Assistant to see the new sidebar."
              : "Sensor refresh unconfirmed. Check sensor.custom_sidebar_configuration before reloading Home Assistant.") +
            "</p>",
        );
      } catch (e) {
        fail(
          e.message || "Unable to save. Reopen the panel to check the file.",
        );
        control.disabled = false;
      } finally {
        $("close").disabled = false;
        $("modal").oncancel = null;
      }
    };
  }
  $("apply").onclick = () => {
    try {
      review();
    } catch (e) {
      pop("Check configuration", "");
      fail(e.message);
    }
  };
  $("backups").onclick = () => {
    pop(
      "Backups",
      '<p class="space">' +
        (backups.length
          ? "Select a file to restore. Times are UTC."
          : "No backups yet. The first change will create one.") +
        "</p>" +
        backups
          .map((v, i) =>
            btn(
              "restore" + i,
              esc(
                v.replace(
                  /^(....)(..)(..)T(..)(..)(..)\d+Z.yaml$/,
                  "$1-$2-$3  $4:$5:$6 UTC",
                ),
              ),
              "full",
            ),
          )
          .join(""),
    );
    backups.forEach((v, i) => ($("restore" + i).onclick = () => review(v)));
  };
}
