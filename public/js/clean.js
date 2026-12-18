// Shared safe-HTML cleaner: keeps only simple article tags and https links. Used by the site and the admin editor.
(function(){
 const OK=/^(H2|H3|H4|P|BR|B|STRONG|I|EM|U|UL|OL|LI|BLOCKQUOTE|A|HR|FIGURE|FIGCAPTION|IMG)$/,DROP=/^(SCRIPT|STYLE|IFRAME|OBJECT|EMBED|NOSCRIPT|TEMPLATE)$/,MAP={DIV:'P'};
 function walk(n,out){n.childNodes.forEach(c=>{
  if(c.nodeType===3){out.append(c.cloneNode())}
  else if(c.nodeType===1){const tn=MAP[c.tagName]||c.tagName;
   if(tn==='IMG'&&!/^https:\/\//i.test(c.getAttribute('src')||''))return;
   if(OK.test(tn)){const e=document.createElement(tn);
    if(tn==='IMG'){e.src=c.getAttribute('src');e.alt=c.getAttribute('alt')||'';e.loading='lazy'}
    if(tn==='A'){const u=c.getAttribute('href')||'';if(!/^https:\/\//i.test(u)){walk(c,out);return}e.href=u;e.target='_blank';e.rel='noopener noreferrer'}
    walk(c,e);out.append(e)}
   else if(!DROP.test(tn))walk(c,out)}})}
 window.cleanHTML=function(html){const t=document.createElement('template');t.innerHTML=html||'';const f=document.createDocumentFragment();walk(t.content,f);return f};
})();
// Removes the old placeholder text that may still be saved in the database.
window.noSample=s=>(s||'').replace(/\(?(?:\s|&nbsp;)*Sample(?:\s|&nbsp;)+paragraph(?:\s|&nbsp;)+about(?:\s|&nbsp;)+this(?:\s|&nbsp;)+person(?:\s|&nbsp;)*\.?(?:\s|&nbsp;)*\)?/gi,'').trim();
// Turns old country codes (e.g. UK) into the current ones (GB) so the flag image exists.
window.countryCode=c=>{c=(c||'').toUpperCase();return/^[A-Z]{2}$/.test(c)?new Intl.Locale('und-'+c).region:''};
