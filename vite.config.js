import { defineConfig } from "vite";
import { existsSync, readdirSync, statSync } from "node:fs";
import { basename, extname, join } from "node:path";

const imageExtensions = new Set([".png", ".jpg", ".jpeg", ".webp", ".avif"]);

function listImages(directory) {
  if (!existsSync(directory)) return [];
  return readdirSync(directory)
    .filter((file) => imageExtensions.has(extname(file).toLowerCase()))
    .filter((file) => statSync(join(directory, file)).isFile())
    .sort((a, b) => a.localeCompare(b));
}

function displayName(file) {
  return basename(file, extname(file))
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function buildManifest() {
  const scenes = listImages(join(process.cwd(), "public", "scenes")).map((file) => ({
    file,
    name: displayName(file),
    kind: /wardrobe|ward|closet|tu-quan|tu_quan/i.test(file) ? "wardrobe" : "kitchen",
    url: `/scenes/${encodeURIComponent(file)}`,
  }));

  const textures = listImages(join(process.cwd(), "public", "textures")).map((file) => ({
    file,
    name: displayName(file),
    url: `/textures/${encodeURIComponent(file)}`,
  }));

  return { scenes, textures };
}

function catalogAssetsPlugin() {
  let isBuild = false;
  return {
    name: "catalog-assets-manifest",
    configResolved(config) {
      isBuild = config.command === "build";
    },
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        if (request.url?.split("?")[0] !== "/catalog-assets.json") {
          next();
          return;
        }
        response.statusCode = 200;
        response.setHeader("Content-Type", "application/json; charset=utf-8");
        response.setHeader("Cache-Control", "no-store");
        response.end(JSON.stringify(buildManifest(), null, 2));
      });
    },
    buildStart() {
      if (!isBuild) return;
      this.emitFile({
        type: "asset",
        fileName: "catalog-assets.json",
        source: JSON.stringify(buildManifest(), null, 2),
      });
    },
  };
}

export default defineConfig({
  plugins: [catalogAssetsPlugin()],
});
