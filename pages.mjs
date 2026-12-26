import { build } from "esbuild";
import { mkdirSync, readFileSync, writeFileSync, copyFileSync } from "node:fs";
mkdirSync("docs", { recursive: true });
await build({
  entryPoints: ["portfolio.js"],
  outfile: "docs/demo.js",
  external: ["./pdf.min.mjs"],
  bundle: true,
  minify: true,
});
for (const file of ["pdf.min.mjs", "pdf.worker.min.mjs"])
  copyFileSync("node_modules/pdfjs-dist/build/" + file, "docs/" + file);
for (const file of [
  "app.js",
  "hills.svg",
  "inter-latin-wght-normal-SETTW47L.woff2",
])
  copyFileSync("public/" + file, "docs/" + file);
copyFileSync("node_modules/pdfjs-dist/LICENSE", "docs/pdf-license.txt");
writeFileSync(
  "docs/app.css",
  readFileSync("public/app.css", "utf8").replace("/hills.svg", "./hills.svg"),
);
writeFileSync(
  "docs/index.html",
  readFileSync("public/index.html", "utf8")
    .replace("/app.css", "./app.css")
    .replace(
      '<script src="/app.js">',
      '<script src="./demo.js"></script><script src="./app.js">',
    ),
);
writeFileSync("docs/.nojekyll", "");
