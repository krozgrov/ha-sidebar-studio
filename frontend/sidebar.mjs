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
  try {
    prefs = (
      await hass.callWS({ type: "frontend/get_user_data", key: "sidebar" })
    ).value;
  } catch {
    // Fall back to the visible buttons or configured rules only.
    if (!rendered.length) return [];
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
  const paths = rendered.length
    ? [...visible.keys()]
    : [...new Set([...order, home, ...Object.keys(panels)])];
  const result = [];
  for (const key of paths) {
    const p = panels[key];
    if (!p || ["config", "profile", "notfound"].includes(key)) continue;
    if (
      !rendered.length &&
      key !== home &&
      (!p.title ||
        p.show_in_sidebar === false ||
        hidden.includes(key) ||
        (p.default_visible === false && !order.includes(key)))
    )
      continue;
    const name =
      visible.get(key) || hass.localize?.("panel." + p.title) || p.title || key;
    result.push([key, name, p.icon || "mdi:view-dashboard"]);
  }
  return result;
}
