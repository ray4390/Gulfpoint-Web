const field=document.querySelector('#search')
const rows=[...document.querySelectorAll('[data-record]')]
function filter(){
 const query=field.value.trim().toLocaleLowerCase()
 let count=0
 for(const row of rows){
 row.hidden=!row.textContent.toLocaleLowerCase().includes(query)
 if(!row.hidden)count++
 }
 document.querySelector('#count').textContent=count===1?'1 record':count+' records'
}
field.addEventListener('input',filter)
filter()
