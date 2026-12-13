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
    if (!p.title && !visible.get(key) && key !== home) continue;
    const name =
      visible.get(key) ||
      hass.localize?.("panel." + p.title) ||
      (p.title === "media_browser" ? "Media" : p.title || key);
    const entry = [key, name, p.icon || "mdi:view-dashboard"];
    const reason = hidden.includes(key)
      ? "Hidden in your profile"
      : p.show_in_sidebar === false
        ? "Off in Home Assistant"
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
        reason || (loaded ? "Outside this sidebar" : "Visibility unknown"),
      ]);
  }
  return { active, other };
}
