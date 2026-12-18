import{mountDedupe}from'./monitor-dedupe.js';
const $=s=>document.querySelector(s),cfg=window.FIREBASE_CONFIG;
const el=(t,p={},...c)=>{const e=Object.assign(document.createElement(t),p);e.append(...c);return e};
if(!cfg||!cfg.projectId){$('#login').hidden=false;$('#lf').hidden=true;$('#lerr').textContent='Add your Firebase keys in firebase-config.js first.';throw new Error('no config')}
const V='https://www.gstatic.com/firebasejs/10.12.2/';
const [{initializeApp},A,F]=await Promise.all([import(V+'firebase-app.js'),import(V+'firebase-auth.js'),import(V+'firebase-firestore.js')]);
const app=initializeApp(cfg),auth=A.getAuth(app),db=F.getFirestore(app);
mountDedupe($('#dup-root'),{F,db});
const msg=(t,bad)=>{$('#msg').textContent=t;$('#msg').className=bad?'bad':'ok'};
const hash=s=>{let h=5381;for(let i=0;i<s.length;i++)h=(h*33^s.charCodeAt(i))>>>0;return h.toString(36)};
const TYPES={image:'Broken image',link:'Link problem',js:'Script error',promise:'Background error',firebase:'Database error'};
let rows=[],type='all',unsub=null;
A.onAuthStateChanged(auth,u=>{$('#login').hidden=!!u;$('#panel').hidden=!u;$('#who').textContent=u?u.email:'';if(unsub){unsub();unsub=null}rows=[];draw();
 if(u)unsub=F.onSnapshot(F.query(F.collection(db,'problems'),F.orderBy('t','desc'),F.limit(300)),s=>{rows=s.docs.map(d=>({id:d.id,...d.data()}));msg('');draw()},()=>msg('This account is not allowed to read the problem log. Sign in with the admin email.',1))});
$('#lf').onsubmit=async e=>{e.preventDefault();$('#lerr').textContent='';try{await A.signInWithEmailAndPassword(auth,$('#em').value.trim(),$('#pw').value)}catch(x){$('#lerr').textContent='Wrong email or password.'}};
$('#out').onclick=()=>A.signOut(auth);$('#q').oninput=draw;
const test=u=>new Promise(r=>{const i=new Image,t=setTimeout(()=>r(false),12000);i.onload=()=>{clearTimeout(t);r(true)};i.onerror=()=>{clearTimeout(t);r(false)};i.src=u});
function draw(){const c={all:rows.length};rows.forEach(r=>c[r.type]=(c[r.type]||0)+1);
 $('#flt').replaceChildren(...['all',...Object.keys(TYPES)].map(k=>el('button',{type:'button',textContent:(TYPES[k]||'All')+' ('+(c[k]||0)+')',onclick:()=>{type=k;draw()}})));
 [...$('#flt').children].forEach((b,i)=>b.setAttribute('aria-pressed',['all',...Object.keys(TYPES)][i]===type));
 const q=$('#q').value.toLowerCase(),l=rows.filter(r=>(type==='all'||r.type===type)&&(r.target+' '+r.msg+' '+r.page).toLowerCase().includes(q));
 $('#list').replaceChildren(...(l.length?l.map(row):[el('p',{textContent:rows.length?'Nothing matches.':'No problems recorded. 🎉'})]))}
function solve(r){const t=r.target||'',m=r.msg||'';let href='',text='';
 if(/^Duplicate link/.test(m)){href='#dup-root';text='Solve: remove duplicate (one image on one page only)'}
 else if(/^#c-/.test(t)){href='admin.html#p-'+t.slice(3);text='Solve: open this person in Admin and add images'}
 else if(/^https:\/\//i.test(t)&&(r.type==='image'||r.type==='link')){href='admin.html#fix-'+encodeURIComponent(t);text='Solve: open this image in Admin (change link or delete)'}
 else if(/^(.+?): \w+ link is not/.test(m)){href='admin.html#p-'+encodeURIComponent(RegExp.$1);text='Solve: fix this person link in Admin'}
 else if(/^https?:\/\//i.test(r.page||'')){href=r.page;text='Solve: open the page where this happened'}
 if(!href)return el('span');const a=el('a',{className:'go',href,textContent:text});if(href[0]!=='#'){a.target='_blank';a.rel='noopener'}return el('p',{},a)}
function row(r){const note=el('small');
 const fix=el('button',{type:'button',textContent:'Mark fixed',onclick:async()=>{if(!fix.dataset.s){fix.dataset.s=1;fix.textContent='Click again to remove';setTimeout(()=>{delete fix.dataset.s;fix.textContent='Mark fixed'},3000);return}
  try{await F.deleteDoc(F.doc(db,'problems',r.id))}catch(e){note.textContent=e.message}}});
 const chk=r.type==='image'?[el('button',{type:'button',textContent:'Re-check',onclick:async()=>{note.textContent='Checking…';note.textContent=await test(r.target)?'Works now. You can mark it fixed.':'Still broken.'}})]:[];
 const cp=el('button',{type:'button',textContent:'Copy',onclick:()=>navigator.clipboard.writeText([TYPES[r.type],r.target,r.msg,r.page].join('\n')).then(()=>note.textContent='Copied')});
 return el('div',{className:'prow'},el('h3',{textContent:(TYPES[r.type]||r.type)+' · '+new Date(r.t).toLocaleString()}),el('p',{textContent:r.msg||''}),
  el('p',{className:'tgt',textContent:r.target||'(no link)'}),el('small',{textContent:'Seen on: '+(r.page||'')+' · '+(r.ua||'')}),solve(r),el('div',{className:'ab'},...chk,cp,fix,note))}
$('#scan').onclick=async()=>{const b=$('#scan');b.disabled=true;try{
 const imgs=(await F.getDocs(F.collection(db,'images'))).docs.map(d=>d.data()),ppl=(await F.getDocs(F.collection(db,'people'))).docs.map(d=>d.data()),issues=[],q=[...imgs];let n=0;
 await Promise.all(Array.from({length:10},async()=>{while(q.length){const m=q.pop();msg(`Checking image ${++n} of ${imgs.length}…`);
  if(!/^https:\/\//i.test(m.url||'')){issues.push(['link',m.url||m.id,`"${m.title}": image link is missing or not https`]);continue}
  if(!await test(m.url))issues.push(['image',m.url,`"${m.title}": image does not load`]);
  if(!(m.cats||[]).length)issues.push(['link',m.url,`"${m.title}" has no category, so it has no person page`])}}));
 const seen={};imgs.forEach(m=>{if(seen[m.url])issues.push(['link',m.url,`Duplicate link: "${m.title}" and "${seen[m.url]}"`]);else seen[m.url]=m.title});
 ppl.forEach(p=>Object.entries(p.links||{}).forEach(([k,v])=>{if(!/^https:\/\//i.test(v))issues.push(['link',v,`${p.name}: ${k} link is not a valid https link`])}));
 await Promise.all(issues.map(([t,g,m])=>F.setDoc(F.doc(db,'problems',t+'_'+hash(t+'|'+g+'|'+m)),{type:t,target:String(g).slice(0,500),msg:m.slice(0,500),page:'Admin scan',ua:'Admin scan',t:Date.now()})));
 msg(`Scan finished: ${imgs.length} images checked, ${issues.length?issues.length+' problem(s) saved below.':'no problems found.'}`,!!issues.length)}catch(e){msg('Scan failed: '+e.message,1)}b.disabled=false};
