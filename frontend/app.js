import { stockIcon } from "./sidebar.mjs";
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
  const name = (x) => x.name || panel(x)?.[1] || x.item,
    symbol = (x) =>
      x.section_header
        ? "format-header-2"
        : x.icon ||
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
    hiddenNatively = (x) =>
      [
        "Hidden in your profile",
        "Hidden in Home Assistant",
        "Hidden by default",
      ].includes(nativeReason(x)),
    hidden = (x) => x.hide ?? (!x.new_item && current().hide_all),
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
    return list;
  }
  function insertRule(x, position) {
    const list = (current().order ??= []);
    list.splice(position ?? list.length, 0, x);
  }
  function preview() {
    const c = current(),
      s = $("screen"),
      list = rows()
        .filter((x) => hidden(x) !== true && !hiddenNatively(x))
        .sort((a, b) => !!a.bottom - !!b.bottom);
    const color = (k, d) => (CSS.supports("color", c[k]) ? c[k] : d);
    s.style.backgroundColor = color("sidebar_background", "white");
    s.innerHTML =
      '<div class="link">' +
      icon("menu") +
      '<div class="grow">' +
      esc(c.title || "Home Assistant") +
      "<small>" +
      esc(c.subtitle) +
      "</small></div></div>";
    let first = true;
    for (const x of list) {
      const el = document.createElement("div");
      el.className = "link";
      const selected = first && !x.section_header;
      if (selected) {
        first = false;
        el.style.backgroundColor = color("selection_background", "#e2f1ff");
      }
      el.style.color = color(
        selected ? "text_color_selected" : "text_color",
        selected ? "#076fba" : "#334156",
      );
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
      if (el.querySelector("svg"))
        el.querySelector("svg").style.color = color(
          selected ? "icon_color_selected" : "icon_color",
          "inherit",
        );
      s.append(el);
      if (x.divider === true) s.append(document.createElement("hr"));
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
          esc(c.user || c.device || "Custom match") +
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
    box.innerHTML +=
      '<div class="flex"><h2 class="grow">Menu order</h2><small>Drag or use arrows to reorder</small></div>';
    const display = rows();
    display.forEach((x, i) => {
      const index = items().indexOf(x);
      const automatic = index < 0;
      const position = display
        .slice(0, i)
        .filter((r) => items().includes(r)).length;
      const el = document.createElement("div");
      el.draggable = true;
      el.className =
        "row" + (hidden(x) === true || hiddenNatively(x) ? " off" : "");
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
                ? "Home Assistant"
                : x.item,
        ) +
        (hidden(x) === true ? " · Hidden by Custom Sidebar" : "") +
        (nativeReason(x) && nativeReason(x) !== "Hidden from this sidebar"
          ? " · " + esc(nativeReason(x))
          : "") +
        (x.bottom ? " · Bottom" : "") +
        (typeof x.hide === "string" ? " · Dynamic" : "") +
        "</small></button>" +
        [
          "chevron-up",
          "chevron-down",
          hidden(x) === true ? "eye-off-outline" : "eye-outline",
          "pencil-outline",
        ]
          .map(
            (k, j) =>
              '<button class="mini" title="' +
              [
                "Move up",
                "Move down",
                hidden(x) === true ? "Show" : "Hide",
                "Edit",
              ][j] +
              '">' +
              icon(k) +
              "</button>",
          )
          .join("");
      const [a, u, d, h, e] = el.querySelectorAll("button");
      a.onclick = e.onclick = () =>
        edit(x, automatic ? undefined : index, position);
      u.disabled = !i;
      d.disabled = i === display.length - 1;
      u.onclick = () => move(i, i - 1);
      d.onclick = () => move(i, i + 1);
      h.disabled = typeof x.hide === "string";
      h.onclick = () =>
        change(() => {
          if (automatic) insertRule(x, position);
          x.hide = !hidden(x);
          ranks();
        });
      el.ondragstart = (ev) => {
        drag = i;
        ev.dataTransfer.setData("text/plain", String(i));
      };
      el.ondragover = (ev) => {
        ev.preventDefault();
        el.classList.add("drag");
      };
      el.ondragleave = () => el.classList.remove("drag");
      el.ondragend = () => (drag = null);
      el.ondrop = (ev) => {
        ev.preventDefault();
        el.classList.remove("drag");
        if (drag != null) move(drag, i);
      };
      box.append(el);
    });
    box.insertAdjacentHTML(
      "beforeend",
      btn("more", "＋ Add item", "full") +
        '<small class="space">Drag a panel to create a rule for it. Other panels follow in Home Assistant’s own order. Removing a rule lets Home Assistant decide visibility. Use the eye to hide a panel.</small>',
    );
    $("more").onclick = add;
    renderOtherPanels(box);
  }
  function renderOtherPanels(box) {
    const other = extra(true);
    const unavailable = initial.unavailable.filter(
      ([path]) =>
        !items().some((x) => x.item === "/" + path || x.href === "/" + path),
    );
    if (!other.length && !unavailable.length) return;
    const section = document.createElement("section");
    section.id = "otherPanels";
    const heading = other.length
      ? (other.some((x) => nativeReason(x) === "Visibility unknown")
          ? "Other panels"
          : "Hidden panels") +
        " (" +
        other.length +
        ")"
      : "Unavailable panels";
    section.innerHTML = '<h2 tabindex="-1" class="space">' + heading + "</h2>";
    if (other.length)
      section.insertAdjacentHTML(
        "beforeend",
        "<p>Use Profile → Appearance → Edit to show a panel for yourself. For dashboards hidden for everyone, check Settings → Dashboards. Adding a shortcut creates a separate link.</p>",
      );
    for (const x of other) {
      const [href, title, iconName, reason] = panel(x);
      const row = document.createElement("div");
      row.className = "row available";
      row.innerHTML =
        '<span class="tile">' +
        icon(iconName) +
        '</span><div class="grow"><b>' +
        esc(title) +
        "</b><small>" +
        esc(reason) +
        " · " +
        esc(href) +
        "</small></div>" +
        icon("eye-off-outline") +
        "<button>Add shortcut</button>";
      row.querySelector("button").onclick = () => {
        let label = title;
        let suffix = 2;
        while (items().some((rule) => rule.item === label))
          label = title + " " + suffix++;
        edit({ new_item: true, item: label, href, icon: iconName });
      };
      section.append(row);
    }
    if (unavailable.length) {
      if (other.length)
        section.insertAdjacentHTML(
          "beforeend",
          '<h2 class="space">Unavailable panels</h2>',
        );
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
    }
    box.append(section);
    const jump = document.createElement("button");
    jump.className = "flat";
    jump.textContent = heading + " ↓";
    jump.onclick = () => {
      section.scrollIntoView({ block: "start" });
      section.querySelector("h2").focus({ preventScroll: true });
    };
    box.querySelector(".flex").classList.add("wrap");
    box.querySelector(".flex").append(jump);
  }
  function ranks() {
    if (items().some((x) => x.order != null))
      items().forEach((x, i) => (x.order = i + 1));
  }
  function move(i, j) {
    if (i === j) return;
    change(() => {
      const list = rows();
      const through = Math.max(i, j);
      list.splice(j, 0, list.splice(i, 1)[0]);
      current().order = list.filter(
        (x, k) => k <= through || items().includes(x),
      );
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
            check("bottom", "Pin to bottom", x.bottom)) +
        (typeof x.hide === "string"
          ? "<small>Visibility controlled by template</small>"
          : check("hide", "Hidden", hidden(x))) +
        (typeof x.divider === "string"
          ? ""
          : check("divider", "Divider below", x.divider)) +
        '<div class="flex">' +
        btn("save", "Save item", "primary grow") +
        (i == null ? "" : btn("remove", "Remove rule", "danger")) +
        "</div>",
    );
    if (!section) {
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
      if (newer && !section && (!y.icon || (!y.href && !y.on_click)))
        return fail("Provide an icon and destination.");
      if (y.href && /^\s*(javascript|data|vbscript):/i.test(y.href))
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
        ranks();
        tab = 0;
      });
    };
  }

  function appearance(box, c) {
    const keys = {
      title: "Sidebar title",
      subtitle: "Subtitle",
      sidebar_background: "Background",
      text_color: "Item text",
      icon_color: "Icons",
      selection_background: "Selected background",
      text_color_selected: "Selected text",
      icon_color_selected: "Selected icon",
    };
    box.innerHTML +=
      '<div class="card"><h2>Appearance</h2>' +
      Object.entries(keys)
        .map(([k, t]) =>
          field(
            k,
            t,
            c[k],
            k === "title"
              ? "Home Assistant"
              : k === "subtitle"
                ? "Optional"
                : "#1263d6",
          ),
        )
        .join("") +
      '<label>Startup mode<select id="mode"><option value="">Home Assistant default</option><option>extended</option><option>narrow</option><option>hidden</option></select></label>' +
      check(
        "hide_all",
        "Hide panels by default (also affects listed panels without explicit visibility)",
        c.hide_all,
      ) +
      "<small>Use the eye controls to show specific panels.</small></div>";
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
              esc(
                i
                  ? "Exception " +
                      i +
                      " · " +
                      (x.user || x.device || "Custom match")
                  : "Default",
              ),
            "full",
          ),
        )
        .join("") +
      btn("create", "＋ New exception", "primary full") +
      (profile >= 0
        ? btn("delete", "Remove selected exception", "danger full")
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
    $("create").onclick = () => {
      pop(
        "New exception",
        "<p>Start with a copy of the default layout. If you specify both conditions, both must match.</p>" +
          field("user", "User display name") +
          field("device", "Device or browser contains", "", "ipad") +
          btn("make", "Create profile", "primary full"),
      );
      $("make").onclick = () => {
        if (!val("user") && !val("device"))
          return fail("Enter a display name or device.");
        const { exceptions, ...base } = data,
          y = structuredClone(base);
        if (val("user")) y.user = val("user");
        if (val("device")) y.device = val("device");
        if (y.user && y.device) y.matchers_conditions = "AND";
        change(() => {
          profile = (data.exceptions ??= []).push(y) - 1;
          tab = 0;
        });
      };
    };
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
