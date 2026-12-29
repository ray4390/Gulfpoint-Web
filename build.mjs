import { mkdir, writeFile, copyFile, readdir } from "node:fs/promises";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { reviewed, checkDocument } from "./review.mjs";
import { wordmark, illustration, magnifier } from "./marks.mjs";

const source = dirname(fileURLToPath(import.meta.url));
const esc = (value) =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
const date = new Intl.DateTimeFormat("en-US", {
  timeZone: "UTC",
  dateStyle: "long",
});
const shortDate = new Intl.DateTimeFormat("en-US", {
  timeZone: "UTC",
  dateStyle: "medium",
});
const when = (ms) =>
  `<time datetime="${new Date(ms).toISOString()}">${shortDate.format(ms)} · ${new Date(ms).toISOString().slice(11, 19)} UTC</time>`;
const many = (n, word, plural = word + "s") =>
  n + " " + (n === 1 ? word : plural);
const short = (ref) => ref.replace(/^T\d+-([A-Z]+)(\d+)$/, "$1 $2");
const termOf = (ref) => Number(ref.slice(1, ref.indexOf("-")));
const termPath = (n) => "assembly/" + n + "/";
const recordPath = (ref) =>
  termPath(termOf(ref)) + short(ref).toLowerCase().replace(" ", "-") + "/";
const issuePath = (r) => termPath(r.doc.term) + "edition-" + r.edition + "/";
const to = (back, path, label, extra = "") =>
  `<a href="${back}${path}index.html"${extra}>${esc(label)}</a>`;
const reference = (back, ref) =>
  to(back, recordPath(ref), short(ref) + " · Term " + termOf(ref));
const tag = (s) => `<span class="tag">${esc(s)}</span>`;
const facts = (entries) =>
  `<dl class="facts">${entries
    .filter(([, v]) => !!v)
    .map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`)
    .join("")}</dl>`;
const notes = (lines) => lines.map((line) => `<p>${esc(line)}</p>`).join("");
function page(title, body, back, sample, section = "records", digest) {
  const current = (s) => (s === section ? ' aria-current="page"' : "");
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'self'; script-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'">
${digest ? `<meta name="assembly-digest" content="${digest}">` : ""}
${sample ? '<meta name="robots" content="noindex,nofollow">' : ""}
<title>${esc(title)} · Gulfpoint State Archives</title>
<link href="${back}style.css" rel="stylesheet"><script src="${back}search.js" defer></script></head>
<body id="top">
<a class="skip" href="#main">Skip to content</a>
<header class="mast"><div class="wrap">
<a class="brand" href="${back}index.html">${wordmark}<span>Gulfpoint</span></a>
<nav aria-label="Main">${to(back, "", "State Archives", current("records"))}${to(back, "assembly/", "Assembly Journal", current("journal"))}</nav>
</div></header>
<main class="wrap" id="main">
${sample ? '<p class="sample">Offline rehearsal · Fictional records · No official action</p>' : ""}
${body}
</main>
<footer class="wrap"><span>State of Gulfpoint &nbsp; / &nbsp; State Archives</span><a href="#top">Back to top ↑</a></footer>
</body></html>`;
}
function hero(label, title, copy) {
  return `<div class="intro"><div><p class="eyebrow">${label}</p><h1>${title}</h1><p class="lead">${copy}</p></div>${illustration}</div>`;
}
function options(id, label, values, plural = label.toLowerCase() + "s") {
  const opts = [...new Set(values)].filter(Boolean);
  if (!opts.length || (opts.length === 1 && id === "term")) return "";
  return `<label>${label}<select id="${id}"><option value="">All ${plural}</option>${opts.map((value) => `<option value="${esc(value)}">${esc(id === "term" ? "Term " + value : value)}</option>`).join("")}</select></label>`;
}
function filters(rows, scope = "records") {
  const events = scope === "entries",
    terms = scope === "journals";
  const label = events
    ? "Search this edition"
    : terms
      ? "Search journals"
      : "Search records";
  const hint = events
    ? "Member, measure or action"
    : terms
      ? "Term, date or keyword"
      : "Number, title, sponsor or chapter";
  const more = events
    ? options("kind", "Entry", ["Vote", "Attendance", "Other"], "entries")
    : terms
      ? ""
      : options(
          "term",
          "Term",
          rows.map((x) => x.term).sort((a, b) => b - a),
        ) +
        options("kind", "Type", rows.map((x) => x.kind).sort()) +
        options(
          "status",
          "Status",
          rows.map((x) => x.status).sort(),
          "statuses",
        );
  return `<div class="filter" data-search hidden role="search" aria-label="${label}">
 <label class="query" for="search">${label}<span>${magnifier}<input id="search" autocomplete="off" type="search" placeholder="${hint}"></span></label>${more}
 <button class="link" id="reset" type="button" hidden>Clear</button></div>
 <p class="result-count" id="count" role="status" aria-live="polite" data-noun="${scope}"></p>`;
}
const guide = `<aside class="guide"><h2>Reading the record</h2>
<dl><div><dt>AB</dt><dd>Assembly Bill</dd></div><div><dt>AR</dt><dd>Assembly Resolution</dd></div><div><dt>Chapter</dt><dd>Enacted law</dd></div></dl>
<p>Bill and resolution numbers start over each term. Include the term when citing a measure.</p></aside>`;
function listing(rows, back, journal = false) {
  const word = journal ? "journals" : "records";
  const list = rows
    .map(
      (
        r,
      ) => `<li data-record data-kind="${esc(r.kind)}" data-term="${r.term ?? ""}" data-status="${esc(r.status)}" data-words="${esc(r.keywords ?? "")}">
 <a href="${back}${r.path}index.html"><div class="meta">${esc(r.designation)}${r.term ? " &nbsp; · &nbsp; Term " + r.term : ""}</div>
 <h3>${esc(r.title)}</h3>
 <p>${esc(r.caption)}</p><span class="arrow" aria-hidden="true">→</span></a>
 </li>`,
    )
    .join("");
  const empty = `<section class="empty"><h3>No ${word} published yet</h3><p>${journal ? "The first edition will appear here after the Clerk reviews and authorizes it." : "Once the Clerk authorizes an edition, its public records will appear here."}</p></section>`;
  return `${filters(rows, word)}<div class="collection">
 <section class="results"><h2>${journal ? "Journals by term" : "Public records"}</h2>
 ${list ? `<ul class="listing">${list}</ul>` : empty}
 <p id="none" hidden>No matching ${word}. Try a shorter search or clear the filters.</p>
 </section>${
   journal
     ? `<aside class="guide"><h2>About the journal</h2>
 <p>Each edition records public proceedings, attendance and votes through its stated date. Earlier editions remain available under the same term.</p>${to(back, "", "Find legislation →")}</aside>`
     : guide
 }
 </div>`;
}
function decision(v) {
  const informal = v.mode === "Voice" || v.mode === "Consent";
  const tally = informal
    ? "<p>Chair declaration or objection. No individual tally.</p>"
    : `<dl class="tally">
 ${["Yea", "Nay", "Present", "Cast"].map((c) => `<div><dt>${c}</dt><dd>${v[c.toLowerCase()]}</dd></div>`).join("")}</dl>
 <p>${esc(v.threshold)}${v.required ? " · " + v.required + " required" : ""}</p>`;
  const marks =
    v.mode === "Secret"
      ? "<p>Secret ballot. Only totals are reported.</p>"
      : v.roll?.length
        ? `<details class="roll"><summary>Recorded votes (${v.roll.length})</summary>
 <dl>${["Yea", "Nay", "Present"]
   .map((choice) => {
     const names = v.roll
       .filter((r) => r.choice === choice)
       .map((r) => r.member);
     return names.length
       ? `<div><dt>${choice}</dt><dd>${names.join(", ")}</dd></div>`
       : "";
   })
   .join("")}</dl></details>`
        : "";
  return `<div class="decision"><h4>${esc(v.question)}${v.version ? " · v" + v.version : ""} &nbsp; ${tag(v.outcome)}</h4>
 <p>${esc(v.mode)} · ${v.attending} attending · ${v.members} members · ${v.entitled} entitled</p>${tally}${marks}</div>`;
}
function entry(e, back) {
  const kind = e.vote ? "Vote" : e.attendance ? "Attendance" : "Other";
  return `<li data-record data-kind="${kind}" class="entry" id="entry-${e.number}">
 <a href="#entry-${e.number}" class="number" aria-label="Entry ${e.number}">${String(e.number).padStart(2, "0")}</a>
 <div><div class="meta">${when(e.at)}${e.sitting ? " &nbsp; · &nbsp; Sitting " + e.sitting : ""}</div>
 <h3>${esc(e.action)}${e.ref ? " &nbsp; " + reference(back, e.ref) : ""}</h3>
 ${notes(e.notes)}
 ${e.attendance ? `<details><summary>Attendance (${e.attendance.length})</summary><p>${esc(e.attendance.join(", ") || "None")}</p></details>` : ""}
 ${e.vote ? decision(e.vote) : ""}</div></li>`;
}
const printHash = (s) =>
  `<details class="digest"><summary>SHA-256</summary><code>${s}</code></details>`;
function sources(r) {
  const versions = [...r.versions].reverse().map(
    (v) => `<li>
 <h4>Version ${v.number}</h4><p>${when(v.at)}</p>
 ${v.reader ? `<a class="reader" rel="noreferrer" href="${esc(v.reader)}">Read protected copy ↗</a>` : ""}
 ${printHash(v.digest)}</li>`,
  );
  const amendments = r.amendments.map(
    (a) => `<li><h4>Amendment ${a.number} &nbsp; ${tag(a.result)}</h4>
 <p>${esc(a.method)} · based on version ${a.base}</p>${printHash(a.digest)}</li>`,
  );
  return `${versions.length ? `<h3>Text by version</h3><ul class="sources">${versions.join("")}</ul>` : ""}
 ${amendments.length ? `<h3>Amendments</h3><ul class="sources">${amendments.join("")}</ul>` : ""}`;
}
function details(r) {
  return `${r.citation ? `<p class="citation">${esc(r.citation)}</p>` : ""}
 ${facts([
   ["Introduced", date.format(r.at)],
   ["Sponsor", r.sponsor],
   ["Cosponsors", r.cosponsors.join(", ")],
   [
     "Scope",
     [r.local ? "Local" : "", r.law ? "Effect of law" : ""]
       .filter(Boolean)
       .join(" · "),
   ],
   ["Enacted", r.enacted && date.format(r.enacted)],
 ])}
 <div class="notes">${notes(r.notes)}</div>`;
}

function opening(issue, back, editions, stable) {
  const { doc, edition, digest, approved } = issue;
  const last = doc.entries.at(-1);
  const index = `<p class="trail">${to(back, "assembly/", "Assembly Journal")} &nbsp; / &nbsp; ${stable ? to(back, termPath(doc.term), "Term " + doc.term) : "Term " + doc.term}</p>`;
  const archive = editions
    .map((e) =>
      e.edition === edition && stable
        ? `<li><span aria-current="page">Edition ${edition} · ${shortDate.format(approved)}</span></li>`
        : `<li>${to(back, issuePath(e), "Edition " + e.edition + " · " + shortDate.format(e.approved))}</li>`,
    )
    .join("");
  const changes = doc.records
    .map(
      (i) =>
        `<li><a href="#text-${i.ref}">${esc(short(i.ref))} · ${esc(i.title)}</a></li>`,
    )
    .join("");
  const rollcalls = doc.entries.filter((e) => e.vote);
  const text = doc.records
    .map(
      (r) => `<article id="text-${r.ref}" class="historical">
 <h3>${reference(back, r.ref)} &nbsp; ${tag(r.status)}</h3>
 <p class="title">${esc(r.title)}</p>
 ${details(r)}${sources(r)}
 </article>`,
    )
    .join("");
  return `${index}<p class="eyebrow">General Assembly &nbsp; / &nbsp; Term ${doc.term}</p>
 <h1>Journal of Proceedings</h1>
 <p class="lead">Edition ${edition} &nbsp; · &nbsp; Through ${when(last.at)}</p>
 ${facts([
   ["Convened", date.format(doc.start)],
   ["Entitled seats", doc.entitled],
   ["Public entries", doc.entries.length],
   ["Votes", rollcalls.length],
 ])}
 <div class="reading">
 <aside class="contents">
 <h2>In this edition</h2><ul><li><a href="#proceedings">Proceedings</a></li>${text ? '<li><a href="#texts">Instruments and texts</a></li>' : ""}</ul>
 ${changes ? `<details><summary>Measures (${doc.records.length})</summary><ul>${changes}</ul></details>` : ""}
 <h2>All editions</h2><ul>${archive}</ul>
 <p>Authorized ${when(approved)}</p>${printHash(digest)}
 </aside>
 <div class="reading-body">
 <section id="proceedings"><h2>Proceedings</h2>${filters([], "entries")}
 <p id="none" hidden>No matching entries. Clear the search to see the full journal.</p>
 <ol class="entries">${doc.entries.map((e) => entry(e, back)).join("")}</ol></section>
 ${text ? `<section id="texts"><h2>Instruments and texts</h2><p>References as recorded in this edition. Open a measure to follow subsequent actions.</p>${text}</section>` : ""}
 </div></div>`;
}
function measurePage(r, history, back, edition) {
  const events = history.map(
    ({ event: e, issue }) => `<li>
 <div class="meta">${when(e.at)} · ${to(back, issuePath(issue), "Term " + issue.doc.term + " · Edition " + issue.edition).replace("index.html", "index.html#entry-" + e.number)}</div>
 <h3>${esc(e.action)}</h3>${notes(e.notes)}${e.vote ? decision(e.vote) : ""}</li>`,
  );
  return `<p class="trail">${to(back, "", "Public records")} &nbsp; / &nbsp; ${to(back, termPath(edition.doc.term), "Journal · Term " + edition.doc.term)}</p>
 <p class="eyebrow">${esc(short(r.ref))} &nbsp; / &nbsp; Term ${termOf(r.ref)} &nbsp; / &nbsp; ${esc(r.category)}</p>
 <h1 class="measure">${esc(r.title)}</h1>
 <p class="lead">${tag(r.status)}${r.versions.length ? " &nbsp; Version " + r.versions.length : ""}</p>
 ${details(r)}
 <div class="reading measure-reading">
 <aside class="contents">
 <h2>Official references</h2>
 <p>${to(back, issuePath(edition), "Term " + edition.doc.term + " · Edition " + edition.edition)}</p>
 ${sources(r)}</aside>
 <section class="reading-body"><h2>History</h2><ol class="history">${events.join("")}</ol></section>
 </div>`;
}
async function prepare(destination, sample) {
  await mkdir(destination, { recursive: true });
  if ((await readdir(destination)).length)
    throw Error("Build into a fresh directory");
  for (const file of ["style.css", "search.js"])
    await copyFile(join(source, file), join(destination, file));
  const write = async (path, name, body) => {
    const here = join(destination, path);
    await mkdir(here, { recursive: true });
    await writeFile(join(here, name), body);
  };
  const html = (path, title, content, section, digest) => {
    const back = "../".repeat(path.split("/").filter(Boolean).length) || "./";
    return write(
      path,
      "index.html",
      page(title, content(back), back, sample, section, digest),
    );
  };
  return { write, html };
}
function recordRow(r) {
  const designation = short(r.ref);
  return {
    path: recordPath(r.ref),
    slug: recordPath(r.ref).slice(0, -1),
    body: "General Assembly",
    term: termOf(r.ref),
    kind: r.category,
    designation,
    title: r.title,
    status: r.status,
    version: r.versions.length,
    caption: [r.status, r.citation, r.sponsor && "By " + r.sponsor]
      .filter(Boolean)
      .join(" · "),
    keywords: [
      r.category,
      r.category === "Bill"
        ? "Assembly Bill"
        : r.ref.includes("-AR")
          ? "Assembly Resolution"
          : "",
      "Term " + termOf(r.ref),
      r.ref,
      r.cosponsors.join(" "),
      ...r.notes,
      shortDate.format(r.at),
    ].join(" "),
  };
}
async function generate(destination, releases, sample = false, legacy = []) {
  const { write, html } = await prepare(destination, sample);
  const series = new Map(),
    records = new Map();
  const publicIndex = [];
  for (const issue of releases) {
    const { doc, edition, digest } = issue;
    if (checkDocument(doc) !== digest) throw Error("Journal digest mismatch");
    const all = series.get(doc.term) ?? [];
    all.push(issue);
    series.set(doc.term, all);
    publicIndex.push({ term: doc.term, edition, digest });
  }
  const journals = [];
  for (const [term, all] of series) {
    const latest = all[0],
      { doc } = latest;
    const title = "Journal · Term " + term;
    await html(
      termPath(term),
      title,
      (back) => opening(latest, back, all, false),
      "journal",
      latest.digest,
    );
    for (const issue of all)
      await html(
        issuePath(issue),
        title + " · Edition " + issue.edition,
        (back) => opening(issue, back, all, true),
        "journal",
        issue.digest,
      );
    for (const item of doc.records) {
      const current = records.get(item.ref) ?? {
        item,
        edition: latest,
        history: [],
      };
      if (latest.approved > current.edition.approved) {
        current.item = item;
        current.edition = latest;
      }
      records.set(item.ref, current);
    }
    for (const event of doc.entries)
      if (event.ref)
        records.get(event.ref).history.push({ event, issue: latest });
    journals.push({
      path: termPath(term),
      term,
      designation: "General Assembly",
      kind: "Journal",
      status: "Published",
      title: "Journal of Proceedings",
      caption:
        "Edition " +
        latest.edition +
        " · Through " +
        date.format(doc.entries.at(-1).at) +
        " · " +
        many(doc.entries.length, "entry", "entries"),
      keywords: [
        date.format(doc.start),
        ...doc.records.map((i) => short(i.ref) + " " + i.title),
        ...new Set(doc.entries.map((e) => e.action)),
      ].join(" "),
    });
  }
  const rows = [];
  for (const { item, edition, history } of [...records.values()].sort(
    (a, b) => b.item.at - a.item.at || a.item.ref.localeCompare(b.item.ref),
  )) {
    const row = recordRow(item);
    history.sort(
      (a, b) =>
        a.issue.doc.term - b.issue.doc.term || a.event.number - b.event.number,
    );
    rows.push(row);
    await html(row.path, row.designation + " · Term " + row.term, (back) =>
      measurePage(item, history, back, edition),
    );
  }
  // Legacy sandbox is isolated. Only its reviewed display fields are used.
  for (const item of legacy) {
    const { slug, designation, body, title, filed, released, status, version } =
      item;
    const bill =
      body === "General Assembly" &&
      status === "Approved" &&
      /^assembly-[0-9]+$/.test(slug) &&
      Buffer.isBuffer(item.pdf);
    const opinion =
      body === "Judiciary" &&
      status === "Released" &&
      /^opinion-[0-9]+$/.test(slug) &&
      typeof item.text === "string";
    if (
      !sample ||
      !(bill || opinion) ||
      !Number.isSafeInteger(version) ||
      version < 1
    )
      throw Error("Ineligible rehearsal");
    rows.push({
      slug,
      designation,
      body,
      title,
      filed,
      released,
      status,
      version,
      path: slug + "/",
      caption: body + " · " + status,
      kind: body,
    });
    await html(
      slug + "/",
      designation,
      (
        back,
      ) => `<p class="trail">${to(back, "", "Public records")}</p><p class="eyebrow">${esc(designation)}</p><h1>${esc(title)}</h1>
   ${facts([
     ["Issuing body", body],
     ["Status", status],
     ["Version", version],
     ["Filed", filed],
     ["Released", released],
   ])}
   ${opinion ? `<article>${esc(item.text)}</article>` : ""}`,
    );
  }
  await write("", "index.json", JSON.stringify(rows));
  await write(
    "assembly/",
    "status.json",
    JSON.stringify({ format: 1, releases: publicIndex }),
  );
  await html(
    "",
    "Public records",
    (back) =>
      hero(
        "State of Gulfpoint",
        "State Archives",
        "Find legislation, follow a measure through the General Assembly and read the authorized text.",
      ) + listing(rows, back),
  );
  if (!sample)
    await html(
      "assembly/templates/",
      "Legislative templates",
      () =>
        hero(
          "General Assembly",
          "Legislative templates",
          "Download an editable copy or copy the text into your editor. Replace every bracketed instruction. Only the submission desk can accept a filing.",
        ) +
        '<div class="forms">' +
        [
          ["Bill", "Propose a law.", "Title of the measure"],
          [
            "Resolution",
            "State a decision or position of the Assembly.",
            "Resolution title",
          ],
          [
            "Amendment",
            "Supply the complete revised text of the measure.",
            "Replacement title",
          ],
          [
            "Popular measure",
            "Prepare an initiative or referendum for certification.",
            "Title of the measure",
          ],
        ]
          .map(
            ([kind, help, title]) =>
              '<article class="blank"><h2>' +
              kind +
              "</h2><p>" +
              help +
              '</p><div class="tools" data-blank="' +
              kind +
              '"></div><details><summary>Preview text</summary><pre>[' +
              title +
              "]\n\n[Insert the approved introductory or enacting language.]\n\nSection 1.  [Heading]\n1.  [Insert the exact text of the provision.]\n    (a) [Subsection]\n        (1) [Paragraph]</pre></details></article>",
          )
          .join("") +
        "</div>",
      "templates",
    );
  await html(
    "assembly/",
    "Assembly Journal",
    (back) =>
      hero(
        "General Assembly",
        "Assembly Journal",
        "Read public proceedings by term, including attendance, motions, votes and decisions.",
      ) +
      (sample
        ? ""
        : '<p class="formslink"><a href="templates/index.html">Download legislative templates →</a></p>') +
      listing(journals, back, true),
    "journal",
  );
}
// The Services demonstration can only create an explicitly labeled local preview.
export async function render(destination, records, sample = false) {
  if (records.length && !sample)
    throw Error("Unsigned publication is unavailable");
  return generate(destination, [], sample, records);
}
export async function rehearsal(destination, document) {
  return generate(
    destination,
    [
      {
        edition: 1,
        approved: document.entries.at(-1).at,
        digest: checkDocument(document),
        doc: document,
      },
    ],
    true,
  );
}
export async function publish(destination, root = source) {
  return generate(destination, await reviewed(root));
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
)
  await publish("_site");
