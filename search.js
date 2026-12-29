// No queries or reader activity leave the page.
const form = document.querySelector("[data-search]");
if (form) {
  const input = form.querySelector("#search");
  const summary = document.querySelector("#count");
  const reset = form.querySelector("#reset");
  const empty = document.querySelector("#none");
  const noun = summary.dataset.noun;
  const normalize = (s) =>
    s
      .toLowerCase()
      .normalize("NFKD")
      .replace(/\p{Mark}/gu, "")
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  const rows = Array.from(
    document.querySelectorAll("[data-record]"),
    (item) => {
      const text = normalize(
        [
          item.textContent.replaceAll("·", " "),
          item.dataset.words,
          item.dataset.kind,
          item.dataset.status,
          item.dataset.term,
        ].join(" "),
      ).replace(/\b(ab|ar|n|o)(\d+)\b/g, "$1 $2");
      return { item, text };
    },
  );
  const selects = Array.from(form.querySelectorAll("select"));
  const singular = { entries: "entry", journals: "journal", records: "record" }[
    noun
  ];
  function filter() {
    const textQuery = normalize(input.value);
    const phrases = [];
    const words = textQuery
      .replace(
        /\b(ab|ar|n|o|term|chapter|edition|version|sitting)\s*(\d+)\b/g,
        (_, key, value) => {
          phrases.push(key + " " + value);
          return " ";
        },
      )
      .split(" ")
      .filter(Boolean);
    let count = 0;
    for (const { item, text } of rows) {
      const matches =
        phrases.every((phrase) =>
          (" " + text + " ").includes(" " + phrase + " "),
        ) &&
        words.every((w) =>
          /^\d+$/.test(w)
            ? (" " + text + " ").includes(" " + w + " ")
            : text.includes(w),
        ) &&
        selects.every(
          (select) => !select.value || item.dataset[select.id] === select.value,
        );
      item.hidden = !matches;
      if (matches) count++;
    }
    const active =
      input.value.length > 0 || selects.some((select) => select.value);
    summary.textContent = rows.length
      ? count +
        (active ? " of " + rows.length : "") +
        " " +
        (rows.length === 1 ? singular : noun)
      : active
        ? "No published " + noun + " to search."
        : "";
    reset.hidden = !active;
    empty.hidden = !!count || !rows.length;
  }
  function clear() {
    input.value = "";
    for (const select of selects) select.value = "";
    filter();
    input.focus();
  }
  input.addEventListener("input", filter);
  for (const select of selects) select.addEventListener("change", filter);
  reset.addEventListener("click", clear);
  form.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      clear();
    }
  });
  function anchor() {
    const target = document.getElementById(location.hash.slice(1));
    if (!target) return;
    if (target.hidden && target.hasAttribute("data-record")) clear();
    if (target.hasAttribute("data-record"))
      target.scrollIntoView({ block: "start" });
  }
  form.hidden = false;
  filter();
  anchor();
  window.addEventListener("hashchange", anchor);
  window.addEventListener("pageshow", filter);
}

// Generate only the blank form shown here. No uploads, accounts or tracking.
for (const bar of document.querySelectorAll("[data-blank]")) {
  const article = bar.closest("article");
  const text = article.querySelector("pre").textContent;
  const lines = text.split("\n").map((line, i) => {
    const depth = line.length - line.trimStart().length;
    return (
      "\\pard\\sl360\\slmult1\\li" +
      depth * 90 +
      (i === 0 ? "\\qc\\b\\fs30 " : i === 4 ? "\\b\\fs24 " : "\\b0\\fs24 ") +
      line.trimStart().replace(/[\\{}]/g, "\\$&") +
      "\\par"
    );
  });
  const rtf =
    "{\\rtf1\\ansi\\deff0{\\fonttbl{\\f0 Times New Roman;}}\\f0 " +
    lines.join("\n") +
    "}";
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([rtf], { type: "application/rtf" }));
  link.download = "Gulfpoint " + bar.dataset.blank + ".rtf";
  link.textContent = "Download RTF";
  const button = document.createElement("button");
  button.textContent = "Copy text";
  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(text);
      button.textContent = "Copied";
    } catch {
      article.querySelector("details").open = true;
      button.textContent = "Select text below";
    }
  });
  bar.append(link, button);
}
