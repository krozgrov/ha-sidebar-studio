import { fixedItems } from "./options.mjs";
import { discover, renderedSidebar } from "./sidebar.mjs";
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
      const rendered = renderedSidebar(this);
      const { active, other, unavailable } = await discover(
        this._hass,
        rendered,
      );
      initial.panels = active;
      initial.fixed = fixedItems(this._hass);
      initial.otherPanels = other;
      initial.unavailable = unavailable;
      initial.displayOrder = rendered.map(({ path }) => "/" + path);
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
