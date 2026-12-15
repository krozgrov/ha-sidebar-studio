"""Admin-only Custom Sidebar editor."""

import asyncio
import logging
from pathlib import Path

import voluptuous as vol
from homeassistant.components import frontend, panel_custom, websocket_api
from homeassistant.components.http import StaticPathConfig
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import STATE_UNAVAILABLE, STATE_UNKNOWN
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import config_validation as cv

from .storage import Invalid, process

DOMAIN = "sidebar_studio"
CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)
PANEL = "sidebar-studio"
MODULE = "/sidebar_studio_assets/panel.js"
SENSOR = "sensor.custom_sidebar_configuration"
_LOGGER = logging.getLogger(__name__)


async def async_setup(hass: HomeAssistant, config: dict) -> bool:
    hass.data[DOMAIN] = {"active": False, "lock": asyncio.Lock()}
    await hass.http.async_register_static_paths(
        [StaticPathConfig(MODULE, str(Path(__file__).with_name("panel.js")), False)]
    )
    websocket_api.async_register_command(hass, handle)
    return True


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    await panel_custom.async_register_panel(
        hass,
        frontend_url_path=PANEL,
        webcomponent_name="ha-sidebar-studio",
        sidebar_title="Sidebar Studio",
        sidebar_icon="mdi:page-layout-sidebar-left",
        module_url=MODULE + "?v=0.2.0",
        require_admin=True,
        embed_iframe=False,
        trust_external=False,
    )
    hass.data[DOMAIN]["active"] = True
    return True


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    async with hass.data[DOMAIN]["lock"]:
        hass.data[DOMAIN]["active"] = False
        frontend.async_remove_panel(hass, PANEL)
    return True


def installed_apps(hass):
    if "hassio" not in hass.config.components:
        return []
    try:
        from homeassistant.components.hassio.coordinator import get_addons_list

        return [[a["slug"], a["name"]] for a in get_addons_list(hass)]
    except (HomeAssistantError, ImportError, KeyError, TypeError, ValueError):
        _LOGGER.debug("Installed app list unavailable")
        return []


@websocket_api.websocket_command(
    {
        vol.Required("type"): "sidebar_studio/config",
        vol.Required("action"): vol.In(["load", "save", "restore"]),
        vol.Optional("revision"): str,
        vol.Optional("config"): dict,
        vol.Optional("backup"): str,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def handle(hass, connection, msg):
    state = hass.data[DOMAIN]
    async with state["lock"]:
        if not state["active"]:
            connection.send_error(msg["id"], "disabled", "Sidebar Studio is disabled.")
            return
        try:
            result = await hass.async_add_executor_job(
                process, Path(hass.config.path()), msg
            )
        except Invalid as err:
            connection.send_error(msg["id"], "invalid_config", str(err))
            return
        except OSError:
            connection.send_error(
                msg["id"],
                "file_error",
                "Check sidebar file and backup directory permissions.",
            )
            return
        if msg["action"] == "load":
            result["apps"] = installed_apps(hass)
        else:
            result["refreshed"] = False
            try:
                if hass.states.get(SENSOR) is not None:
                    async with asyncio.timeout(15):
                        await hass.services.async_call(
                            "homeassistant",
                            "update_entity",
                            {"entity_id": SENSOR},
                            blocking=True,
                        )
                    sensor = hass.states.get(SENSOR)
                    result["refreshed"] = bool(
                        sensor
                        and sensor.state not in (STATE_UNKNOWN, STATE_UNAVAILABLE)
                        and sensor.attributes.get("config") == result["config"]
                    )
            except Exception:  # noqa: BLE001 - report partial success after writing
                _LOGGER.warning(
                    "Saved sidebar but could not refresh configuration sensor"
                )
        connection.send_result(msg["id"], result)
