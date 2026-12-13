# Sidebar Studio

A visual editor for [Custom Sidebar](https://github.com/elchininet/custom-sidebar) in Home Assistant. Administrators can drag panels into order, change names and icons, hide items, add links and section headings, and create exceptions for users and devices.

## Install

This first version targets Home Assistant 2026.12 or newer and the [sensor configuration](https://elchininet.github.io/custom-sidebar/configuration/configuration-file) of Custom Sidebar. Keep the original plugin installed. Verify that `custom-sidebar-config.yaml` exists beside `configuration.yaml` and that `sensor.custom_sidebar_configuration` exposes your configuration. The public file in `www` is unsupported.

1. Open HACS and select **⋮ → Custom repositories**.
2. Add `https://github.com/krozgrov/ha-sidebar-studio` as an **Integration**.
3. Download **Sidebar Studio** and restart Home Assistant.
4. Open **Settings → Devices & services → Add integration** and choose **Sidebar Studio**.
5. Open **Sidebar Studio** from the sidebar or visit `/sidebar-studio` as an administrator.

For a manual installation, copy `custom_components/sidebar_studio` into your configuration directory’s `custom_components` folder and follow steps 3–5 starting with the restart. The compiled editor ships with the integration.

## Add a Settings shortcut

Choose **From Settings**, search for a page such as Backups or Automations, and select one or more results. Choose **Add shortcuts** and drag them into place. For a specific device or integration, paste its Settings URL into the search box. The editor keeps the local path only. Use the pencil to customize its label.

The panel list comes from Home Assistant. Installed app shortcuts are available when Supervisor reports them. Settings shortcuts are suggestions and may require specific integrations or permissions. The preview estimates panel order and does not execute templates or simulate all matching exceptions. A hidden item does not restrict access.

## Save and recover

**Save & Apply** writes the entire configuration including all profiles. Check the YAML tab before saving. Only import trusted files, since Custom Sidebar can execute actions and templates. Basic validation checks structure and common item errors. Saving rewrites formatting and comments. Export a draft before leaving the page if you want to keep unsaved edits.

Before replacing a changed file, the editor keeps an exact copy under `.sidebar_studio` in the configuration directory. **Backups** restores one of the last 20 copies. A stale draft is rejected if the file has changed since loading. The editor requests a sensor update and reports whether it could confirm the result. Reload the browser to see the new sidebar.

Files must be regular UTF-8 YAML files no larger than 1 MiB. Aliases, custom tags, duplicate keys and non-JSON values are unsupported. If the file cannot be loaded, recover it manually from the backup directory. Removing the integration leaves the YAML and backups in place.

## Development

Build with Node.js 24 or newer in `frontend` using `npm ci` and `npm run build`. Commit the resulting panel.js alongside its sources. For the Python suite, use Python 3.14 with Home Assistant Core 2026.12.2 installed and run `python -m unittest discover -s tests -v` from the repository root.

Sidebar Studio is an independent community integration. The bundled editor includes the YAML library and Material Design Icons. Their notices are included in the bundle.
