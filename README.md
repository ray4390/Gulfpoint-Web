# Gulfpoint State Archives

The [State Archives](https://ray4390.github.io/Gulfpoint-Web/) and [Assembly Journal](https://ray4390.github.io/Gulfpoint-Web/assembly/) are public, static and searchable. Search runs in the browser. Readers can follow a measure by term and number, inspect the latest authorized text references and return to an earlier edition.

## Build

Use Node 24 in a clean checkout. No installation or account is needed.

```sh
node --test review.test.mjs
node build.mjs
node verify.mjs
```

Pages publishes only the generated _site directory from main. Each build verifies the public allowlist, signature, edition identity, named roll totals, links and generated files. The catalog stays empty until an edition is authorized.

## Publication

A Clerk approves the exact public journal through Gulfpoint Services after checking a private proof. The service adds one signed file at approved/term-N-edition-M.json and verifies its digest on Pages before updating the legislative calendar. Every issue has a permanent link at assembly/N/edition-M/. Corrections appear in a later edition. The term and instrument pages follow the most recent authorized record.

Keep private keys, work files, private history, documents and PDFs out of this repository and its history. Only the public verifier belongs in assembly-reader.pub. A protected viewing copy is linked only after separate authorization. Its permission can be withdrawn independently. The approved references themselves are permanent.

The offline rehearsal entry point marks every page and cannot feed the command-line publication build. Tests create their own temporary identities and output directories.

The Assembly's black-and-white masthead is stored in [assembly-stamp.png](assembly-stamp.png). Document templates reference the immutable revision of this artwork. The mark identifies the issuing office and does not attest to passage.
