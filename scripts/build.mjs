import {mkdir, readFile, readdir, writeFile, copyFile} from "node:fs/promises";
import {extname} from "node:path";
const types = {".html":"text/html; charset=utf-8",".js":"text/javascript",".css":"text/css",".webp":"image/webp",".json":"application/json"};
const assets = {};
for (const name of await readdir("public")) {
  const type = types[extname(name)];
  if (!type) throw new Error("Unsupported public asset: " + name);
  assets["/" + name] = [type, (await readFile("public/" + name)).toString("base64")];
}
await mkdir("dist/server",{recursive:true});
await mkdir("dist/.openai",{recursive:true});
await writeFile("dist/server/index.js", "const assets = " + JSON.stringify(assets) + ";\n" + await readFile("worker.mjs","utf8"));
await copyFile(".openai/hosting.json","dist/.openai/hosting.json");
