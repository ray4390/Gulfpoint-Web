import { createHash, verify } from "node:crypto";
import { lstat, readFile, readdir } from "node:fs/promises";
import { join } from "node:path";

function check(ok) {
  if (!ok) throw Error("The journal failed the public release check");
}
const positive = (n) => Number.isSafeInteger(n) && n > 0;
const count = (n) => Number.isSafeInteger(n) && n >= 0;
const timestamp = (n) => positive(n) && n <= 8640000000000000;
const digest = (s) => typeof s === "string" && /^[0-9a-f]{64}$/.test(s);
const ref = (s) =>
  typeof s === "string" &&
  /^T[1-9]\d*-(?:AB|AR|N|O)[1-9]\d*$/.test(s) &&
  s.match(/\d+/g).every((n) => positive(Number(n)));
const name = (s) =>
  typeof s === "string" && /^[A-Za-z0-9_]{3,20}$/.test(s) && !/\d{15,}/.test(s);
const text = (s) =>
  typeof s === "string" &&
  s.length > 0 &&
  s.length <= 800 &&
  s.trim() === s &&
  !/(?:[@<>\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]|https?:|www\.|mailto:|\.pdf\b|(?:drive|docs)\.google|discord\.|(?:^|\D)\d{15,}(?:$|\D)|\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b)/i.test(
    s,
  );
const viewer = (s) =>
  typeof s === "string" &&
  /^https:\/\/drive\.google\.com\/file\/d\/[a-zA-Z0-9_-]{5,160}\/preview$/.test(
    s,
  );
const flag = (x) => typeof x === "boolean";
const list = (rule) => (x) => Array.isArray(x) && x.every(rule);
const oneOf =
  (...values) =>
  (x) =>
    values.includes(x);
const maybe = (rule) => (x) => x === undefined || rule(x);
const shape = (fields) => (value) =>
  !!value &&
  typeof value === "object" &&
  !Array.isArray(value) &&
  Object.keys(value).every((k) => Object.hasOwn(fields, k)) &&
  Object.entries(fields).every(([k, pred]) => pred(value[k]));
const kind = oneOf(
  "Bill",
  "Resolution",
  "Constitution",
  "Impeachment",
  "Nomination",
  "Organization",
  "Expulsion",
  "Replacement",
  "Proclamation",
  "Unrelated",
  "Emergency",
  "Exception",
  "Convention",
  "Revise proposal",
  "Repeal proposal",
  "Initiative",
  "Initiative amendment",
  "Referendum",
);
const version = shape({
  number: positive,
  at: timestamp,
  digest,
  reader: maybe(viewer),
});
const amendment = shape({
  number: positive,
  base: positive,
  method: oneOf("Insert", "Delete", "Substitute", "Replace"),
  result: oneOf("Adopted", "Defeated", "Pending", "Outdated"),
  digest,
});
const record = shape({
  ref,
  category: kind,
  title: text,
  status: text,
  at: timestamp,
  sponsor: maybe(text),
  cosponsors: list(name),
  local: flag,
  law: flag,
  versions: list(version),
  amendments: list(amendment),
  chapter: maybe(positive),
  citation: maybe(text),
  enacted: maybe(timestamp),
  notes: list(text),
});
const choices = ["Yea", "Nay", "Present"];
const selection = shape({ member: name, choice: oneOf(...choices) });
const tally = shape({
  mode: oneOf("Live", "Timed", "Roll", "Voice", "Consent", "Secret", "Manual"),
  question: text,
  version: count,
  entitled: positive,
  members: positive,
  attending: count,
  outcome: text,
  threshold: text,
  required: count,
  cast: count,
  yea: count,
  nay: count,
  present: count,
  roll: maybe(list(selection)),
});
function vote(v) {
  if (
    !tally(v) ||
    v.cast !== v.yea + v.nay + v.present ||
    v.cast > v.members ||
    v.attending > v.members
  )
    return false;
  if (["Voice", "Consent", "Secret"].includes(v.mode))
    return !Object.hasOwn(v, "roll");
  return (
    !!v.roll &&
    v.roll.length === v.cast &&
    new Set(v.roll.map((x) => x.member)).size === v.cast &&
    choices.every(
      (c) => v.roll.filter((x) => x.choice === c).length === v[c.toLowerCase()],
    )
  );
}
const entry = shape({
  number: positive,
  at: timestamp,
  sitting: maybe(positive),
  ref: maybe(ref),
  action: text,
  notes: list(text),
  attendance: maybe(list(name)),
  vote: maybe(vote),
});
const journal = shape({
  format: oneOf(1),
  term: positive,
  start: timestamp,
  next: timestamp,
  entitled: positive,
  entries: list(entry),
  records: list(record),
});
export function checkDocument(doc) {
  check(
    journal(doc) &&
      doc.next > doc.start &&
      doc.entries.length > 0 &&
      doc.entitled >= 8,
  );
  const ids = new Set(doc.records.map((i) => i.ref));
  check(ids.size === doc.records.length);
  for (const r of doc.records) {
    check(r.versions.every((v, i) => v.number === i + 1));
    check(
      r.amendments.every(
        (a, i) => a.number === i + 1 && a.base <= r.versions.length,
      ),
    );
  }
  check(
    doc.entries.every(
      (e, i) => e.number === i + 1 && (!e.ref || ids.has(e.ref)),
    ),
  );
  return createHash("sha256").update(JSON.stringify(doc)).digest("hex");
}
const approved = shape({
  edition: positive,
  approved: timestamp,
  digest,
  doc: journal,
  signature: (s) => typeof s === "string" && /^[A-Za-z0-9+/]{86}==$/.test(s),
});
export function checkRelease(bytes, filename, publicKey) {
  check(Buffer.byteLength(bytes) < 6 * 1024 * 1024 + 1024);
  const record = JSON.parse(bytes);
  check(approved(record));
  check(bytes === JSON.stringify(record) + "\n");
  const { edition, approved: at, digest: expected, doc, signature } = record;
  check(filename === `term-${doc.term}-edition-${edition}.json`);
  check(
    verify(
      null,
      Buffer.from(
        JSON.stringify({ edition, approved: at, digest: expected, doc }),
      ),
      publicKey,
      Buffer.from(signature, "base64"),
    ),
  );
  check(expected === checkDocument(doc));
  return { edition, approved: at, digest: expected, doc };
}
export async function reviewed(root) {
  const pem = await readFile(join(root, "assembly-reader.pub"), "utf8");
  const dir = join(root, "approved");
  const stat = await lstat(dir).catch((error) => {
    if (error.code !== "ENOENT") throw error;
  });
  if (!stat) return [];
  check(stat.isDirectory());
  const all = [];
  for (const item of await readdir(dir, { withFileTypes: true })) {
    check(
      item.isFile() && /^term-[1-9]\d*-edition-[1-9]\d*\.json$/.test(item.name),
    );
    const file = join(dir, item.name);
    check((await lstat(file)).size < 6 * 1024 * 1024 + 1024);
    all.push(checkRelease(await readFile(file, "utf8"), item.name, pem));
  }
  return all.sort((a, b) => b.doc.term - a.doc.term || b.edition - a.edition);
}
