import { test } from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign, createHash } from "node:crypto";
import {
  mkdtemp,
  readFile,
  writeFile,
  mkdir,
  readdir,
  rm,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, dirname, basename, resolve } from "node:path";
import { checkRelease } from "./review.mjs";
import { render, publish } from "./build.mjs";

// Every input is generated in memory, with a throwaway key, outside Pages.
const { privateKey, publicKey } = generateKeyPairSync("ed25519");
const sha = (x) => createHash("sha256").update(JSON.stringify(x)).digest("hex");
const make = (term = 1) => ({
  format: 1,
  term,
  start: 1,
  next: 5,
  entitled: 8,
  entries: [
    {
      number: 1,
      at: 2,
      ref: "T" + term + "-O1",
      action: "Selection",
      notes: [],
      vote: {
        mode: "Secret",
        question: "Final",
        version: 0,
        entitled: 8,
        members: 8,
        attending: 6,
        outcome: "Closed",
        threshold: "Majority",
        required: 3,
        cast: 5,
        yea: 3,
        nay: 1,
        present: 1,
      },
    },
  ],
  records: [
    {
      ref: "T" + term + "-O1",
      category: "Organization",
      title: "Selection",
      status: "Closed",
      at: 1,
      cosponsors: [],
      local: false,
      law: false,
      versions: [],
      amendments: [],
      notes: [],
    },
  ],
});
function release(doc, edition = 1) {
  const payload = { edition, approved: 3 + edition, digest: sha(doc), doc };
  const signature = sign(
    null,
    Buffer.from(JSON.stringify(payload)),
    privateKey,
  ).toString("base64");
  return JSON.stringify({ ...payload, signature }) + "\n";
}
const filename = "term-1-edition-1.json";
async function sandbox(fn) {
  const tmp = resolve(tmpdir()),
    dir = await mkdtemp(join(tmp, "gulfpoint-reader-"));
  try {
    await writeFile(
      join(dir, "assembly-reader.pub"),
      publicKey.export({ format: "pem", type: "spki" }),
    );
    await fn(dir);
  } finally {
    if (
      dirname(dir) === tmp &&
      /^gulfpoint-reader-[A-Za-z0-9]+$/.test(basename(dir))
    )
      await rm(dir, { recursive: true, force: true });
  }
}
test("Signature, edition identity and a separate, strict public allowlist", () => {
  const valid = release(make());
  assert.equal(checkRelease(valid, filename, publicKey).edition, 1);
  assert.throws(() =>
    checkRelease(valid.replace("Closed", "Open"), filename, publicKey),
  );
  assert.throws(() => checkRelease(valid, "term-1-edition-2.json", publicKey));
  assert.throws(() =>
    checkRelease(valid, filename, generateKeyPairSync("ed25519").publicKey),
  );
  for (const mutate of [
    (d) => (d.private = true),
    (d) => (d.records[0].source = "secret"),
    (d) => (d.records[0].title = "contact@example.invalid"),
    (d) =>
      (d.records[0].title = "https://docs.google.com/document/d/source/edit"),
    (d) => (d.records[0].title = "unsigned.pdf"),
    (d) => (d.records[0].title = "123456789012345678"),
    (d) => (d.records[0].title = "<script>"),
    (d) => (d.entries[0].number = 7),
    (d) => (d.entries[0].vote.roll = []),
    (d) => (d.entries[0].vote.participants = []),
    (d) => (d.entries[0].vote.yea = 4),
    (d) => (d.entries[0].vote.mode = "Live"),
    (d) => (d.entries[0].visibility = "closed"),
    (d) =>
      (d.records[0].versions = [
        {
          number: 1,
          at: 1,
          digest: sha(""),
          reader: "https://drive.google.com/file/d/abcdefgh/view",
        },
      ]),
  ]) {
    const unsafe = make();
    mutate(unsafe);
    assert.throws(() => checkRelease(release(unsafe), filename, publicKey));
  }
});
test("Public build retains older editions and independent references across terms", async () =>
  sandbox(async (dir) => {
    const source = join(dir, "approved"),
      out = join(dir, "site");
    await mkdir(source);
    const first = make(),
      next = make();
    next.records[0].status = "Updated";
    next.records[0].versions = [
      {
        number: 1,
        at: 1,
        digest: sha(""),
        reader: "https://drive.google.com/file/d/abcdefgh/preview",
      },
    ];
    await writeFile(join(source, filename), release(first));
    await writeFile(join(source, "term-1-edition-2.json"), release(next, 2));
    await writeFile(join(source, "term-2-edition-1.json"), release(make(2)));
    await publish(out, dir);
    const read = (path) => readFile(join(out, path), "utf8");
    assert.equal(JSON.parse(await read("index.json")).length, 2);
    assert.equal(
      JSON.parse(await read("assembly/status.json")).releases.length,
      3,
    );
    const historical = await read("assembly/1/edition-1/index.html");
    assert(
      historical.includes(`name="assembly-digest" content="${sha(first)}"`),
    );
    assert(
      !historical.includes("Updated") && !historical.includes("Recorded votes"),
    );
    assert((await read("assembly/1/o-1/index.html")).includes("Updated"));
    assert((await read("assembly/1/index.html")).includes("/abcdefgh/preview"));
    assert(!(await read("assembly/2/o-1/index.html")).includes("Updated"));
    await assert.rejects(publish(out, dir));
    await writeFile(join(source, "other.json"), release(first));
    await assert.rejects(publish(join(dir, "bad"), dir));
  }));
test("The default archive contains no demonstration files or unreviewed output", async () =>
  sandbox(async (dir) => {
    const out = join(dir, "empty");
    await publish(out, dir);
    assert.equal(await readFile(join(out, "index.json"), "utf8"), "[]");
    await assert.rejects(render(join(dir, "unverified"), [{}]));
    const files = await readdir(out, { recursive: true });
    assert(files.includes("assembly"));
    assert(!files.some((f) => /\.pdf$|\.pub$|\.mjs$/.test(f)));
  }));
