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
    result.map((x) => x[0]),
    ["lovelace", "spook", "home", "sidebar-studio"],
  );
  assert.equal(result[2][1], "Overview");
});
test("an opted-in dashboard and the default dashboard are visible", async () => {
  const result = await discover(
    hass({ hiddenPanels: ["home"], panelOrder: ["energy"] }),
    [],
  );
  assert.deepEqual(
    result.map((x) => x[0]),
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
    result.map((x) => x[0]),
    ["lovelace", "spook", "home"],
  );
});
test("no guessed panels if preferences and drawer are unavailable", async () => {
  assert.deepEqual(
    await discover(
      {
        panels,
        callWS: async () => {
          throw Error();
        },
      },
      [],
    ),
    [],
  );
});
