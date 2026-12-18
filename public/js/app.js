const $=s=>document.querySelector(s);
const el=(t,p={},...c)=>{const e=Object.assign(document.createElement(t),p);e.append(...c);return e};
/* Small WebP copies for fast loading; if the resizer fails we fall back to the original link. */
const px=(u,w)=>/^https:\/\//i.test(u||'')?'https://wsrv.nl/?url='+encodeURIComponent(u)+'&w='+w+'&output=webp&q=75':u;
const fast=(img,u,w)=>{img.dataset.px='1';img.onerror=()=>{if(img.dataset.px==='1'){img.dataset.px='0';img.src=u}};img.src=px(u,w);return img};
let _st;const sched=()=>{clearTimeout(_st);_st=setTimeout(route,40)};
const slug=s=>s.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu,'-').replace(/^-+|-+$/g,'');
let I=[],popM=null,loaded=false,pg=1;const PER=24;
let P={};
let SITE={name:'Pink Archive',footer:'Images are shown with the permission of their owners. No adult content.',lic:'Shared with permission of the owner'};
function applySite(){$('#siteName').textContent=SITE.name;$('#fName').textContent=SITE.name;$('#fText').textContent=SITE.footer;$('#fCopy').textContent='© '+new Date().getFullYear()+' '+SITE.name;route()}
/* only bold, italic, breaks and https links are shown */
function cleanFrag(html){const d=new DOMParser().parseFromString(html||'','text/html');
 const walk=n=>{const f=document.createDocumentFragment();n.childNodes.forEach(c=>{
  if(c.nodeType===3){f.append(c.textContent);return}if(c.nodeType!==1)return;
  const t=c.tagName.toLowerCase(),k=walk(c);
  if(t==='b'||t==='strong')f.append(el('b',{},k));else if(t==='i'||t==='em')f.append(el('i',{},k));
  else if(t==='br')f.append(el('br'));
  else if(t==='a'){const h=c.getAttribute('href')||'';f.append(/^https:\/\//i.test(h)?el('a',{href:h,target:'_blank',rel:'noopener noreferrer'},k):k)}
  else if(t==='div'||t==='p')f.append(k,el('br'));else f.append(k)});return f};
 return walk(d.body)}
function route(){const h=location.hash.slice(1),pm=/^page-(\d+)$/.exec(h),m=null;pg=pm?Math.max(1,+pm[1]):1;const cn=h.startsWith('c-')?catName(h):null;
 const sub=!!m||cn!==null;$('#home').hidden=sub;$('#page').hidden=!sub;
 if(m)drawPage(m);else if(cn!==null)drawCat(cn);else{drawHome()}document.title=m?m.title+' – '+SITE.name:cn!==null?cn+' – '+SITE.name:SITE.name}
const catHash=c=>'c-'+encodeURIComponent(c);
const catTarget=c=>catHash(c);
function catName(h){try{return decodeURIComponent(h.slice(2))}catch(e){return h.slice(2)}}
const ICONS={"instagram": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"5\"/><circle cx=\"12\" cy=\"12\" r=\"4\"/><circle cx=\"17.5\" cy=\"6.5\" r=\"1\" fill=\"currentColor\"/></svg>", "youtube": "<svg viewBox=\"0 0 24 24\"><rect x=\"2\" y=\"5\" width=\"20\" height=\"14\" rx=\"4.5\" fill=\"currentColor\"/><path d=\"M10 9l5 3-5 3z\" fill=\"#000\"/></svg>", "x": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M5 5l14 14M19 5L5 19\"/></svg>", "facebook": "<svg viewBox=\"0 0 24 24\"><path d=\"M14 8h3V4.5h-3A4 4 0 0 0 10 8.5V11H7v3.5h3V21h3.5v-6.5H17l.5-3.5h-4V8.8c0-.5.2-.8.5-.8z\" fill=\"currentColor\"/></svg>", "tiktok": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5M14 3c.4 2.6 2 4.2 5 4.4\"/></svg>", "website": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18\"/></svg>"},NAMES={instagram:'Instagram',youtube:'YouTube',x:'X',facebook:'Facebook',tiktok:'TikTok',website:'Website'};
function socials(c){const L=(P[c]||{}).links||{},k=Object.keys(NAMES).filter(n=>/^https:\/\//i.test(L[n]||''));
 return k.length?[el('div',{className:'soc'},...k.map(n=>el('a',{href:L[n],target:'_blank',rel:'noopener noreferrer',title:NAMES[n],ariaLabel:NAMES[n]+' – '+c,innerHTML:ICONS[n]})))]:[]}
function article(c){const body=cleanHTML(noSample((P[c]||{}).article));if(!body.textContent.trim())return[];return[el('section',{className:'wiki'},el('h2',{textContent:'About '+c}),body)]}
/* IMDb / IAFD icons: shown only when the admin has saved that link for this person */
const DBS=[['imdb','IMDb','imdb.com'],['iafd','IAFD','iafd.com']];
function dbLinks(c){const p=P[c]||{};return DBS.filter(([k])=>/^https:\/\//i.test(p[k]||'')).map(([k,label,host])=>{
 const icon=el('img',{src:'https://www.google.com/s2/favicons?domain='+host+'&sz=64',alt:'',width:28,height:28});
 icon.onerror=()=>icon.replaceWith(label);
 return el('a',{className:'db',href:p[k],target:'_blank',rel:'noopener noreferrer',title:label,ariaLabel:label+' – '+c},icon)})}
const summaryHead=c=>el('h2',{className:'shead'},'Summary',...(c?dbLinks(c):[]));
function summary(c){const p=P[c]||{},rows=(p.summary||[]).filter(r=>r.k||r.v),text=noSample(p.summaryText);
 if(!rows.length&&!text)return null;
 return[summaryHead(c),...(rows.length?[el('table',{className:'meta'},...rows.map(r=>el('tr',{},el('th',{textContent:r.k}),el('td',{textContent:r.v}))))]:[]),...(text?[el('p',{className:'intro',textContent:text})]:[])]}
function detail(m,after,showTitle,person){const ext=m.ext||'jpg',img=fast(el('img',{className:'big',alt:m.title||'',referrerPolicy:'no-referrer'}),m.url,1600);
 const secs=(m.blocks||[]).map(b=>el('div',{className:'sec'},b.h?el('h2',{textContent:b.h}):'',el('p',{},cleanFrag(b.html))));
 const when=m.added?new Date(m.added).toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'}):'Not recorded';
 const rows=[['File name',(slug(m.title||'')||m.id)+'.'+ext],['Date added',when],['Format',ext.toUpperCase()],['License',m.lic||SITE.lic]];
 const cs=m.cats||[];
 return el('div',{className:'dtl fullitem'},...(showTitle?[el('h1',{textContent:m.title})]:[]),img,...(after?[after]:[]),
  ...(person?(summary(person)||(dbLinks(person).length?[summaryHead(person)]:[])):[summaryHead(),el('table',{className:'meta'},...rows.map(r=>el('tr',{},el('th',{textContent:r[0]}),el('td',{textContent:r[1]}))))]),
  ...(secs.length?[el('h2',{textContent:'Description'}),...secs]:[]),
  el('div',{className:'cats'},el('strong',{textContent:'Categories:'}),...(cs.length?cs.map(c=>el('a',{href:'#'+catHash(c),textContent:c,onclick:()=>{$('#pop').close()}})):['none'])))}
function drawCat(c){const l=I.filter(m=>(m.cats||[]).includes(c)).sort((a,b)=>(b.added||0)-(a.added||0));
 const back=el('p',{},el('a',{className:'back',href:'#all',textContent:'← All images'})),h=el('h1',{},c+' ',flag(c));
 if(!l.length){window.reportProblem&&!P[c]&&reportProblem('link',location.hash,'Link opens a page with no images');$('#page').replaceChildren(back,h,...socials(c),...intro(c),...(summary(c)||(dbLinks(c).length?[summaryHead(c)]:[])),el('p',{textContent:'No images in this category yet.'}));return}
 const main=el('div',{className:'cmain'}),thumbs=el('div',{className:'thumbs',ariaLabel:'All images of '+c});
 const sel=m=>{main.replaceChildren(detail(m,thumbs,false,c));thumbs.querySelectorAll('button').forEach(b=>b.setAttribute('aria-current',String(b.dataset.id===m.id)))};
 l.forEach(m=>thumbs.append(el('button',{type:'button',title:m.title,ariaLabel:'Show '+m.title,onclick:()=>{const t=thumbs.getBoundingClientRect().top;sel(m);scrollBy(0,thumbs.getBoundingClientRect().top-t)}},fast(el('img',{alt:m.title,loading:'lazy',decoding:'async',width:88,height:88,referrerPolicy:'no-referrer'}),m.thumb||m.url,200))));
 thumbs.querySelectorAll('button').forEach((b,i)=>b.dataset.id=l[i].id);
 $('#page').replaceChildren(back,h,...socials(c),...intro(c),el('div',{className:'cpage'},main),...article(c));sel(l[0])}
const flag=c=>{const k=countryCode((P[c]||{}).country);if(!k)return'';const name=new Intl.DisplayNames(['en'],{type:'region'}).of(k);return el('img',{className:'flag',src:'https://flagcdn.com/'+k.toLowerCase()+'.svg',alt:name+' flag',title:name})};
/* one card per person; its picture is fixed: the one chosen in admin, else the newest */
const newest=(a,b)=>(b.added||0)-(a.added||0);
function groups(){const g=new Map();I.forEach(m=>{const cs=(m.cats||[]).length?[...new Set(m.cats)]:[null];
  cs.forEach(c=>{const key=c===null?'\0'+m.id:c;if(!g.has(key))g.set(key,{key,person:c,imgs:[]});g.get(key).imgs.push(m)})});
 const l=[...g.values()];l.forEach(x=>x.imgs.sort(newest));
 /* people with no image yet (e.g. from a names spreadsheet) are listed too */
 Object.values(P).forEach(p=>{if(p.name&&!g.has(p.name))l.push({key:p.name,person:p.name,imgs:[],added:p.added||0})});
 const st=x=>x.imgs.length?x.imgs[0].added||0:x.added||0;return l.sort((a,b)=>st(b)-st(a))}
function card({key,person,imgs}){const m=imgs.find(x=>x.id===(P[person]||{}).cover)||imgs[0],name=person||m.title,tagEls=[];
 if(imgs[0]&&imgs[0].added&&Date.now()-imgs[0].added<7*864e5)tagEls.push(el('span',{className:'tag new',textContent:'New'}));
 if(imgs.some(x=>x.popular))tagEls.push(el('span',{className:'tag popular',textContent:'Popular'}));
 const tm=imgs.find(x=>x.tag),short=(imgs.find(x=>x.short)||{}).short;
 if(tm){const t=el('span',{className:'tag',textContent:tm.tag}),c=/^#[0-9a-f]{6}$/i.test(tm.tagColor)?tm.tagColor:'#d9146a',n=parseInt(c.slice(1),16);t.style.background=c;t.style.color=(n>>16)*.299+(n>>8&255)*.587+(n&255)*.114>150?'#111':'#fff';tagEls.push(t)}
 const f=person?flag(person):'',pic=m?fast(el('img',{alt:m.title,loading:'lazy',decoding:'async',referrerPolicy:'no-referrer'}),m.thumb||m.url,420):el('div',{className:'pic0',textContent:name.split(/\s+/).slice(0,2).map(w=>w[0]||'').join('').toUpperCase()});
 const box=el('div',{className:'card',onclick:()=>{if(!person)return pop(m);{location.hash=catHash(person);scrollTo(0,0)}}},el('div',{className:'ph'},el('button',{className:'thumb',type:'button',ariaLabel:person?'Open page of '+person:'Preview '+m.title},pic),el('div',{className:'tags'},...tagEls)),
  el('div',{className:'inf'},el('div',{},el('b',{textContent:name,title:name}),short?el('div',{className:'d',textContent:short}):''),f?el('button',{className:'open',type:'button',ariaLabel:'Open page of '+person},f):''));
 return box}
function intro(c){const t=noSample((P[c]||{}).intro);return t?[el('p',{className:'intro',textContent:t})]:[]}
/* sidebar = countries only (no person names). Clicking a country shows only people of that country. */
let CF='';const RN=new Intl.DisplayNames(['en'],{type:'region'});
const cc=p=>countryCode((P[p]||{}).country);
function setCF(k){CF=k;if(location.hash.slice(1)&&location.hash!=='#all')location.hash='all';else{pg=1;drawHome()}}
function drawHome(){const q=$('#q').value.toLowerCase(),
 cs=[...new Set(Object.keys(P).map(cc).filter(Boolean))].map(k=>[k,RN.of(k)||k]).sort((a,b)=>a[1].localeCompare(b[1]));
 if(CF&&!cs.some(x=>x[0]===CF))CF='';
 $('#catbar').setAttribute('aria-label','Countries');
 $('#catbar').replaceChildren(el('h3',{textContent:'Countries'}),el('button',{className:'cat all',type:'button',textContent:'All',ariaPressed:String(!CF),onclick:()=>setCF('')}),...cs.map(([k,n])=>el('button',{className:'cat',type:'button',textContent:n,ariaPressed:String(CF===k),onclick:()=>setCF(CF===k?'':k)})));
 const list=groups().filter(g=>(!CF||(g.person&&cc(g.person)===CF))&&((g.person||'').toLowerCase().includes(q)||g.imgs.some(m=>(m.title+' '+(m.short||'')+' '+(m.tag||'')+' '+(g.person||'')).toLowerCase().includes(q)))),
  pages=Math.max(1,Math.ceil(list.length/PER));if(pg>pages)pg=pages;
 $('#grid').replaceChildren(...list.slice((pg-1)*PER,pg*PER).map(card));$('#pager').replaceChildren(...buildPager(pg,pages,'all'));
 $('#empty').textContent=list.length?'':loaded?'No images yet.':'Loading images…'}
let _qt;$('#q').oninput=()=>{clearTimeout(_qt);_qt=setTimeout(()=>{pg=1;drawHome()},150)};addEventListener('hashchange',route);addEventListener('hashchange',()=>{if(!$('#home').hidden)scrollTo(0,0)});
function pop(m){popM=m;$('#card').replaceChildren(detail(m,null,true));$('#pop').showModal()}
$('#x').onclick=e=>{e.stopPropagation();$('#pop').close()};$('#pop').onclick=e=>{if(e.target.id==='pop')$('#pop').close()};
const EXAMPLES=[];
const fallback=()=>fetch('data/data.json').then(r=>r.json()).then(d=>{I=(d.images||[]).length?d.images:EXAMPLES}).catch(()=>{I=EXAMPLES}).finally(()=>{loaded=true;route()});
(async()=>{const cfg=window.FIREBASE_CONFIG;
 if(cfg&&cfg.projectId){try{
  const [{initializeApp},{initializeFirestore,persistentLocalCache,persistentMultipleTabManager,getFirestore,collection,doc,onSnapshot}]=await Promise.all([import('https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js'),import('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js')]);
  const ap=initializeApp(cfg);let db;try{db=initializeFirestore(ap,{localCache:persistentLocalCache({tabManager:persistentMultipleTabManager()})})}catch(e){db=getFirestore(ap)}let first=true;onSnapshot(collection(db,'people'),s=>{P={};s.docs.forEach(d=>{const v=d.data();if(v.name)P[v.name]=v});sched()},()=>{});onSnapshot(doc(db,'site','settings'),d=>{if(d.exists()){SITE={...SITE,...d.data()};applySite()}});
  onSnapshot(collection(db,'images'),s=>{first=false;I=s.docs.map(d=>d.data());if(!I.length)I=EXAMPLES;loaded=true;sched()},e=>{window.reportProblem&&reportProblem('firebase','images',e&&e.message);if(first)fallback()});return}catch(e){window.reportProblem&&reportProblem('firebase','setup',e&&e.message)}}
 fallback()})();
