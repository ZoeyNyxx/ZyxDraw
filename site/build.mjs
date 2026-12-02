// Builds the online demo (ZoeyNyxx/zyxd#6) into site/dist: index.html, app.js, style.css, icon.svg.
// `node site/build.mjs` builds once; `node site/build.mjs --serve` rebuilds on change and serves it.
import { copyFileSync, mkdirSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import * as esbuild from "esbuild";

const site = fileURLToPath(new URL(".", import.meta.url));
const out = `${site}dist/`;
const serve = process.argv.includes("--serve");

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
for (const file of ["index.html", "style.css", "icon.svg"]) copyFileSync(`${site}${file}`, `${out}${file}`);

const ctx = await esbuild.context({
  entryPoints: [`${site}src/main.ts`],
  outfile: `${out}app.js`,
  bundle: true,
  format: "esm",
  target: "es2022",
  minify: !serve,
  sourcemap: serve,
  legalComments: "none",
  loader: { ".zyxd": "text" },
  logLevel: "info",
});

if (serve) {
  await ctx.watch();
  const { port } = await ctx.serve({ servedir: out, port: 8080 });
  console.log(`Demo at http://localhost:${port}/ (static files are copied at start only)`);
} else {
  await ctx.rebuild();
  await ctx.dispose();
}
