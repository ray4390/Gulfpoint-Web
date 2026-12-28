import {mkdir,writeFile,copyFile} from 'node:fs/promises'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
const escape=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const logo='<svg width="46" height="46" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="22" fill="none" stroke="currentColor"/><path fill="currentColor" d="M24 8l2 6 6 .1-5 3.7 2 6-5-3.7-5 3.7 2-6-5-3.7h6z"/><path stroke="currentColor" stroke-width="2" fill="none" d="M9 28q5-4 10 0t10 0 10 0M13 34q4-3 8 0t8 0 7 0"/></svg>'
function page(title,content,back,sample){
return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light"><title>${escape(title)} · Gulfpoint</title><link href="${back}style.css" rel="stylesheet"></head>
<body><header><nav><a href="${back}index.html">${logo}Gulfpoint</a><span>State Archives</span></nav></header>
<main>${sample?'<aside>Local preview · Fictional sample records</aside>':''}${content}</main>
<footer>Gulfpoint &nbsp; / &nbsp; State Archives</footer></body></html>`
}
export async function render(destination,records,sample=false){
 await mkdir(destination,{recursive:true})
 const entries=await import('node:fs/promises').then(fs=>fs.readdir(destination))
 if(entries.length)throw Error('Build into a fresh directory')
 const index=[]
 await copyFile(new URL('style.css',import.meta.url),join(destination,'style.css'))
 await copyFile(new URL('search.js',import.meta.url),join(destination,'search.js'))
 for(const r of records){
 const bill=r.body==='General Assembly'&&r.status==='Approved'&&/^assembly-[0-9]+$/.test(r.slug)&&Buffer.isBuffer(r.pdf)
 const opinion=sample&&r.body==='Judiciary'&&r.status==='Released'&&/^opinion-[0-9]+$/.test(r.slug)&&typeof r.text==='string'
 if(!(bill||opinion)||!Number.isSafeInteger(r.version)||r.version<1)throw Error('Ineligible record')
 const {slug,designation,body,title,filed,released,status,version}=r
 index.push({slug,designation,body,title,filed,released,status,version})
 const dir=join(destination,slug)
 await mkdir(dir)
 if(bill)await writeFile(join(dir,'record.pdf'),r.pdf)
 const info=Object.entries({'Issuing body':body,'Legal status':status,'Authorized version':version,[bill?'Filed':'Opinion date']:filed,'Released':released}).map(([k,v])=>`<div><dt>${k}</dt><dd>${escape(v)}</dd></div>`).join('')
 await writeFile(join(dir,'index.html'),page(designation,`<a href="../index.html">← All records</a><p class="label">${escape(designation)}</p><h1>${escape(title)}</h1><dl>${info}</dl>${bill?'<a class="download" href="record.pdf">Download authorized PDF ↓</a>':'<article>'+escape(r.text)+'</article>'}`,'../',sample))
 }
 await writeFile(join(destination,'index.json'),JSON.stringify(index))
 const list=index.map(r=>`<li data-record><a href="${r.slug}/index.html"><small>${escape(r.designation)} · ${escape(r.body)} · ${escape(r.released)}</small><strong>${escape(r.title)}</strong><span>${escape(r.status)} · Version ${r.version}</span></a></li>`).join('')
 const search=`<label for="search">Search records</label><input type="search" id="search" placeholder="Title, designation or issuing body"><p aria-live="polite" id="count"></p><ul>${list}</ul><script src="search.js"></script>`
 const empty='<section><h2>No records published yet</h2><p>Approved documents will appear here after archival review.</p></section>'
 await writeFile(join(destination,'index.html'),page('State Archives',`<p class="label">Public records</p><h1>State Archives</h1>${list?search:empty}`,'./',sample))
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await render('_site',[])
