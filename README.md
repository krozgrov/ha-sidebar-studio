[![GitHub release](https://img.shields.io/github/release/krozgrov/ha-sidebar-studio.svg)](https://github.com/krozgrov/ha-sidebar-studio/releases)
[![GitHub stars](https://img.shields.io/github/stars/krozgrov/ha-sidebar-studio.svg)](https://github.com/krozgrov/ha-sidebar-studio/stargazers)
![GitHub License](https://img.shields.io/github/license/krozgrov/ha-sidebar-studio)

# Sidebar Studio for Home Assistant

Sidebar Studio lets Home Assistant administrators edit [Custom Sidebar](https://github.com/elchininet/custom-sidebar) without editing YAML by hand. Drag panels into order, hide items and add shortcuts to Settings pages. Preview the changes before saving them to your existing configuration.

**Requires Home Assistant 2026.12 or newer, an administrator account and the sensor-based Custom Sidebar plugin.** [Install Sidebar Studio](#installation) · [Configure the integration](#configuration) · [Get help](#support)

---

## Sponsor

If you find this integration useful, consider supporting development.

<a href="https://www.buymeacoffee.com/krozgrov" target="_blank"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me A Coffee" height="60" width="217"></a>

---

## Release notes

### [0.2.0 – Pinned items and sidebar controls](https://github.com/krozgrov/ha-sidebar-studio/releases/tag/0.2.0)

- Drag items between **Menu order** and **Pinned to bottom**, or use the pin button and arrows on a phone. The preview shows both groups.
- Move, rename or hide Settings, Notifications and Profile.
- Set sidebar and drawer widths, a default landing page, redirect exceptions and whether Home Assistant’s sidebar editor is available.
- Choose where links open, configure click actions and set colors for individual items.
- Include or exclude users and devices from profiles, and filter by administrator or owner status.
- Confirm a save only when the Custom Sidebar sensor is available and reports the saved configuration.

### [0.1.5 – Home Assistant themes and mobile layout](https://github.com/krozgrov/ha-sidebar-studio/releases/tag/0.1.5)

- Sidebar Studio follows your Home Assistant theme. The preview uses your Custom Sidebar colors when set.
- On narrow screens, menu controls appear below each item’s name and the preview sits below the editor.
- Tabs, dialogs and long links fit smaller screens. Editing and reordering controls have larger touch targets.

[View all releases](https://github.com/krozgrov/ha-sidebar-studio/releases)

---

## Features

- **Items** — Drag panels into order or use the arrows. Change labels and icons, hide items, and add custom links or section headings.
- **Menu order and Pinned to bottom** — Hidden panels stay in their group. A crossed-out eye marks hidden items and the label explains why. Missing built-in pages appear under **Unavailable panels** without a shortcut button.
- **From Settings** — Search for pages such as Automations, Backups and Devices. Select several shortcuts at once or paste the Settings URL for a specific device.
- **Appearance** — Set sidebar colors, startup mode and widths. Override colors for individual items in the item editor.
- **Profiles** — Include or exclude users and devices. Filter by administrator or owner status and choose whether all or any conditions must match.
- **YAML** — Review all profiles, import a trusted configuration or export a draft.
- **Backups** — Restore any of the last 20 saved copies.

![Sidebar Studio editor with Map hidden and an Automations shortcut visible in the preview](https://raw.githubusercontent.com/krozgrov/ha-sidebar-studio/main/docs/sidebar-studio.png)

This example pins Backups above Settings and hides Map from the preview. The rule stays in the editor so you can show Map again. Hiding an item does not change who can access it.

---

## Installation

### Before you install

1. Install [Custom Sidebar](https://github.com/elchininet/custom-sidebar). It renders the sidebar. Sidebar Studio edits its configuration.
2. Follow [Custom Sidebar’s command-line sensor instructions](https://elchininet.github.io/custom-sidebar/configuration/configuration-file#using-a-command_line-sensor-configuration). Put `custom-sidebar-config.yaml` beside `configuration.yaml` and load `custom-sidebar-plugin-sensor.js`. Use only the sensor setup. The editor cannot read a public configuration in `www`.
3. Restart Home Assistant after configuring the sensor. In **Settings → Tools → States**, find `sensor.custom_sidebar_configuration` and check that the `config` attribute contains your sidebar rules. On older interfaces, look under **Developer tools → States**.

### HACS

Open **HACS**, search for **Sidebar Studio** under **Integrations**, select **Download**, and restart Home Assistant. Continue to [Configuration](#configuration).

If Sidebar Studio doesn’t appear in your catalog, open **HACS → ⋮ → Custom repositories**. Enter `https://github.com/krozgrov/ha-sidebar-studio`, choose **Integration**, and select **Add**. Search for **Sidebar Studio** again and follow the download steps above.

### Manual installation

1. Download `ha-sidebar-studio-<version>.zip` from the [latest stable release](https://github.com/krozgrov/ha-sidebar-studio/releases/latest).
2. Extract it into your Home Assistant configuration directory. Verify that `custom_components/sidebar_studio/manifest.json` exists.
3. Restart Home Assistant and continue to [Configuration](#configuration).

## Configuration

### Setup

1. Go to **Settings → Devices & Services → Add Integration**.
2. Search for **Sidebar Studio** and confirm setup.
3. Open **Sidebar Studio** from the sidebar. If the entry is hidden, visit `/sidebar-studio` on your Home Assistant instance.

Setup leaves your configuration file unchanged.

### Find a hidden panel

Open **Items → Menu order**. Select the crossed-out eye to show a panel hidden by Custom Sidebar or see how to restore it in Home Assistant. To restore an original item for your account, open **Profile → Appearance → Edit** and choose **Show**. If a dashboard is off for everyone, check **Settings → Dashboards**. **Add shortcut** creates a separate link and leaves the native sidebar settings alone.

Sidebar Studio checks the [built-in dashboards](https://www.home-assistant.io/dashboards/dashboards/) plus Calendar and Media. To-do lists may be unavailable until a to-do integration loads. [Home Assistant keeps Settings, Notifications and the user profile fixed](https://www.home-assistant.io/dashboards/customizing-the-sidebar/) at the bottom.

### Pin items and edit fixed navigation

In **Items**, select the pin to move a panel above Settings. Use the arrows to position it. Select the crossed-out pin to send it back to the main menu. Settings, Notifications and Profile can also be moved, renamed or hidden. Keep a way to reach Settings and Sidebar Studio.

Custom Sidebar places explicitly ordered items first. Editing a fixed item may add rules for the fixed items above it to preserve their order. Notifications matches by its translated text, so check the label when sharing a configuration across languages. Profile uses the signed-in user’s name in the preview. Home Assistant permissions still apply.

### Sidebar behavior and actions

- Under **Appearance → Sidebar behavior**, enter a width such as `280` or `18rem` and optionally a drawer width such as `85vw`. Choose whether Home Assistant’s native sidebar editor is available.
- A default landing path can redirect on reload. To keep direct links working, enter exceptions such as `/sidebar-studio` and `/config/*` on separate lines.
- Under **Edit → Link and click action**, choose a link target, navigate to a local path, call a service, open an entity or restart dialog, or supply trusted JavaScript. Optional service data uses a JSON object. Use an empty destination for new action-only items or `#` for an existing item. The preview never runs actions.
- Under **Profiles**, select a profile and return to **Profiles → Edit conditions** to change its matching rules. Each profile is previewed separately.

### Add a Settings shortcut

1. Select **From Settings** and search for **Automations**.
2. Select the page and add the shortcut. Drag it to the desired position.
3. Use the pencil to change its label or icon. Check the preview on the right.

For a specific device or integration, paste its Settings URL into the search box. The editor keeps only the local path. Installed app shortcuts appear when Supervisor provides the app list. Some pages require additional permissions or integrations.

### Save and verify

1. Review the **YAML** tab. It includes all profiles. The preview does not run templates or combine every matching exception.
2. Select **Save & Apply** and confirm. Sidebar Studio backs up the current file before replacing it. Saving rewrites formatting and removes comments.
3. Wait for sensor confirmation, then reload the browser and check the sidebar. If the refresh is unconfirmed, check the sensor’s `config` attribute before saving again.

Use **Export** to keep unsaved edits before leaving the page. If another editor changes the file, Sidebar Studio rejects the stale draft. Export your work, reopen the panel and review the newer configuration.

### Restore a backup

Open **Backups**, select a timestamp in UTC and choose **Restore file**. This replaces the active configuration and the current draft. If the panel cannot load the file, copy a backup from `.sidebar_studio/` in your Home Assistant configuration directory to `custom-sidebar-config.yaml` and refresh the sensor.

---

## Configuration file details

Use a regular UTF-8 YAML file no larger than 1 MiB. The editor rejects aliases, custom tags, duplicate keys and values that cannot be represented in JSON. It checks common rule errors but cannot validate every Custom Sidebar option. Import only trusted files because Custom Sidebar can execute actions and templates.

### Privacy and removal

Sidebar Studio requires no credentials and sends no configuration to an external service. Only administrators can open the editor or use its load, save and restore commands. The Custom Sidebar sensor exposes configuration as a Home Assistant state attribute. Keep secrets out of sidebar files, exported drafts and backups. Hiding a panel does not restrict access.

To remove the editor, open **Settings → Devices & services → Sidebar Studio**, delete the entry, then remove the download from HACS and restart Home Assistant. Removing Sidebar Studio leaves Custom Sidebar, your configuration and the backups in place.

---

## Development

The integration includes the compiled editor. To rebuild it, use Node.js 24 or newer and run `npm ci` and `npm run build` in `frontend`. Commit the generated `custom_components/sidebar_studio/panel.js` with its sources.

Run these checks from the repository root with Python 3.14 and Home Assistant Core 2026.12.2 installed.

```sh
python -m unittest discover -s tests -v
node --test frontend/sidebar.test.mjs
```

---

## Acknowledgements

Thanks to [elchininet](https://github.com/elchininet) for [Custom Sidebar](https://github.com/elchininet/custom-sidebar). Sidebar Studio is an independent community integration. The editor bundle includes notices for the YAML library and Material Design Icons.

---

## License

MIT License – see [LICENSE](LICENSE) for details.

---

## Support

If the editor can’t load your file, check the [sensor setup](#before-you-install), file location and permissions. If a save succeeds but the sensor doesn’t confirm it, check its state and its `config` attribute before retrying. [Restore a backup](#restore-a-backup) if necessary.

[Open an issue](https://github.com/krozgrov/ha-sidebar-studio/issues) for bugs or feature requests. Include your Home Assistant, Sidebar Studio and Custom Sidebar versions and the steps to reproduce the problem.

To enable debug logging, merge the following settings into `configuration.yaml` and restart Home Assistant.

```yaml
logger:
  default: warning
  logs:
    custom_components.sidebar_studio: debug
```

Turn debug logging off after troubleshooting. Remove tokens, private URLs and personal information from logs and screenshots before sharing them.
