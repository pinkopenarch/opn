import {initializeApp,getApps} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {getFirestore,doc,getDoc} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
// Set an address to show a "Request removal" link. Left as-is, the link stays hidden.
const CONTACT_EMAIL="YOUR_CONTACT_EMAIL@example.com";
const root=document.querySelector("#profile"),cfg=window.FIREBASE_CONFIG;
const el=(t,p={},...c)=>{const n=document.createElement(t);Object.assign(n,p);n.append(...c);return n};
const safeUrl=u=>{try{const x=new URL(u);return x.protocol==="https:"?x.href:""}catch{return""}};
(async()=>{
 try{
  if(!cfg?.projectId)throw Error("Firebase is not configured.");
  const id=new URLSearchParams(location.search).get("id");
  if(!id||id.length>150)throw Error("Profile not found.");
  // Use the DEFAULT app by name (reporter.js makes a second app called "reporter").
  const app=getApps().find(a=>a.name==="[DEFAULT]")||initializeApp(cfg),db=getFirestore(app),snap=await getDoc(doc(db,"people",id));
  if(!snap.exists()||snap.data().verified!==true)throw Error("This profile is not published or has not been verified.");
  const p=snap.data();document.title=(p.name||"Person")+" | Pink Archive";
  const items=[el("span",{className:"verified",textContent:"Admin verified"}),el("h1",{textContent:p.name||"Person"})];
  if(p.intro)items.push(el("p",{textContent:p.intro}));
  if(p.summaryText)items.push(el("pre",{textContent:p.summaryText}));
  if(p.iafd&&safeUrl(p.iafd)){const a=el("a",{textContent:"View external profile"});a.href=safeUrl(p.iafd);a.target="_blank";a.rel="noopener noreferrer";items.push(el("p",{},a));}
  if(Array.isArray(p.sources)&&p.sources.length){items.push(el("h2",{textContent:"Sources"}));const box=el("div",{className:"sources"});for(const s of p.sources){const u=safeUrl(s&&s.url);if(!u)continue;const a=el("a",{textContent:s.title||u});a.href=u;a.target="_blank";a.rel="noopener noreferrer";box.append(a);}items.push(box);}
  items.push(el("p",{className:"muted",textContent:"Verified by the site administrator. External sources may change; check the original source for updates."}));
  if(!CONTACT_EMAIL.includes("YOUR_")){const a=el("a",{textContent:"Request correction or removal"});a.href="mailto:"+CONTACT_EMAIL+"?subject="+encodeURIComponent("Profile removal request: "+(p.name||id));items.push(el("p",{className:"muted"},a));}
  root.replaceChildren(...items);
 }catch(e){root.replaceChildren(el("h1",{textContent:"Profile unavailable"}),el("p",{textContent:e.message||"This profile is not public."}),el("a",{href:"index.html",textContent:"Return home"}));}
})();
