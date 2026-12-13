import test from "node:test";
import assert from "node:assert/strict";
import { discover } from "./sidebar.mjs";

const panels = {
  lovelace: { title: "Overview" },
  home: { title: "home" },
  config: { title: "config" },
  profile: { title: "profile" },
  notfound: { title: "notfound" },
  map: { title: "Map" },
  energy: { title: "energy", default_visible: false },
  media: { title: "Media", show_in_sidebar: false },
  spook: { title: "Spook" },
  "sidebar-studio": { title: "Sidebar Studio" },
};
function hass(value) {
  return {
    panels,
    callWS: async (msg) => {
      assert.deepEqual(msg, { type: "frontend/get_user_data", key: "sidebar" });
      return { value };
    },
    localize: (k) => (k === "panel.home" ? "Overview" : undefined),
  };
}
test("personal visibility, default visibility and fixed navigation", async () => {
  const result = await discover(
    hass({ hiddenPanels: ["map"], panelOrder: ["lovelace", "spook"] }),
    [],
  );
  assert.deepEqual(
    result.active.map((x) => x[0]),
    ["lovelace", "spook", "home", "sidebar-studio"],
  );
  assert.equal(result.active[2][1], "Overview");
});
test("an opted-in dashboard and the default dashboard are visible", async () => {
  const result = await discover(
    hass({ hiddenPanels: ["home"], panelOrder: ["energy"] }),
    [],
  );
  assert.deepEqual(
    result.active.map((x) => x[0]),
    ["energy", "home", "lovelace", "map", "spook", "sidebar-studio"],
  );
});
test("rendered menu controls order and labels even with repeated names", async () => {
  const result = await discover(hass(null), [
    { path: "lovelace", title: "Overview" },
    { path: "spook", title: "Spook" },
    { path: "home", title: "Overview" },
  ]);
  assert.deepEqual(
    result.active.map((x) => x[0]),
    ["lovelace", "spook", "home"],
  );
});
test("no guessed panels if preferences and drawer are unavailable", async () => {
  assert.deepEqual(
    (
      await discover(
        {
          panels,
          callWS: async () => {
            throw Error();
          },
        },
        [],
      )
    ).active,
    [],
  );
});

test("all named panels remain discoverable without changing the visible menu", async () => {
  const result = await discover(hass({ hiddenPanels: ["map"] }), [
    { path: "home", title: "Overview" },
  ]);
  assert.deepEqual(
    result.active.map((x) => x[0]),
    ["home"],
  );
  assert.deepEqual(
    result.other.map((x) => x[0]),
    ["lovelace", "map", "energy", "media", "spook", "sidebar-studio"],
  );
  assert.deepEqual(
    result.other.slice(1, 4).map((x) => x[3]),
    ["Hidden in your profile", "Hidden by default", "Off in Home Assistant"],
  );
});
test("personal Media hiding and app-disabled dashboards are distinct from system routes", async () => {
  const client = hass({ hiddenPanels: ["media-browser"] });
  client.panels = {
    home: panels.home,
    "media-browser": { title: "media_browser", icon: "mdi:play-box-multiple" },
    climate: { title: "Climate", show_in_sidebar: false },
    config: panels.config,
    profile: panels.profile,
    internal: { title: null },
  };
  const { active, other } = await discover(client, []);
  assert.deepEqual(
    active.map((x) => x[0]),
    ["home"],
  );
  assert.deepEqual(
    other.map((x) => x[1]),
    ["Media", "Climate"],
  );
  assert.equal(other[0][3], "Hidden in your profile");
});
