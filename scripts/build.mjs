import { copyFile, mkdir, rm } from "node:fs/promises";
import { build } from "esbuild";

await mkdir("dist/server", { recursive: true });
await rm("dist/.openai/hosting.json", { force: true });
await build({
  entryPoints: ["worker/index.js"],
  outfile: "dist/server/index.js",
  bundle: true,
  format: "esm",
  platform: "browser",
  target: "es2022",
});
// Sites supplies its manifest at deployment time; GitHub and Node builds
// must also work without provider-specific configuration.
try {
  await mkdir("dist/.openai", { recursive: true });
  await copyFile(".openai/hosting.json", "dist/.openai/hosting.json");
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}
