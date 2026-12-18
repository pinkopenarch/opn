// Silently reports site problems (broken images, script errors, database errors) to Firestore "problems". Only the admin can read them.
(()=>{const cfg=window.FIREBASE_CONFIG;if(!cfg||!cfg.projectId)return;
 const V='https://www.gstatic.com/firebasejs/10.12.2/',seen=new Set();let dbp;
 const getDb=()=>dbp||(dbp=Promise.all([import(V+'firebase-app.js'),import(V+'firebase-firestore.js')]).then(([a,f])=>({f,db:f.getFirestore(a.initializeApp(cfg,'reporter'))})));
 const hash=s=>{let h=5381;for(let i=0;i<s.length;i++)h=(h*33^s.charCodeAt(i))>>>0;return h.toString(36)};
 function report(type,target,msg){try{target=String(target||'').slice(0,500);msg=String(msg||'').slice(0,500);const k=type+'|'+target+'|'+msg;if(seen.has(k)||seen.size>=30)return;seen.add(k);
  getDb().then(({f,db})=>f.setDoc(f.doc(db,'problems',type+'_'+hash(k)),{type,target,msg,page:location.href.slice(0,300),ua:navigator.userAgent.slice(0,200),t:Date.now()})).catch(()=>{})}catch(e){}}
 window.reportProblem=report;
 addEventListener('error',e=>{const n=e.target;if(n&&n!==window&&n.tagName){if(n.tagName==='IMG'){if(n.dataset.px==='1')return;report('image',n.currentSrc||n.src,'Image failed to load')}else if(/^(SCRIPT|LINK)$/.test(n.tagName))report('js',n.src||n.href,'File failed to load')}else report('js',(e.filename||'')+':'+e.lineno,e.message)},true);
 addEventListener('unhandledrejection',e=>report('promise','',(e.reason&&e.reason.message)||e.reason));
})();
