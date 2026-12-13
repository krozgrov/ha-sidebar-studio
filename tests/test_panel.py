import asyncio
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace
from unittest.mock import AsyncMock, Mock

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
            attributes={"config": {"title": "New"}}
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
        with self.assertRaises(Unauthorized):
            handler(hass, conn, msg)
        conn.user.is_admin = True

        async def run(**kwargs):
            handler(hass, conn, schema({**msg, **kwargs}))
            await tasks.pop()
            return conn.send_result.call_args.args[1]

        result = await run()
        result = await run(
            action="save", revision=result["revision"], config={"title": "New"}
        )
        self.assertTrue(result["refreshed"])
        hass.services.async_call.assert_awaited_once()
        await studio.async_unload_entry(hass, Mock())
        await run()
        conn.send_error.assert_called_once()
