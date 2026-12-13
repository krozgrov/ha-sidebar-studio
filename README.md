[![GitHub release](https://img.shields.io/github/release/krozgrov/ha-sidebar-studio.svg)](https://github.com/krozgrov/ha-sidebar-studio/releases)
[![GitHub stars](https://img.shields.io/github/stars/krozgrov/ha-sidebar-studio.svg)](https://github.com/krozgrov/ha-sidebar-studio/stargazers)
![GitHub License](https://img.shields.io/github/license/krozgrov/ha-sidebar-studio)

# Sidebar Studio Integration for Home Assistant

Sidebar Studio lets Home Assistant administrators edit [Custom Sidebar](https://github.com/elchininet/custom-sidebar) without writing YAML. Drag panels into order, hide items and add shortcuts to Settings pages. Preview the changes before saving them to your existing configuration.

---

## Sponsor

If you find this integration useful, consider supporting development.

<a href="https://www.buymeacoffee.com/krozgrov" target="_blank"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me A Coffee" height="60" width="217"></a>

---

## [0.1.3 – Default panels and native icons](https://github.com/krozgrov/ha-sidebar-studio/releases/tag/0.1.3)

- **Items → Hidden panels** shows why a panel is missing. The menu list labels items hidden by Custom Sidebar rules.
- **Unavailable panels** lists built-in pages that Home Assistant hasn’t registered for your account, without offering a broken shortcut.
- The editor and preview use Home Assistant’s native icons when no custom icon is set.

## [0.1.2 – Find hidden panels](https://github.com/krozgrov/ha-sidebar-studio/releases/tag/0.1.2)

- Open **Items → Other panels** to find registered panels missing from your sidebar, including Media. Each entry shows its path and visibility status.
- Choose **Add shortcut** to create a link in the current configuration. Your personal Home Assistant sidebar preferences stay unchanged.
- Panels already covered by a rule or shortcut stay out of the extra list.

## [0.1.1 – Sidebar visibility and icons](https://github.com/krozgrov/ha-sidebar-studio/releases/tag/0.1.1)

- The editor uses the names and order of visible sidebar items when available. Otherwise, it checks the signed-in user’s sidebar preferences.
- Hidden panels and fixed navigation items such as Settings no longer appear automatically in the menu list. Existing YAML rules remain editable.
- Sidebar Studio now includes light and dark logos and updated icons.

[View all releases](https://github.com/krozgrov/ha-sidebar-studio/releases)

---

# **Sidebar Studio Features**

- **Items** — Drag panels into order or use the arrows. Change labels and icons, hide items, and add custom links or section headings.
- **Hidden panels** — Check which panels are hidden in your profile or in Home Assistant. Rules hidden by Custom Sidebar stay in the menu list with a label. Missing built-in pages appear under **Unavailable panels** without a shortcut button.
- **From Settings** — Search for pages such as Automations, Backups and Devices. Select several shortcuts at once or paste the Settings URL for a specific device.
- **Appearance** — Change the sidebar title, subtitle, colors and startup mode.
- **Profiles** — Create exceptions for specific users or devices.
- **YAML** — Review all profiles, import a trusted configuration or export a draft.
- **Backups** — Restore any of the last 20 saved copies.

![Sidebar Studio editor with Map hidden and an Automations shortcut visible in the preview](https://raw.githubusercontent.com/krozgrov/ha-sidebar-studio/main/docs/sidebar-studio.png)

In this example, the eye button hides Map from the preview. The rule stays in the editor so you can show Map again. Hiding an item does not change who can access it.

---

# **Installation**

## Prerequisites

1. Home Assistant 2026.12 or newer and an administrator account.
2. [Custom Sidebar](https://github.com/elchininet/custom-sidebar) installed and configured using the [command-line sensor method](https://elchininet.github.io/custom-sidebar/configuration/configuration-file). Keep the plugin installed. It renders the sidebar.
3. An existing `custom-sidebar-config.yaml` beside `configuration.yaml`. Sidebar Studio does not read the public file in `www`.

Before installing, open **Developer tools → States** and look up `sensor.custom_sidebar_configuration`. Its `config` attribute should contain your sidebar rules.

Choose one installation method below.

---

## Manual Installation

1. Download the `ha-sidebar-studio-<version>.zip` asset from the [latest release](https://github.com/krozgrov/ha-sidebar-studio/releases/latest).
2. Extract it into your Home Assistant configuration directory. Check that `custom_components/sidebar_studio/manifest.json` is present.
3. Restart Home Assistant.

---

## HACS Installation

1. Open **HACS** and select **⋮ → Custom repositories**.
2. Enter `https://github.com/krozgrov/ha-sidebar-studio`, select **Integration** and click **Add**.
3. Search for **Sidebar Studio** and select **Download**.
4. Restart Home Assistant.

---

# **Configuration**

## Setup

1. Go to **Settings → Devices & Services → Add Integration**.
2. Search for **Sidebar Studio** and confirm setup.
3. Open **Sidebar Studio** from the sidebar. If the entry is hidden, visit `/sidebar-studio` on your Home Assistant instance.

Setup leaves your configuration file unchanged.

## Find a hidden panel

Open **Items → Hidden panels**. To restore an original item for your account, open **Profile → Appearance → Edit** and choose **Show**. If a dashboard is off for everyone, check **Settings → Dashboards**. **Add shortcut** creates a separate link and leaves the native sidebar settings alone.

Sidebar Studio checks the [built-in dashboards](https://www.home-assistant.io/dashboards/dashboards/) plus Calendar and Media. To-do lists may be unavailable until a to-do integration loads. [Home Assistant keeps Settings, Notifications and the user profile fixed](https://www.home-assistant.io/dashboards/customizing-the-sidebar/) at the bottom.

## Add a Settings shortcut

1. Select **From Settings** and search for **Automations**.
2. Select the page and add the shortcut. Drag it to the desired position.
3. Use the pencil to change its label or icon. Check the preview on the right.

For a specific device or integration, paste its Settings URL into the search box. The editor keeps only the local path. Installed app shortcuts appear when Supervisor provides the app list. Some pages require additional permissions or integrations.

## Save and verify

1. Review the **YAML** tab. It includes all profiles. The preview does not run templates or combine every matching exception.
2. Select **Save & Apply** and confirm. Sidebar Studio backs up the current file before replacing it. Saving rewrites formatting and removes comments.
3. Wait for sensor confirmation, then reload the browser and check the sidebar. If the refresh is unconfirmed, check the sensor’s `config` attribute before saving again.

Use **Export** to keep unsaved edits before leaving the page. If another editor changes the file, Sidebar Studio rejects the stale draft. Export your work, reopen the panel and review the newer configuration.

## Restore a backup

Open **Backups**, select a timestamp in UTC and choose **Restore file**. This replaces the active configuration and the current draft. If the panel cannot load the file, copy a backup from `.sidebar_studio/` in your Home Assistant configuration directory to `custom-sidebar-config.yaml` and refresh the sensor.

---

# **Configuration file details**

Use a regular UTF-8 YAML file no larger than 1 MiB. The editor rejects aliases, custom tags, duplicate keys and values that cannot be represented in JSON. It checks common rule errors but cannot validate every Custom Sidebar option. Import only trusted files because Custom Sidebar can execute actions and templates.

Removing Sidebar Studio leaves your configuration and backups in place.

---

# Development

The integration includes the compiled editor. To rebuild it, use Node.js 24 or newer and run `npm ci` and `npm run build` in `frontend`. Commit the generated `custom_components/sidebar_studio/panel.js` with its sources.

Run these checks from the repository root with Python 3.14 and Home Assistant Core 2026.12.2 installed.

```sh
python -m unittest discover -s tests -v
node --test frontend/sidebar.test.mjs
```

---

# Acknowledgements

Thanks to [elchininet](https://github.com/elchininet) for [Custom Sidebar](https://github.com/elchininet/custom-sidebar). Sidebar Studio is an independent community integration. The editor bundle includes notices for the YAML library and Material Design Icons.

---

# License

MIT License – see [LICENSE](LICENSE) for details.

---

# Support

[Open an issue](https://github.com/krozgrov/ha-sidebar-studio/issues) for bugs or feature requests. Include your Home Assistant, Sidebar Studio and Custom Sidebar versions and the steps to reproduce the problem.

To enable debug logging, merge the following settings into `configuration.yaml` and restart Home Assistant.

```yaml
logger:
  default: warning
  logs:
    custom_components.sidebar_studio: debug
```

Turn debug logging off after troubleshooting. Remove tokens, private URLs and personal information from logs and screenshots before sharing them.
