// https://www.home-assistant.io/dashboards/dashboards/
// Calendar and Media also have native panels when their integrations load.
// Missing routes are informational only. Never synthesize a dashboard link.
// Keep the native panel icons alongside their labels so hidden and
// unavailable entries use the same symbols as the Home Assistant sidebar.
const defaults = new Map([
  ["home", { title: "Overview", icon: "mdi:home" }],
  ["map", { title: "Map", icon: "mdi:map" }],
  ["energy", { title: "Energy", icon: "mdi:lightning-bolt" }],
  ["logbook", { title: "Activity", icon: "mdi:format-list-bulleted-type" }],
  ["history", { title: "History", icon: "mdi:chart-box" }],
  ["media-browser", { title: "Media", icon: "mdi:play-box-multiple" }],
  ["todo", { title: "To-do lists", icon: "mdi:clipboard-list" }],
  ["light", { title: "Lights", icon: "mdi:lamps" }],
  ["security", { title: "Security", icon: "mdi:security" }],
  ["climate", { title: "Climate", icon: "mdi:home-thermometer" }],
  ["maintenance", { title: "Maintenance", icon: "mdi:wrench" }],
  ["calendar", { title: "Calendar", icon: "mdi:calendar" }],
]);

export function stockIcon(path) {
  return defaults.get(path)?.icon;
}

function panelLabel(hass, key, p) {
  const localized = p.title && hass.localize?.("panel." + p.title);
  if (localized) return localized;
  if (!p.title || p.title === key || p.title === "media_browser") {
    return defaults.get(key)?.title || p.title || key;
  }
  return p.title;
}

// Prefer the browser's rendered order and labels, including Custom Sidebar changes.
// Mobile drawers and future frontend versions may not expose these elements.
export function renderedSidebar(host) {
  for (let node = host; node; node = node.getRootNode().host) {
    const sidebar = node.getRootNode().querySelector("ha-sidebar")?.shadowRoot;
    if (!sidebar) continue;
    const buttons = [...sidebar.querySelectorAll('[id^="sidebar-panel-"]')];
    if (!buttons.length) continue;
    return buttons
      .filter((el) => getComputedStyle(el).display !== "none" && !el.hidden)
      .sort(
        (a, b) =>
          Number(getComputedStyle(a).order) - Number(getComputedStyle(b).order),
      )
      .map((el) => ({
        path: el.id.slice("sidebar-panel-".length),
        title: el.querySelector(".item-text")?.textContent.trim(),
      }));
  }
  return [];
}

function legacy(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}

export async function discover(hass, rendered) {
  const panels = hass.panels || (await hass.callWS({ type: "get_panels" }));
  let prefs;
  let loaded = true;
  try {
    prefs = (
      await hass.callWS({ type: "frontend/get_user_data", key: "sidebar" })
    ).value;
  } catch {
    loaded = false;
  }
  const order = prefs?.panelOrder ?? legacy("sidebarPanelOrder") ?? [];
  const hidden = prefs?.hiddenPanels ?? legacy("sidebarHiddenPanels") ?? [];
  let home =
    hass.userData?.default_panel ||
    hass.systemData?.default_panel ||
    legacy("defaultPanel") ||
    "home";
  if (home === "lovelace" && !panels.lovelace) home = "home";
  const visible = new Map(rendered.map(({ path, title }) => [path, title]));
  // A drawer is only a snapshot of visible buttons. Keep named panels
  // omitted from it available for editing, never as inferred YAML rules.
  const paths = new Set([
    ...visible.keys(),
    ...order,
    home,
    ...Object.keys(panels),
  ]);
  const active = [];
  const other = [];
  for (const key of paths) {
    const p = panels[key];
    if (!p || ["config", "profile", "notfound"].includes(key)) continue;
    if (!p.title && !visible.get(key) && key !== home && !defaults.has(key))
      continue;
    const name = visible.get(key) || panelLabel(hass, key, p);
    const entry = [key, name, p.icon || stockIcon(key) || "mdi:view-dashboard"];
    const reason = hidden.includes(key)
      ? "Hidden in your profile"
      : !p.title || p.show_in_sidebar === false
        ? "Hidden in Home Assistant"
        : p.default_visible === false && !order.includes(key)
          ? "Hidden by default"
          : null;
    const shown = rendered.length
      ? visible.has(key)
      : loaded && (key === home || !reason);
    if (shown) active.push(entry);
    else
      other.push([
        ...entry,
        reason || (loaded ? "Hidden from this sidebar" : "Visibility unknown"),
      ]);
  }
  const unavailable = [...defaults]
    .filter(([key]) => !panels[key] && !visible.has(key))
    .map(([key, { title }]) => [key, title]);
  return { active, other, unavailable };
}

// A missing button alone may be the result of the saved Custom Sidebar rule.
// A draft that explicitly shows it must be able to override that snapshot.
export function visibility(hide, reason) {
  const native = Boolean(reason) && reason !== "Visibility unknown" &&
    (reason !== "Hidden from this sidebar" || hide == null);
  const off = native || hide === true;
  const action = native ? "How to show this panel"
    : typeof hide === "string" ? "Visibility controlled by template"
    : off ? "Show" : "Hide";
  return { native, off, action };
}
