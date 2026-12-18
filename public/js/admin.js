import{PROMPT,parsePosts}from'./blogimpot.js';
import{mountScraper,mountNames}from'./admin-scraper.js';
const $=s=>document.querySelector(s),$$=s=>document.querySelectorAll(s),cfg=window.FIREBASE_CONFIG;
const el=(t,p={},...c)=>{const e=Object.assign(document.createElement(t),p);e.append(...c);return e};
if(!cfg||!cfg.projectId){$('#login').hidden=false;$('#lf').hidden=true;$('#lerr').textContent='Add your Firebase keys in firebase-config.js first (see README.md).';throw new Error('no config')}
const V='https://www.gstatic.com/firebasejs/10.12.2/';
const [{initializeApp},A,F]=await Promise.all([import(V+'firebase-app.js'),import(V+'firebase-auth.js'),import(V+'firebase-firestore.js')]);
const app=initializeApp(cfg),auth=A.getAuth(app);let db;try{db=F.initializeFirestore(app,{localCache:F.persistentLocalCache({tabManager:F.persistentMultipleTabManager()})})}catch(e){db=F.getFirestore(app)}
const px=(u,w)=>/^https:\/\//i.test(u||'')?'https://wsrv.nl/?url='+encodeURIComponent(u)+'&w='+w+'&output=webp&q=75':u;
const fastImg=(u,w)=>{const i=el('img',{alt:'',loading:'lazy',decoding:'async',width:120,height:120,referrerPolicy:'no-referrer'});i.onerror=()=>{if(i.dataset.f!=='1'){i.dataset.f='1';i.src=u}};i.src=px(u,w);return i};
const msg=(t,bad)=>{$('#msg').textContent=t;$('#msg').className=bad?'bad':'ok'};
const direct=u=>{u=u.trim();const g=u.match(/drive\.google\.com\/file\/d\/([^/?]+)/)||u.match(/drive\.google\.com\/open\?id=([^&]+)/);
 if(g)return'https://drive.google.com/uc?export=view&id='+g[1];
 if(/dropbox\.com/.test(u))return u.replace(/www\.dropbox\.com/,'dl.dropboxusercontent.com').replace(/[?&]dl=0/,'');return u};
const nameOf=u=>{try{return decodeURIComponent(new URL(u).pathname.split('/').pop()||'').replace(/\.[a-z0-9]+$/i,'').replace(/[-_]+/g,' ').trim()}catch(e){return''}};
const extOf=u=>{const m=u.split('?')[0].match(/\.(jpe?g|png|gif|webp|avif|svg)$/i);return m?m[1].toLowerCase().replace('jpeg','jpg'):'jpg'};
const list=t=>t.split(',').map(x=>x.trim()).filter(Boolean);
const toBlocks=t=>t.split(/\n\s*\n/).map(x=>x.trim()).filter(Boolean).map(x=>{const h=x.match(/^#\s*(.+)\n?/);return{h:h?h[1]:'',html:(h?x.slice(h[0].length):x).trim().replace(/\n/g,'<br>')}});
const fromBlocks=b=>(b||[]).map(x=>(x.h?'# '+x.h+'\n':'')+(x.html||'').replace(/<br\s*\/?>/gi,'\n')).join('\n\n');
A.onAuthStateChanged(auth,u=>{$('#login').hidden=!!u;$('#panel').hidden=!u;$('#who').textContent=u?u.email:''});
$('#lf').onsubmit=async e=>{e.preventDefault();$('#lerr').textContent='';try{await A.signInWithEmailAndPassword(auth,$('#em').value.trim(),$('#pw').value)}catch(x){$('#lerr').textContent='Wrong email or password.'}};
$('#out').onclick=()=>A.signOut(auth);
$$('.tabs button').forEach(b=>b.onclick=()=>{$$('.tabs button').forEach(x=>x.setAttribute('aria-pressed',x===b));['smart','names','add','images','people','ai','blog','site','data'].forEach(k=>$('#t-'+k)?$('#t-'+k).hidden=k!==b.dataset.t:$('#site').hidden=k!==b.dataset.t);msg('')});
$('#addBtn').onclick=async()=>{const urls=[...new Set($('#links').value.split(/\s+/).filter(Boolean).map(direct))].filter(u=>/^https:\/\//i.test(u));
 if(!urls.length)return msg('Paste at least one https image link.',1);
 const cats=list($('#cats').value),code=ccFind($('#addCountry').value);
 if(code===null)return msg('Country not found. Pick a name from the suggestions or leave it empty.',1);
 if(code&&!cats.length)return msg('Add a category (person name) to set a country.',1);
 $('#addBtn').disabled=true;
 try{if(code)await Promise.all(cats.map(n=>F.setDoc(F.doc(db,'people',pid(n)),{name:n,country:code},{mergeFields:['name','country']})));
  for(let i=0;i<urls.length;i+=400){const b=F.writeBatch(db);urls.slice(i,i+400).forEach((u,j)=>{const r=F.doc(F.collection(db,'images'));b.set(r,{id:r.id,url:u,thumb:u,ext:extOf(u),title:nameOf(u)||'Untitled',cats,blocks:[],popular:false,lic:'',added:Date.now()+i+j})});await b.commit()}
  $('#links').value='';$('#addCountry').value='';msg(urls.length+' image(s) added and live now.')}catch(e){msg('Could not save: '+e.message,1)}$('#addBtn').disabled=false};
let items=[];
F.onSnapshot(F.collection(db,'images'),s=>{items=s.docs.map(d=>d.data()).sort((a,b)=>(b.added||0)-(a.added||0));clearTimeout(window._dt);window._dt=setTimeout(()=>{if(!$('#list').contains(document.activeElement))draw(true);if(!$('#plist').contains(document.activeElement))drawPeople()},120)});
$('#flt').oninput=draw;
let shown=30;
function draw(more){if(more!==true)shown=30;const q=$('#flt').value.toLowerCase(),l=items.filter(m=>((m.title||'')+' '+(m.cats||[]).join(' ')+' '+(m.url||'')+' '+m.id).toLowerCase().includes(q));
 const btn=l.length>shown?[el('button',{className:'go',type:'button',textContent:'Show more ('+(l.length-shown)+' left)',onclick:()=>{shown+=30;draw(true)}})]:[];
 $('#list').replaceChildren(...(l.length?l.slice(0,shown).map(row):[el('p',{textContent:'No images yet. Add some with the “Add by link” tab.'})]),...btn)}
function row(m){const lab=(s,x)=>el('label',{},s,x),note=el('small');
 const sh=el('input',{value:m.short||'',maxLength:120}),tg=el('input',{value:m.tag||'',maxLength:20}),tc=el('input',{type:'color',value:m.tagColor||'#d9146a'}),t=el('input',{value:m.title||''}),u=el('input',{value:m.url||''}),c=el('input',{value:(m.cats||[]).join(', ')}),l=el('input',{value:m.lic||'',placeholder:'Leave empty to use the default'}),
 p=el('input',{type:'checkbox',checked:!!m.popular}),d=el('textarea',{rows:4,value:fromBlocks(m.blocks),placeholder:'# Heading\nText…\n\n# Next heading\nMore text'});
 const save=el('button',{className:'go',type:'button',textContent:'Save changes',onclick:async()=>{try{const v=direct(u.value);await F.updateDoc(F.doc(db,'images',m.id),{title:t.value.trim(),url:v,thumb:v,ext:extOf(v),cats:list(c.value),lic:l.value.trim(),popular:p.checked,short:sh.value.trim(),tag:tg.value.trim(),tagColor:tc.value,blocks:toBlocks(d.value)});note.textContent='Saved. Live now.'}catch(e){note.textContent='Could not save: '+e.message}}});
 const cov=el('button',{type:'button',textContent:'Use as card image',onclick:async()=>{if(!(m.cats||[]).length){note.textContent='Add a category first.';return}
  try{await Promise.all(m.cats.map(n=>setCover(n,m.id)));note.textContent='Card image fixed. Live now.'}catch(e){note.textContent='Could not save: '+e.message}}});
 const del=el('button',{type:'button',textContent:'Delete',onclick:async()=>{if(!del.dataset.s){del.dataset.s=1;del.textContent='Click again to delete';setTimeout(()=>{delete del.dataset.s;del.textContent='Delete'},3000);return}
  try{await F.deleteDoc(F.doc(db,'images',m.id));del.closest('.arow').remove()}catch(e){note.textContent='Could not delete: '+e.message}}});
 return el('div',{className:'arow'},fastImg(m.thumb||m.url,240),el('div',{},lab('Title',t),lab('Image link',u),lab('Categories (comma separated)',c),lab('License',l),lab('Short description (shown on card)',sh),lab('Custom tag',tg),lab('Tag colour',tc),el('label',{className:'chk'},p,'Show the “Popular” tag'),lab('Description (# starts a heading)',d),el('div',{className:'ab'},save,cov,del,note)))}
F.onSnapshot(F.doc(db,'site','settings'),d=>{const v=d.data()||{};if(!$('#site').contains(document.activeElement))for(const k of['name','footer','lic'])$('#s-'+k).value=v[k]||''});
$('#site').onsubmit=async e=>{e.preventDefault();try{await F.setDoc(F.doc(db,'site','settings'),{name:$('#s-name').value.trim()||'Pink Archive',footer:$('#s-footer').value.trim(),lic:$('#s-lic').value.trim()},{merge:true});msg('Site text saved. Live now.')}catch(x){msg('Could not save: '+x.message,1)}};

const PF=[['instagram','Instagram'],['youtube','YouTube'],['x','X (Twitter)'],['facebook','Facebook'],['tiktok','TikTok'],['website','Website']],pid=n=>encodeURIComponent(n).replace(/%/g,'_').slice(0,150);
let P={};F.onSnapshot(F.collection(db,'people'),s=>{P={};s.docs.forEach(d=>{const v=d.data();if(v.name)P[v.name]=v});if(!$('#plist').contains(document.activeElement))drawPeople()});
let dirty=false;
const curP=()=>{try{return location.hash.startsWith('#p-')?decodeURIComponent(location.hash.slice(3)):''}catch(e){return''}};
function drawPeople(){if(dirty)return;const names=[...new Set([...items.flatMap(m=>m.cats||[]),...Object.keys(P)])].sort(),n=curP(),nn=el('input',{placeholder:'New person name'}),add=el('button',{className:'go',type:'button',textContent:'Add new person',onclick:()=>{const v=nn.value.trim();if(v&&!v.includes(',')){dirty=false;location.hash='p-'+encodeURIComponent(v)}}});
 if(n)return $('#plist').replaceChildren(el('p',{},el('a',{href:'#people',textContent:'← All people'})),prow(n));
 const byCat=new Map();items.forEach(m=>(m.cats||[]).forEach(c=>{if(!byCat.has(c))byCat.set(c,[]);byCat.get(c).push(m)}));
 const coverOf=k=>{const l=byCat.get(k)||[],cv=(P[k]||{}).cover;return l.find(m=>m.id===cv)||l[0]};
 const rows=names.map(k=>{const m=coverOf(k),a=el('a',{href:'#p-'+encodeURIComponent(k),title:k,ariaLabel:k});a.append(m?fastImg(m.thumb||m.url,300):el('span',{className:'pg0',textContent:k.slice(0,1).toUpperCase()}));return a}),count=el('small'),find=el('input',{type:'search',placeholder:'Search person',ariaLabel:'Search person'});
 const filter=()=>{const q=find.value.trim().toLowerCase();let c=0;rows.forEach((r,i)=>{r.hidden=!names[i].toLowerCase().includes(q);if(!r.hidden)c++});count.textContent=c+' of '+names.length+' people'};
 find.oninput=e=>{e.stopPropagation();filter()};nn.oninput=e=>e.stopPropagation();find.value=($('#plist input[type=search]')||{}).value||'';filter();
 $('#plist').replaceChildren(el('div',{className:'ab'},nn,add),el('label',{},find),count,el('div',{className:'pgal'},...rows))}
$('#plist').oninput=()=>{dirty=true};
const route=()=>{dirty=false;if(location.hash.startsWith('#fix-')){let q='';try{q=decodeURIComponent(location.hash.slice(5))}catch(e){}$('.tabs [data-t=images]').click();$('#flt').value=q;draw();return}if(/^#(p-|people)/.test(location.hash)){$('.tabs [data-t=people]').click();drawPeople()}};
const CC=(()=>{const d=new Intl.DisplayNames(['en'],{type:'region',fallback:'none'}),o=[];for(let i=65;i<91;i++)for(let j=65;j<91;j++){const c=String.fromCharCode(i,j),n=d.of(c);if(n&&countryCode(c)===c&&!/^(AC|CP|DG|EA|EZ|IC|QO|TA|X[A-JL-Z]|ZZ)$/.test(c))o.push([c,n])}return o.sort((a,b)=>a[1].localeCompare(b[1]))})();
// Typed country -> code. '' means no flag, null means not recognised.
const ALIAS={usa:'US',america:'US',uae:'AE'};
const ccName=c=>(CC.find(x=>x[0]===countryCode(c))||['',''])[1];
$('#cc-add').append(...CC.map(([c,x])=>el('option',{value:x})));
function ccFind(t){t=t.trim().toLowerCase();if(!t)return'';const hit=CC.find(([c,n])=>n.toLowerCase()===t);if(hit)return hit[0];
 const c=ALIAS[t]||countryCode(/^[a-z]{2}$/.test(t)?t:'');return CC.some(x=>x[0]===c)?c:null}
function prow(n){const v0=P[n]||{},L=v0.links||{},note=el('small'),
 country=el('input',{placeholder:'Type a country name (empty = no flag)',autocomplete:'off'}),
 countries=el('datalist',{id:'cc-list'},...CC.map(([c,x])=>el('option',{value:x}))),
 intro=el('textarea',{rows:4,value:noSample(v0.intro)}),
 ex=['imdb','iafd'].map(k=>[k,el('input',{type:'url',value:v0[k]||'',placeholder:'https://'})]),ins=PF.map(([k,l])=>[k,l,el('input',{type:'url',value:L[k]||'',placeholder:'https://'})]);
 country.setAttribute('list','cc-list');
 country.value=ccName(v0.country);
 const links2=el('textarea',{rows:5,placeholder:'https://… (one image link per line)'}),sd=el('input',{maxLength:120}),mine=coverPicker(n,note);
 const sbox=el('div'),srow=(k='',v='')=>{const r=el('div',{className:'ab'},el('input',{value:k,placeholder:'Label (e.g. Born)',className:'sk'}),el('input',{value:v,placeholder:'Value',className:'sv'}),el('button',{type:'button',textContent:'Remove',onclick:()=>{dirty=true;r.remove()}}));sbox.append(r)};
 (v0.summary||[]).forEach(r=>srow(r.k,r.v));
 const addRow=el('button',{type:'button',textContent:'+ Add field',onclick:()=>{dirty=true;srow()}}),stext=el('textarea',{rows:5,value:noSample(v0.summaryText)});
 const [bar,ed]=editor(noSample(v0.article)),html=()=>{const d=el('div');d.append(cleanHTML(ed.innerHTML));return d.innerHTML};
 const save=el('button',{className:'go',type:'button',textContent:'Save all',onclick:async()=>{const links={};
  const raw=links2.value.split(/\s+/).filter(Boolean),urls=[...new Set(raw.map(direct))];
  if(urls.some(u=>!/^https:\/\//i.test(u))){note.textContent='Every image link must start with https://';return}
  for(const [k,l,i] of ins){const v=i.value.trim();if(v&&!/^https:\/\//i.test(v)){note.textContent=l+': the link must start with https://';return}if(v)links[k]=v}
  const code=ccFind(country.value);
  if(code===null){note.textContent='Country not found. Pick a name from the suggestions or leave it empty.';return}
  const extra={country:code,intro:intro.value.trim(),summaryText:stext.value.trim(),summary:[...sbox.children].map(r=>({k:r.querySelector('.sk').value.trim(),v:r.querySelector('.sv').value.trim()})).filter(r=>r.k||r.v)};
  for(const[k,u]of ex){const v=u.value.trim();if(v&&!/^https:\/\//i.test(v)){note.textContent=k.toUpperCase()+': the link must start with https://';return}extra[k]=v}
  try{await F.setDoc(F.doc(db,'people',pid(n)),{name:n,links,article:html(),...extra},{mergeFields:['name','links','article',...Object.keys(extra)]});for(let i=0;i<urls.length;i+=400){const b=F.writeBatch(db);urls.slice(i,i+400).forEach((u,j)=>{const r=F.doc(F.collection(db,'images'));b.set(r,{id:r.id,url:u,thumb:u,ext:extOf(u),title:nameOf(u)||n,cats:[n],short:sd.value.trim(),blocks:[],popular:false,lic:'',added:Date.now()+i+j})});await b.commit()}
   links2.value='';dirty=false;note.textContent='Saved. '+urls.length+' new image(s). Live now.'}catch(e){note.textContent='Could not save: '+e.message}}});
 const scBox=el('div'),sc=el('details',{className:'pk-det',open:true},el('summary',{textContent:'Scraper & image picker (paste a link, tick photos, Go live)'}),scBox);
 mountScraper(scBox,SC,{name:n,country:v0.country||'',lockName:true,onDone:()=>{dirty=false;drawPeople()}});
 return el('div',{className:'prow'},el('h3',{textContent:n}),sc,el('p',{className:'lbl',textContent:'Card image (click a photo to fix it on the gallery card)'}),mine,tagTools(n,note),el('label',{},'Add images (multiple links)',links2),el('label',{},'Short description for these images',sd),el('label',{},'Country (flag)',country),countries,el('p',{className:'lbl',textContent:'Summary (custom fields)'}),sbox,addRow,el('label',{},'Paragraph below summary',stext),el('label',{},'Paragraph (shown at the top of their page)',intro),...ex.map(([k,u])=>el('label',{},(k==='imdb'?'IMDb':'IAFD')+' link (shows an icon beside Summary)',u)),el('p',{className:'lbl',textContent:'Article (shown on their page)'}),bar,ed,el('p',{className:'lbl',textContent:'Social links'}),...ins.map(([k,l,i])=>el('label',{},l,i)),el('div',{className:'ab'},save,note))}

document.execCommand('defaultParagraphSeparator',false,'p');
const TB=[['B','Bold','bold'],['I','Italic','italic'],['U','Underline','underline'],['Heading','Heading','formatBlock','H2'],['Subheading','Subheading','formatBlock','H3'],['Text','Normal paragraph','formatBlock','P'],['• List','Bullet list','insertUnorderedList'],['1. List','Numbered list','insertOrderedList'],['Quote','Quote','formatBlock','BLOCKQUOTE'],['Link','Add link','link'],['Image','Add image','image'],['Unlink','Remove link','unlink'],['Clear','Clear formatting','removeFormat'],['Undo','Undo','undo'],['Redo','Redo','redo']];
function editor(h){const ed=el('div',{className:'ed wiki',contentEditable:'true',spellcheck:true,role:'textbox',ariaMultiline:'true'}),bar=el('div',{className:'etb',role:'toolbar'});
 ed.append(cleanHTML(h||''));
 ed.onpaste=e=>{e.preventDefault();const t=e.clipboardData.getData('text/html')||e.clipboardData.getData('text/plain').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/\n/g,'<br>'),d=el('div');d.append(cleanHTML(t));document.execCommand('insertHTML',false,d.innerHTML)};
 TB.forEach(([l,t,c,v])=>bar.append(el('button',{type:'button',textContent:l,title:t,onmousedown:e=>e.preventDefault(),onclick:()=>{ed.focus();
  if(c==='image'){const u=direct(prompt('Image link (https://…)')||'');if(!/^https:\/\//i.test(u))return;const cap=prompt('Caption (optional)')||'',f=el('figure',{},el('img',{src:u,alt:cap}));if(cap)f.append(el('figcaption',{textContent:cap}));document.execCommand('insertHTML',false,f.outerHTML+'<p><br></p>')}
  else if(c==='link'){const u=prompt('Link address (https://…)');if(u&&/^https:\/\//i.test(u.trim()))document.execCommand('createLink',false,u.trim())}else document.execCommand(c,false,v||null)}})));
 return[bar,ed]}

// Blog posts (shown on the home page).
function drawPost(p={}){const title=el('input',{value:p.title||''}),author=el('input',{value:p.author||''}),date=el('input',{type:'date',value:p.date||new Date().toLocaleDateString('en-CA')}),note=el('small'),[bar,ed]=editor(p.body);
 let id=p.id,added=p.added;
 const save=el('button',{className:'go',type:'button',textContent:p.id?'Save and publish':'Publish post',onclick:async()=>{const d=el('div');d.append(cleanHTML(ed.innerHTML));
  if(!title.value.trim()||!(d.textContent.trim()||d.querySelector('img'))){note.textContent='Add a title and some text.';return}
  const r=id?F.doc(db,'posts',id):F.doc(F.collection(db,'posts'));id=r.id;added=added||Date.now();
  try{await F.setDoc(r,{id,added,title:title.value.trim(),author:author.value.trim(),date:date.value,body:d.innerHTML});note.textContent='Published. Live now.'}catch(e){note.textContent='Could not save: '+e.message}}});
 $('#bform').replaceChildren(el('button',{type:'button',textContent:'+ New post',onclick:()=>drawPost()}),el('label',{},'Title',title),el('label',{},'Author',author),el('label',{},'Date',date),bar,ed,el('div',{className:'ab'},save,note))}
F.onSnapshot(F.collection(db,'posts'),s=>{$('#blist').replaceChildren(...s.docs.map(d=>d.data()).sort((a,b)=>b.added-a.added).map(p=>{
 const del=el('button',{type:'button',textContent:'Delete',onclick:async()=>{if(del.textContent==='Delete'){del.textContent='Click again to delete';setTimeout(()=>del.textContent='Delete',3000);return}try{await F.deleteDoc(F.doc(db,'posts',p.id));drawPost()}catch(e){msg('Could not delete: '+e.message,1)}}});
 return el('div',{className:'ab'},el('span',{textContent:p.title}),el('button',{type:'button',textContent:'Edit',onclick:()=>{drawPost(p);$('#bulk').open=false;$('#bform').scrollIntoView()}}),del)}))},e=>msg('Could not load posts: '+e.message,1));
drawPost();

// Bulk blog upload from JSON.
let queue=[];
const key=t=>String(t||'').trim().toLowerCase().replace(/\s+/g,' ');
$('#bprompt').value=PROMPT;
$('#bcopy').onclick=async()=>{try{await navigator.clipboard.writeText(PROMPT);$('#bnote').textContent='Prompt copied.'}catch(e){$('#bprompt').hidden=false;$('#bprompt').select();$('#bnote').textContent='Select the text above and copy it.'}};
function drawQueue(){$('#bprev').replaceChildren(...queue.map(p=>{const d=el('div',{className:'wiki'});d.append(cleanHTML(p.body));
  return el('details',{},el('summary',{textContent:p.title+' ('+p.words+' words, '+p.date+')'}),d)}));
 $('#bpub').hidden=!queue.length;$('#bpub').textContent='Publish '+queue.length+' post(s)'}
$('#bfile').onchange=async e=>{const files=[...e.target.files];e.target.value='';queue=[];const errors=[];
 for(const f of files){try{const r=parsePosts(await f.text());queue.push(...r.posts);errors.push(...r.errors)}catch(x){errors.push(f.name+': this is not valid JSON. Ask the AI to give the full file again.')}}
 drawQueue();$('#bnote').textContent=errors.join(' ')||(queue.length?'Open a title to check the text, then publish.':'No posts found.')};
$('#bpub').onclick=async()=>{const b=$('#bpub'),note=$('#bnote');b.disabled=true;let done=0,skipped=0;
 try{const have=new Set((await F.getDocs(F.collection(db,'posts'))).docs.map(d=>key(d.data().title))),now=Date.now(),total=queue.length;
  for(let i=0;queue.length;i++){const{words,...p}=queue[0];
   if(have.has(key(p.title)))skipped++;else{note.textContent='Publishing '+(i+1)+' of '+total+'…';const r=F.doc(F.collection(db,'posts'));await F.setDoc(r,{id:r.id,added:now+total-i,...p});have.add(key(p.title));done++}
   queue.shift()}
  note.textContent=done+' post(s) published and live now.'+(skipped?' '+skipped+' skipped: same title already exists.':'')+' To add images, press Edit on a post below.'}
 catch(e){note.textContent=done+' published. Stopped: '+e.message}
 b.disabled=false;drawQueue()};

// Fixed gallery card image, one per person.
const setCover=(n,id)=>F.setDoc(F.doc(db,'people',pid(n)),{name:n,cover:id},{merge:true});
function coverPicker(n,note){const l=items.filter(m=>(m.cats||[]).includes(n)),box=el('div',{className:'thumbs'});
 const chosen=l.some(m=>m.id===(P[n]||{}).cover)?P[n].cover:(l[0]||{}).id;
 l.forEach(m=>{const b=el('button',{type:'button',title:m.title,ariaLabel:'Use as card image: '+m.title,onclick:async()=>{try{await setCover(n,m.id);box.querySelectorAll('button').forEach(x=>x.setAttribute('aria-current',String(x===b)));note.textContent='Card image fixed. Live now.'}catch(e){note.textContent='Could not save: '+e.message}}},fastImg(m.thumb||m.url,240));
  b.setAttribute('aria-current',String(m.id===chosen));box.append(b)});
 return box}
// Edit or remove the ribbon tag on all of a person's images at once.
function tagTools(n,note){const l=()=>items.filter(m=>(m.cats||[]).includes(n)),cur=l().find(m=>m.tag)||{},
 t=el('input',{value:cur.tag||'',maxLength:20,placeholder:'Tag text'}),c=el('input',{type:'color',value:cur.tagColor||'#d9146a',ariaLabel:'Tag colour'});
 t.oninput=c.oninput=e=>e.stopPropagation();
 const apply=async(tag,done)=>{try{await commit(l().map(m=>[m.id,{tag,tagColor:c.value}]));t.value=tag;note.textContent=done}catch(e){note.textContent='Could not save: '+e.message}};
 return el('div',{},el('p',{className:'lbl',textContent:'Ribbon tag'}),el('div',{className:'ab'},t,c,
  el('button',{type:'button',textContent:'Save tag',onclick:()=>t.value.trim()?apply(t.value.trim(),'Tag saved.'):note.textContent='Type a tag first.'}),
  el('button',{type:'button',textContent:'Remove tag',onclick:()=>apply('','Tag removed.')})))}
async function commit(changes){for(let i=0;i<changes.length;i+=400){const b=F.writeBatch(db);changes.slice(i,i+400).forEach(([id,v])=>b.update(F.doc(db,'images',id),v));await b.commit()}}

// Spreadsheet (CSV) download and upload.
const risky=/^[=+\-@\t\r]/; // stops Excel running a cell as a formula
const cell=v=>{let s=String(v??'');if(risky.test(s))s="'"+s;return'"'+s.replace(/"/g,'""')+'"'};
const toCSV=(head,rows)=>[head,...rows].map(r=>r.map(cell).join(',')).join('\r\n');
function parseCSV(text){text=text.replace(/^\uFEFF/,'');const first=text.split('\n')[0],sep=first.split(';').length>first.split(',').length?';':first.includes('\t')?'\t':',';
 const rows=[];let row=[],v='',q=false;
 for(let i=0;i<text.length;i++){const ch=text[i];
  if(q){if(ch==='"'){if(text[i+1]==='"'){v+='"';i++}else q=false}else v+=ch}
  else if(ch==='"'&&!v)q=true;
  else if(ch===sep){row.push(v);v=''}
  else if(ch==='\n'){row.push(v);rows.push(row);row=[];v=''}
  else if(ch!=='\r')v+=ch}
 if(v||row.length){row.push(v);rows.push(row)}
 return rows.map(r=>r.map(x=>x.replace(/^'(?=[=+\-@\t\r])/,'')))}
function download(name,head,rows){const a=el('a',{href:URL.createObjectURL(new Blob(['\uFEFF'+toCSV(head,rows)],{type:'text/csv;charset=utf-8'})),download:name+'-'+new Date().toLocaleDateString('en-CA')+'.csv'});
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000);msg(rows.length+' row(s) downloaded.')}
const HEAD=['id','title','url','categories','tag','tagColor','short','popular','license','description','added'];
$('#dl-images').onclick=()=>download('images',HEAD,items.map(m=>[m.id,m.title,m.url,(m.cats||[]).join(', '),m.tag,m.tagColor||'#d9146a',m.short,m.popular?'yes':'no',m.lic,fromBlocks(m.blocks),m.added?new Date(m.added).toISOString():'']));
$('#dl-people').onclick=()=>download('people',['name','country','intro','summary','summaryText','imdb','iafd',...PF.map(x=>x[0]),'article','cardImageId'],
 Object.values(P).map(p=>[p.name,p.country,p.intro,(p.summary||[]).map(r=>r.k+': '+r.v).join('\n'),p.summaryText,p.imdb,p.iafd,...PF.map(([k])=>(p.links||{})[k]),p.article,p.cover]));
$('#dl-posts').onclick=async()=>{try{const s=await F.getDocs(F.collection(db,'posts'));download('posts',['id','title','author','date','body'],s.docs.map(d=>d.data()).map(p=>[p.id,p.title,p.author,p.date,p.body]))}catch(e){msg('Could not download: '+e.message,1)}};
// Only changed cells of existing images are saved. Nothing is added or deleted.
function diff(rows){const [head,...body]=rows,col=Object.fromEntries((head||[]).map((h,i)=>[h.trim(),i]));
 if(!('id'in col))throw new Error('The "id" column is missing. Upload the images file downloaded from here.');
 const out=[];let skipped=0;
 body.forEach(r=>{const id=(r[col.id]||'').trim(),m=items.find(x=>x.id===id);if(!m){if(r.some(x=>x.trim()))skipped++;return}
  const has=k=>k in col&&r[col[k]]!==undefined,get=k=>r[col[k]].trim(),ch={};
  for(const[k,f]of[['title','title'],['tag','tag'],['short','short'],['license','lic']])if(has(k)&&get(k)!==(m[f]||'').trim())ch[f]=get(k);
  if(has('url')){const u=direct(get('url'));if(/^https:\/\//i.test(u)&&u!==m.url)Object.assign(ch,{url:u,thumb:u,ext:extOf(u)})}
  if(has('categories')){const c=list(get('categories'));if(c.join()!==(m.cats||[]).join())ch.cats=c}
  if(has('tagColor')&&/^#[0-9a-f]{6}$/i.test(get('tagColor'))&&get('tagColor').toLowerCase()!==(m.tagColor||'#d9146a').toLowerCase())ch.tagColor=get('tagColor');
  if(has('popular')){const p=/^(yes|true|1)$/i.test(get('popular'));if(p!==!!m.popular)ch.popular=p}
  if(has('description')&&get('description').replace(/\r/g,'')!==fromBlocks(m.blocks).trim())ch.blocks=toBlocks(get('description').replace(/\r/g,''));
  if(Object.keys(ch).length)out.push([id,ch])});
 return{out,skipped}}
$('#up').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;
 try{const{out,skipped}=diff(parseCSV(await f.text())),extra=skipped?' '+skipped+' row(s) with unknown id skipped.':'';
  if(!out.length)return msg('No changes found.'+extra);
  if(!confirm('Update '+out.length+' image(s)?'+extra))return;
  await commit(out);msg(out.length+' image(s) updated. Live now.')}catch(x){msg('Could not upload: '+x.message,1)}};

// Shared context for the scraper and the names upload (read lazily: items and P are live).
const SC={F,db,items:()=>items,people:()=>P};
mountScraper($('#smart-root'),SC,{});mountNames($('#names-root'),SC);
// Run last: the person page needs CC and TB, which are defined above.

addEventListener('hashchange',route);route()
