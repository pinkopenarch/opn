// Home page: the blog.
const $=s=>document.querySelector(s),el=(t,p={},...c)=>{const e=Object.assign(document.createElement(t),p);e.append(...c);return e};
let posts=null,failed=false;const PER=10,pgOf=()=>{const m=/^#page-(\d+)$/.exec(location.hash);return m?+m[1]:1};
const fmt=d=>d?new Date(d+'T00:00').toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'}):'';
function view(p,full){const body=el('div',{className:'wiki'});body.append(cleanHTML(p.body||''));let cut=false;
 if(!full){const n=[...body.childNodes],i=n.findIndex(x=>x.nodeName==='IMG'||(x.querySelector&&x.querySelector('img'))),end=i>=0&&i<4?i+1:3;n.slice(end).forEach(x=>{x.remove();cut=true})}
 const href='#post-'+p.id;
 return el('article',{},el(full?'h1':'h2',{},el('a',{href,textContent:p.title})),el('p',{className:'by',textContent:['Posted',p.author&&'by '+p.author,p.date&&'on '+fmt(p.date)].filter(Boolean).join(' ')}),body,...(cut?[el('a',{className:'more',href,textContent:'Continue reading…'})]:[]))}
function draw(){const box=$('#posts'),pager=$('#pager');pager.replaceChildren();if(failed)return box.replaceChildren(el('p',{textContent:'Posts could not load. Please try again later.'}));if(!posts)return;
 const one=posts.find(p=>location.hash==='#post-'+p.id);
 if(one)return box.replaceChildren(el('a',{className:'back',href:'#',textContent:'← All posts'}),view(one,true));
 const pages=Math.max(1,Math.ceil(posts.length/PER)),pg=Math.min(pgOf(),pages);
 box.replaceChildren(...(posts.length?posts.slice((pg-1)*PER,pg*PER).map(p=>view(p)):[el('p',{textContent:'No posts yet.'})]));pager.replaceChildren(...buildPager(pg,pages,''))}
addEventListener('hashchange',()=>{draw();scrollTo(0,0)});
const cfg=window.FIREBASE_CONFIG,V='https://www.gstatic.com/firebasejs/10.12.2/';
try{const [{initializeApp},F]=await Promise.all([import(V+'firebase-app.js'),import(V+'firebase-firestore.js')]),db=(a=>{try{return F.initializeFirestore(a,{localCache:F.persistentLocalCache({tabManager:F.persistentMultipleTabManager()})})}catch(e){return F.getFirestore(a)}})(initializeApp(cfg));
 F.onSnapshot(F.collection(db,'posts'),s=>{posts=s.docs.map(d=>d.data()).sort((a,b)=>(b.date||'').localeCompare(a.date||'')||(b.added||0)-(a.added||0));draw()},()=>{failed=true;draw()});
 F.onSnapshot(F.doc(db,'site','settings'),d=>{const v=d.data()||{};if(v.name)$('#siteName').textContent=$('#fName').textContent=document.title=v.name;$('#fText').textContent=v.footer||''})
}catch(e){failed=true;draw()}
