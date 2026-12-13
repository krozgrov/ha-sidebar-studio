"""Set up one local editor."""

from homeassistant import config_entries

from . import DOMAIN


class SidebarStudioFlow(config_entries.ConfigFlow, domain=DOMAIN):
    VERSION = 1

    async def async_step_user(self, user_input=None):
        self._async_abort_entries_match()
        if user_input is None:
            return self.async_show_form(step_id="user")
        return self.async_create_entry(title="Sidebar Studio", data={})
