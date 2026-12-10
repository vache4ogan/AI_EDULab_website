import { readFile, writeFile, mkdir, copyFile, readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { resolve, dirname } from "node:path";
import { execFileSync } from "node:child_process";
import { build } from "esbuild";

const directory = dirname(fileURLToPath(import.meta.url));
const frontend = resolve(directory, "../../frontend");
const output = resolve(directory, "build");
await mkdir(output, { recursive: true });
for (const name of await readdir(resolve(directory, "src"))) {
  await copyFile(resolve(directory, "src", name), resolve(output, name));
}
const result = await build({
  entryPoints: [resolve(directory, "client/main.tsx")], bundle: true, write: false,
  minify: true, format: "iife", target: "es2020", jsx: "automatic",
  tsconfig: resolve(frontend, "tsconfig.json"),
  nodePaths: [resolve(frontend, "node_modules")],
  define: { "process.env.NODE_ENV": '"production"', fetch: "portalFetch" },
  inject: [resolve(directory, "client/bridge.ts")],
  plugins: [{
    name: "apps-script-next",
    setup(builder) {
      builder.onResolve({ filter: /^next\/(link|image|navigation)$/ }, (args) => ({
        path: args.path, namespace: "apps-script-next",
      }));
      builder.onLoad({ filter: /.*/, namespace: "apps-script-next" }, (args) => {
        const shim = JSON.stringify(resolve(directory, "client/next.tsx"));
        const contents = args.path === "next/link" ? `export { Link as default } from ${shim}`
          : args.path === "next/image" ? `export { Image as default } from ${shim}`
          : `export { usePathname } from ${shim}`;
        return { contents, resolveDir: directory, loader: "js" };
      });
    },
  }],
});
execFileSync(process.execPath, [resolve(directory, "node_modules/@tailwindcss/cli/dist/index.mjs"),
  "-i", resolve(frontend, "src/app/globals.css"), "-o", resolve(output, "style.css"), "--minify"],
{ cwd: frontend, stdio: "inherit" });
let css = await readFile(resolve(output, "style.css"), "utf8");
for (const [family, file] of [
  ["Inter Variable", "@fontsource-variable/inter/files/inter-cyrillic-wght-normal.woff2"],
  ["Inter Variable", "@fontsource-variable/inter/files/inter-latin-wght-normal.woff2"],
  ["JetBrains Mono Variable", "@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2"],
]) {
  const font = await readFile(resolve(frontend, "node_modules", file));
  const range = file.includes("cyrillic") ? "U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116" : "U+0000-00FF,U+2000-206F";
  css += `@font-face{font-family:'${family}';font-style:normal;font-display:swap;font-weight:100 900;src:url(data:font/woff2;base64,${font.toString("base64")}) format('woff2');unicode-range:${range}}`;
}
let javascript = result.outputFiles[0].text;
for (const name of ["student-microchip.webp", "faculty-research.webp"]) {
  const asset = await readFile(resolve(frontend, "public/portal", name));
  javascript = javascript.replaceAll("/portal/" + name, "data:image/webp;base64," + asset.toString("base64"));
}
const html = `<!doctype html>
<html lang="ru" class="h-full antialiased"><head><meta charset="utf-8"><base target="_top">
<style>${css.replaceAll("</style", "<\\/style")}</style></head>
<body class="flex min-h-full flex-col" data-page="<?= page ?>" data-deployment="<?= deployment ?>">
<div id="root" class="flex min-h-screen flex-col"></div>
<script>${javascript.replaceAll("</script", "<\\/script")}</script></body></html>`;
await writeFile(resolve(output, "Index.html"), html);
console.log("Built Apps Script portal (" + Buffer.byteLength(html) + " bytes)");
