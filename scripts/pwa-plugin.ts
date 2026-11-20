import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import type { Plugin, ResolvedConfig } from "vite";

function listPublicFiles(directory: string, prefix = ""): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const name = `${prefix}${entry.name}`;
    return entry.isDirectory()
      ? listPublicFiles(path.join(directory, entry.name), `${name}/`)
      : [name];
  });
}

export function moviaPwa(): Plugin {
  let config: ResolvedConfig;

  return {
    name: "movia-pwa",
    apply: "build",
    configResolved(resolved) {
      config = resolved;
    },
    generateBundle: {
      order: "post",
      handler(_options, bundle) {
        const source = readFileSync(path.join(config.root, "src/pwa/service-worker.js"), "utf8");
        const publicFiles = listPublicFiles(config.publicDir).filter((file) =>
          /\.(?:png|svg|webmanifest)$/.test(file),
        );
        const builtFiles = Object.values(bundle).filter((entry) =>
          /\.(?:html|js|css)$/.test(entry.fileName),
        );
        const precache = [...publicFiles, ...builtFiles.map((entry) => entry.fileName)].sort();
        if (!precache.includes("index.html")) this.error("PWA build is missing index.html.");
        const hash = createHash("sha256").update(source).update(config.base);
        for (const file of publicFiles.sort()) {
          hash.update(file).update(readFileSync(path.join(config.publicDir, file)));
        }
        for (const entry of builtFiles.sort((a, b) => a.fileName.localeCompare(b.fileName))) {
          hash.update(entry.fileName).update(entry.type === "chunk" ? entry.code : entry.source);
        }
        this.emitFile({
          type: "asset",
          fileName: "sw.js",
          source: source
            .replace('"__MOVIA_BUILD_VERSION__"', JSON.stringify(hash.digest("hex").slice(0, 16)))
            .replace("/* __MOVIA_PRECACHE__ */ []", JSON.stringify(precache)),
        });
      },
    },
  };
}
