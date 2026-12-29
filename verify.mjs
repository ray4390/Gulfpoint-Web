import { forms } from "./templates.mjs";
import { readFile, readdir, lstat } from "node:fs/promises";
import { resolve, join, dirname, relative } from "node:path";
import { reviewed } from "./review.mjs";
import assert from "node:assert/strict";

const site = resolve("_site");
const source = await reviewed(".");
const releases = source.map((r) => ({
  term: r.doc.term,
  edition: r.edition,
  digest: r.digest,
}));
const issued = new Set(
  source.flatMap((i) =>
    i.doc.records.flatMap((r) =>
      r.versions.map((v) => v.reader).filter(Boolean),
    ),
  ),
);
assert.deepEqual(
  JSON.parse(await readFile(join(site, "assembly", "status.json"), "utf8")),
  { format: 1, releases },
);
const names = new Set(await readdir(site, { recursive: true }));
const fragments = [];
const anchors = new Set();
for (const name of names) {
  const file = join(site, name),
    stat = await lstat(file);
  if (stat.isDirectory()) continue;
  assert(
    stat.isFile() &&
      /^(?:index\.html|index\.json|style\.css|search\.js|assembly\/(?:status\.json|templates\/index\.html|(?:[1-9]\d*\/(?:(?:edition|ab|ar|n|o)-[1-9]\d*\/)?)?index\.html))$/.test(
        name.replaceAll("\\", "/"),
      ),
    "Unexpected Pages content",
  );
  let bytes = await readFile(file, "utf8");
  if (name.replaceAll("\\", "/") === "assembly/templates/index.html") {
    assert.equal(forms.length, 4);
    for (const [, , url] of forms) {
      assert(
        /^https:\/\/docs\.google\.com\/document\/d\/[\w-]{44}\/edit$/.test(url),
      );
      assert.equal(bytes.split('href="' + url + '"').length, 2);
      bytes = bytes.replace('href="' + url + '"', "data-verified-blank");
    }
  }
  assert(
    !/Offline rehearsal|\.pdf\b|docs\.google|\/edit(?:[?#"']|$)|%PDF-|[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[a-z]{2,}/i.test(
      bytes,
    ),
    "Non-public output",
  );
  if (!name.endsWith(".html")) continue;
  for (const [, id] of bytes.matchAll(/\sid="([^"]+)"/g))
    anchors.add(file + "#" + id);
  for (const [, url] of bytes.matchAll(/\s(?:src|href)="([^"]*)"/g)) {
    if (issued.has(url)) continue;
    assert(!/^(?:\w+:|\/)/.test(url), "Unexpected external link");
    const [path, anchor] = url.split("#");
    const to = path ? resolve(dirname(file), path) : file;
    assert(names.has(relative(site, to)), "Missing link target");
    if (anchor) fragments.push(to + "#" + anchor);
  }
}
for (const link of fragments)
  assert(anchors.has(link), "Missing internal anchor");
for (const r of releases) {
  const file = join(
    site,
    "assembly",
    String(r.term),
    "edition-" + r.edition,
    "index.html",
  );
  assert(
    (await readFile(file, "utf8")).includes(
      `name="assembly-digest" content="${r.digest}"`,
    ),
  );
}
console.log(
  "Verified generated files, private boundaries, links and",
  releases.length,
  "signed editions",
);
