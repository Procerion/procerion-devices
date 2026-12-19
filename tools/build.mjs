// Builds the catalog: draws a standard picture for every device that has none, then writes
// catalog.toml with the SHA-256 of every file. Run with `node tools/build.mjs` from the
// repository root after changing a device, a bus or a drawing.
//
// SPDX-License-Identifier: MIT
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const FORMAT = 3;
const root = process.cwd();
const version = JSON.parse(readFileSync(join(root, "tools/version.json"), "utf8")).version;

// The small TOML subset the catalog uses: key = value, [table], [[array]] and dotted tables
// ([identity.modbus], or [channel.ethercat] belonging to the last [[channel]]).
function parse(text) {
  const result = {};
  let current = result;
  const table = (names) => {
    let node = result;
    for (const name of names) {
      const next = node[name];
      node = Array.isArray(next) ? next[next.length - 1] : (node[name] ??= {});
    }
    return node;
  };
  for (const raw of text.replace(/\r/g, "").split("\n")) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    let match;
    if ((match = /^\[\[([\w.]+)\]\]$/.exec(line))) {
      const names = match[1].split(".");
      const parent = table(names.slice(0, -1));
      current = {};
      (parent[names[names.length - 1]] ??= []).push(current);
    } else if ((match = /^\[([\w.]+)\]$/.exec(line))) {
      current = table(match[1].split("."));
    } else if ((match = /^(\w+)\s*=\s*(.+)$/.exec(line))) {
      const value = match[2];
      current[match[1]] = value.startsWith('"') ? JSON.parse(value) : value === "true" ? true : value === "false" ? false : Number(value);
    }
  }
  return result;
}

const colours = {
  di: "#deba34",
  do: "#cc4e40",
  ai: "#4ca05c",
  ao: "#427cc4",
  bytes: "#8468ac",
  head: "#3c783c",
};

// A drawing; `real` when its units are millimetres (Studio then draws it at real size).
const svg = (width, height, parts, real = false) => {
  const size = real ? `width="${width}mm" height="${height}mm"` : `width="${width}" height="${height}"`;
  return [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" ${size}>`, ...parts, "</svg>"].join("\n") + "\n";
};

// An I/O module seen from the front at real size, 12 × 100 mm: the coloured band, one LED
// per channel in two columns, and the terminal rows with two clamps each.
function moduleDrawing(process) {
  const inputs = Number(process.inputs ?? 0);
  const outputs = Number(process.outputs ?? 0);
  let colour = colours.bytes;
  let channels = 4;
  if (process.kind === "digital") {
    colour = outputs > 0 ? colours.do : colours.di;
    channels = Math.max(inputs, outputs);
  } else if (process.kind === "analog") {
    colour = outputs > 0 ? colours.ao : colours.ai;
    channels = Math.max(inputs, outputs);
  }
  const n = (v) => Number(v.toFixed(2));
  const parts = [
    `<rect x="0.15" y="0.15" width="11.7" height="99.7" rx="0.8" fill="#d6d6d6" stroke="#6e6e6e" stroke-width="0.3"/>`,
    `<rect x="1" y="2" width="10" height="5" rx="0.5" fill="${colour}" stroke="none"/>`,
  ];
  const ledRows = Math.max(1, Math.ceil(channels / 2));
  const ledStep = Math.min(3, 17 / ledRows);
  for (let index = 0; index < channels; index++) {
    const x = index % 2 === 0 ? 2.8 : 6.8;
    const y = 9 + Math.floor(index / 2) * ledStep;
    parts.push(`<rect x="${x}" y="${n(y)}" width="2.4" height="${n(Math.min(1.3, ledStep * 0.6))}" rx="0.4" fill="${colour}" stroke="#4a4a4a" stroke-width="0.15"/>`);
  }
  const rows = Math.max(4, Math.ceil(channels / 2));
  const step = 64 / rows;
  for (let row = 0; row < rows; row++) {
    const y = 29 + row * step;
    const height = step - 1.2;
    parts.push(`<rect x="1" y="${n(y)}" width="10" height="${n(height)}" rx="0.6" fill="#ececec" stroke="#9a9a9a" stroke-width="0.2"/>`);
    for (const x of [3.5, 8.5]) {
      parts.push(`<circle cx="${x}" cy="${n(y + height / 2)}" r="${n(Math.min(1.6, height * 0.3))}" fill="#2a2f35" stroke="none"/>`);
    }
  }
  parts.push(`<line x1="1" y1="96" x2="11" y2="96" stroke="#9a9a9a" stroke-width="0.3"/>`);
  return svg(12, 100, parts, true);
}

// A controller or coupler: a wider body, the green band, a display field and one network
// socket per Ethernet port, and the supply terminals.
function headDrawing(device) {
  const sockets = (device.port ?? []).filter((p) => p.bus === "ethernet").length || 1;
  const parts = [
    `<rect x="0.5" y="0.5" width="87" height="143" rx="3" fill="#d6d6d6" stroke="#6e6e6e" stroke-width="1"/>`,
    `<rect x="3" y="3" width="82" height="10" rx="1" fill="${colours.head}" stroke="none" stroke-width="0"/>`,
    `<rect x="10" y="20" width="44" height="24" rx="2" fill="#2a2a2a" stroke="none" stroke-width="0"/>`,
  ];
  for (let i = 0; i < 4; i++) {
    parts.push(`<circle cx="${62 + (i % 2) * 8}" cy="${24 + Math.floor(i / 2) * 9}" r="2.2" fill="#4ca05c" stroke="#4a4a4a" stroke-width="0.5"/>`);
  }
  for (let i = 0; i < Math.min(sockets * 2, 2); i++) {
    parts.push(`<rect x="12" y="${54 + i * 22}" width="22" height="18" rx="1" fill="#9a9a9a" stroke="#4a4a4a" stroke-width="1"/>`);
  }
  for (let i = 0; i < 4; i++) {
    parts.push(`<rect x="62" y="${56 + i * 16}" width="18" height="10" rx="1" fill="#f4f4f4" stroke="#6e6e6e" stroke-width="0.5"/>`);
  }
  parts.push(`<line x1="3" y1="132" x2="85" y2="132" stroke="#9a9a9a" stroke-width="1"/>`);
  return svg(88, 144, parts);
}

const files = [];
const add = (relative) => {
  const bytes = readFileSync(join(root, relative));
  files.push({ path: relative, sha256: createHash("sha256").update(bytes).digest("hex") });
};
const list = (directory, extension) =>
  existsSync(join(root, directory))
    ? readdirSync(join(root, directory)).filter((f) => f.endsWith(extension) && !f.startsWith(".")).sort()
    : [];

let devices = 0;
let drawn = 0;
for (const file of list("buses", ".toml")) {
  const bus = parse(readFileSync(join(root, "buses", file), "utf8"));
  if (bus.id !== file.slice(0, -5)) throw new Error(`buses/${file}: id must be ${file.slice(0, -5)}`);
  add(`buses/${file}`);
}
for (const vendor of readdirSync(join(root, "vendors")).sort()) {
  const base = `vendors/${vendor}`;
  if (parse(readFileSync(join(root, base, "vendor.toml"), "utf8")).id !== vendor) {
    throw new Error(`${base}/vendor.toml: id must be ${vendor}`);
  }
  add(`${base}/vendor.toml`);
  for (const file of list(`${base}/devices`, ".toml")) {
    const article = file.slice(0, -5);
    const device = parse(readFileSync(join(root, base, "devices", file), "utf8"));
    if (device.article !== article) throw new Error(`${base}/devices/${file}: article must be ${article}`);
    const drawing = join(root, base, "drawings", `${article}.svg`);
    if (!existsSync(drawing)) {
      mkdirSync(join(root, base, "drawings"), { recursive: true });
      const head = device.category === "controller" || device.category === "coupler";
      if (head || device.process) {
        writeFileSync(drawing, head ? headDrawing(device) : moduleDrawing(device.process));
        drawn++;
      }
    }
    add(`${base}/devices/${file}`);
    devices++;
  }
  for (const file of list(`${base}/drawings`, ".svg")) add(`${base}/drawings/${file}`);
}

const lines = [
  "# Written by tools/build.mjs. Studio checks every file against its SHA-256.",
  `format = ${FORMAT}`,
  `version = "${version}"`,
  "",
];
for (const file of files) lines.push("[[file]]", `path = "${file.path}"`, `sha256 = "${file.sha256}"`, "");
writeFileSync(join(root, "catalog.toml"), lines.join("\n"));
console.log(`${devices} devices, ${drawn} new drawings, ${files.length} files in catalog.toml`);
