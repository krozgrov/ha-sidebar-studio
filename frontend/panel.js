import { mount } from "./app.js";
import template from "./base.html";

class SidebarStudio extends HTMLElement {
  set hass(value) {
    this._hass = value;
    if (!this.shadowRoot) {
      this.attachShadow({ mode: "open" });
      this.load();
    }
  }
  async load() {
    const root = this.shadowRoot;
    root.textContent = "Loading Sidebar Studio…";
    try {
      const api = (payload) =>
        this._hass.callWS({ type: "sidebar_studio/config", ...payload });
      const initial = await api({ action: "load" });
      const panels =
        this._hass.panels || (await this._hass.callWS({ type: "get_panels" }));
      initial.panels = Object.entries(panels)
        .filter(
          ([key, p]) =>
            p.title && p.show_in_sidebar !== false && key !== "sidebar-studio",
        )
        .map(([key, p]) => [
          p.url_path || key,
          p.title,
          p.icon || "mdi:view-dashboard",
        ]);
      root.innerHTML = template;
      mount(root, initial, api);
    } catch (e) {
      root.textContent =
        "Sidebar Studio — " +
        (e.message || "Could not load configuration.") +
        " ";
      const retry = document.createElement("button");
      retry.textContent = "Retry";
      retry.onclick = () => this.load();
      root.append(retry);
    }
  }
}
if (!customElements.get("ha-sidebar-studio"))
  customElements.define("ha-sidebar-studio", SidebarStudio);
