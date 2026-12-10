import { execFileSync } from "node:child_process";
import { copyFile, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const frontend = fileURLToPath(new URL("../", import.meta.url));
const deployment = fileURLToPath(new URL("../../deploy/apps-script/", import.meta.url));
const destination = join(deployment, "build");
const temporary = await mkdtemp(join(tmpdir(), "lab-web-build-"));

try {
  const images = {};
  for (const name of ["student-microchip.webp", "faculty-research.webp"]) {
    const bytes = await readFile(join(frontend, "public/portal", name));
    images[`/portal/${name}`] = `data:image/webp;base64,${bytes.toString("base64")}`;
  }
  const { outputFiles } = await build({
    absWorkingDir: frontend,
    entryPoints: ["apps-script/main.tsx"],
    outdir: temporary,
    write: false,
    bundle: true,
    minify: true,
    legalComments: "inline",
    define: { PORTAL_IMAGES: JSON.stringify(images) },
    loader: { ".woff2": "dataurl", ".woff": "dataurl" },
    alias: {
      "next/link": "./apps-script/navigation.tsx",
      "next/navigation": "./apps-script/navigation.tsx",
      "next/image": "./apps-script/image.tsx",
      "@/lib/api/portal-request": "./apps-script/portal-request.ts",
    },
  });
  const cssPath = join(temporary, "portal.css");
  execFileSync(join(frontend, "node_modules/.bin/tailwindcss"),
    ["-i", "src/app/globals.css", "-o", cssPath, "--minify"],
    { cwd: frontend, stdio: "inherit" },
  );
  const template = await readFile(join(deployment, "Index.template.html"), "utf8");
  const script = outputFiles.find((file) => file.path.endsWith(".js")).text;
  const fonts = outputFiles.find((file) => file.path.endsWith(".css")).text;
  const css = await readFile(cssPath, "utf8");

  await mkdir(destination, { recursive: true });
  for (const file of await readdir(join(deployment, "src"))) {
    await copyFile(join(deployment, "src", file), join(destination, file));
  }
  await writeFile(join(destination, "Index.html"), template
    .replace("<!-- PORTAL_CSS -->", () => fonts + css)
    .replace("<!-- PORTAL_JS -->", () => script.replace(/<\/script/gi, "<\\/script")));
  console.log(`Apps Script build: ${destination}`);
} finally {
  await rm(temporary, { recursive: true, force: true });
}
