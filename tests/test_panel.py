import asyncio
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace
from unittest.mock import AsyncMock, Mock, patch

from homeassistant.components import frontend
from homeassistant.exceptions import Unauthorized

from custom_components import sidebar_studio as studio


class Panel(unittest.IsolatedAsyncioTestCase):
    async def test_panel_and_commands(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        path = Path(temp.name) / "custom-sidebar-config.yaml"
        path.write_text("title: Original")
        hass = Mock()
        hass.data = {frontend.DATA_PANELS: {}}
        hass.config.path.return_value = temp.name
        hass.config.components = set()
        hass.http.async_register_static_paths = AsyncMock()
        hass.async_add_executor_job = asyncio.to_thread
        hass.services.async_call = AsyncMock()
        hass.states.get.return_value = SimpleNamespace(
            state="OK", attributes={"config": {"title": "New"}}
        )
        tasks = []
        hass.async_create_background_task = lambda coro, *a, **kw: tasks.append(
            asyncio.create_task(coro)
        )
        await studio.async_setup(hass, {})
        await studio.async_setup_entry(hass, Mock())
        self.assertTrue(hass.data[frontend.DATA_PANELS][studio.PANEL].require_admin)
        handler, schema = hass.data["websocket_api"]["sidebar_studio/config"]
        conn = Mock()
        msg = {"type": "sidebar_studio/config", "action": "load", "id": 1}
        conn.user.is_admin = False
        for action in ("load", "save", "restore"):
            with self.subTest(action=action), self.assertRaises(Unauthorized):
                handler(hass, conn, schema({**msg, "action": action}))
        self.assertFalse(tasks)
        self.assertEqual(path.read_text(), "title: Original")
        conn.user.is_admin = True

        async def run(**kwargs):
            handler(hass, conn, schema({**msg, **kwargs}))
            await tasks.pop()
            if conn.send_result.called:
                return conn.send_result.call_args.args[1]
            return None

        result = await run()
        result = await run(
            action="save", revision=result["revision"], config={"title": "New"}
        )
        self.assertTrue(result["refreshed"])
        hass.services.async_call.assert_awaited_once()
        for state in ("unknown", "unavailable", "OK", None):
            with self.subTest(state=state):
                hass.states.get.return_value = (
                    SimpleNamespace(
                        state=state,
                        attributes={
                            "config": {"title": "Stale" if state == "OK" else "New"}
                        },
                    )
                    if state
                    else None
                )
                result = await run(
                    action="save", revision=result["revision"], config={"title": "New"}
                )
                self.assertFalse(result["refreshed"])

        hass.states.get.return_value = SimpleNamespace(state="OK", attributes={})
        hass.services.async_call.side_effect = TimeoutError("private-test-value")
        with self.assertLogs(studio.__name__, "WARNING") as logs:
            result = await run(
                action="restore",
                revision=result["revision"],
                backup=result["backups"][0],
            )
        self.assertNotIn("private-test-value", str(logs.output))
        self.assertFalse(result["refreshed"])
        self.assertEqual(path.read_text(), "title: Original")

        await studio.async_unload_entry(hass, Mock())
        self.assertNotIn(studio.PANEL, hass.data[frontend.DATA_PANELS])
        conn.reset_mock()
        for action in ("load", "save", "restore"):
            await run(
                action=action, revision=result["revision"], config={"title": "Blocked"}
            )
            self.assertEqual(conn.send_error.call_args.args[1], "disabled")
        conn.send_result.assert_not_called()
        self.assertEqual(path.read_text(), "title: Original")
        await studio.async_setup_entry(hass, Mock())
        self.assertEqual((await run())["config"], {"title": "Original"})
        hass.http.async_register_static_paths.assert_awaited_once()

    def test_app_lookup_does_not_log_exception_details(self):
        hass = Mock()
        hass.config.components = {"hassio"}
        with (
            patch.dict(
                "sys.modules",
                {
                    "homeassistant.components.hassio.coordinator": SimpleNamespace(
                        get_addons_list=Mock(
                            side_effect=ValueError("private-test-value")
                        )
                    )
                },
            ),
            self.assertLogs(studio.__name__, "DEBUG") as logs,
        ):
            self.assertEqual(studio.installed_apps(hass), [])
        self.assertNotIn("private-test-value", str(logs.output))
