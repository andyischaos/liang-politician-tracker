import { copyFile, mkdir } from "node:fs/promises";

await mkdir("dist/licenses", { recursive: true });
for (const name of [
  "@fontsource-variable/dm-sans",
  "@fontsource/libre-caslon-display",
  "lucide-react",
  "react",
  "react-dom",
  "zod",
  "d3-selection",
  "d3-zoom",
]) {
  await copyFile(
    `node_modules/${name}/LICENSE`,
    `dist/licenses/${name.replaceAll("/", "-").replace("@", "")}.txt`,
  );
}
await copyFile("src/assets/us-atlas-LICENSE", "dist/licenses/us-atlas.txt");
await mkdir("dist/moderate", { recursive: true });
await copyFile("dist/index.html", "dist/moderate/index.html");
