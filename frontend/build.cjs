const fs = require("node:fs");
const licenses = ["yaml", "@mdi/js"]
  .map((n) => fs.readFileSync("node_modules/" + n + "/LICENSE", "utf8"))
  .join("\n").replaceAll("\r", "");
require("esbuild").buildSync({
  entryPoints: ["panel.js"],
  bundle: true,
  minify: true,
  loader: { ".html": "text" },
  banner: { js: "/*!\n" + licenses + "\n*/" },
  outfile: "../custom_components/sidebar_studio/panel.js",
});
