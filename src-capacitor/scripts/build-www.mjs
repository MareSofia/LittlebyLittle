// Costruisce www/ a partire dall'app web (../little-by-little) senza modificarla.
// - toglie service worker e file inutili nell'app nativa
// - sostituisce Google Fonts con il font incluso (funziona offline, niente rete: ok per F-Droid)
// - aggiunge native.js (ponte verso Capacitor)
import { cpSync, rmSync, mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const src = resolve(root, "../little-by-little");
const out = resolve(root, "www");

if (!existsSync(src)) throw new Error("Cartella dell'app web non trovata: " + src);
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

const skip = new Set(["sw.js", "jsconfig.json", "manifest.webmanifest"]);
cpSync(src, out, { recursive: true, filter: p => !skip.has(p.split("/").pop()) });
cpSync(resolve(root, "native/fonts"), resolve(out, "fonts"), { recursive: true });
cpSync(resolve(root, "native/fonts.css"), resolve(out, "fonts.css"));
cpSync(resolve(root, "native/native.js"), resolve(out, "native.js"));

let html = readFileSync(resolve(out, "index.html"), "utf8");
const edits = [
  [/<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com[^>]*>/, '<link rel="stylesheet" href="fonts.css">'],
  [/<link rel="manifest"[^>]*>\s*/, ""],
  [/<script>\s*if \("serviceWorker" in navigator\)[\s\S]*?<\/script>\s*/, ""],
  [/<script src="app\.js"><\/script>/, '<script src="app.js"></script>\n<script src="native.js"></script>'],
];
for (const [re, to] of edits) {
  if (!re.test(html)) throw new Error("Modifica non applicata (l'HTML è cambiato?): " + re);
  html = html.replace(re, to);
}
// Remove any other remote font links (extra font choices): the native app must not need the network.
html = html.replace(/<link[^>]*(fonts\.googleapis\.com|fonts\.gstatic\.com)[^>]*>\s*/g, "");
writeFileSync(resolve(out, "index.html"), html);
console.log("www/ pronta");
