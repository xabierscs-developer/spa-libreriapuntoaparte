import { spawnSync } from "node:child_process";
import { mkdir, readFile, readdir, stat, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const contract = JSON.parse(await readFile(resolve(root, "api-contract.json"), "utf8"));
const cache = resolve(root, ".cache/openapi");
const output = resolve(root, "src/generated/app-hub");
await mkdir(cache, { recursive: true });

async function download(url, target) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`No se pudo descargar ${url} (${response.status})`);
  await writeFile(target, Buffer.from(await response.arrayBuffer()));
}

const specification = resolve(cache, "openapi.yaml");
await download(`https://raw.githubusercontent.com/${contract.repository}/${contract.revision}/${contract.specification}`, specification);
const generator = resolve(cache, `openapi-generator-${contract.generatorVersion}.jar`);
if (!(await stat(generator).catch(() => undefined))) {
  await download(`https://repo.maven.apache.org/maven2/org/openapitools/openapi-generator-cli/${contract.generatorVersion}/openapi-generator-cli-${contract.generatorVersion}.jar`, generator);
}
const result = spawnSync("java", ["-jar", generator, "generate", "-g", "typescript-fetch", "-i", specification, "-o", output,
  "--additional-properties", "hideGenerationTimestamp=true,modelPropertyNaming=original,withoutRuntimeChecks=true,useSingleRequestParameter=true,disallowAdditionalPropertiesIfNotPresent=false",
  "--global-property", "apiTests=false,modelTests=false,apiDocs=false,modelDocs=false"], { stdio: "inherit" });
if (result.error) throw result.error;
if (result.status !== 0) process.exit(result.status ?? 1);

// Los consumidores mantienen la comprobación estricta de los tipos exportados.
// Las plantillas del generador incluyen imports de respuestas de error que no usan.
async function markGenerated(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = resolve(directory, entry.name);
    if (entry.isDirectory()) await markGenerated(path);
    else if (entry.name.endsWith(".ts")) {
      const source = await readFile(path, "utf8");
      if (!source.startsWith("// @ts-nocheck")) await writeFile(path, "// @ts-nocheck\n" + source);
    }
  }
}
await markGenerated(output);
console.log(`Cliente app-hub generado desde ${contract.revision}`);
