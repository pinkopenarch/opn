// Turns AI-made JSON into blog posts. Text is added as text, then passed through cleanHTML.
export const PROMPT=`Read the attached PDF. It can contain one or more blog posts. Convert it to JSON.

Rules:
- Copy the full text exactly, in the same language. Do not summarise, shorten, translate or rewrite.
- Each blog post is a separate item.
- Remove page numbers and repeated page headers or footers. Join lines that the PDF broke in the middle of a sentence.
- date must be YYYY-MM-DD. If the PDF has no date or author, use "".
- Do not invent image links. Images will be added later.
- If the reply would be too long, stop after a complete post and tell me which posts are left.
- Give the result as a downloadable .json file (or one code block) in this shape:

{"posts":[{"title":"","author":"","date":"","content":[
 {"type":"heading","text":""},
 {"type":"subheading","text":""},
 {"type":"paragraph","text":""},
 {"type":"list","items":["",""]},
 {"type":"numbered","items":["",""]},
 {"type":"quote","text":""}
]}]}`;

const TAG={heading:'h2',subheading:'h3',paragraph:'p',quote:'blockquote',list:'ul',numbered:'ol'};
const node=(t,text)=>{const e=document.createElement(t);String(text??'').split('\n').forEach((l,i)=>{if(i)e.append(document.createElement('br'));e.append(l)});return e};

function readJSON(text){
 const s=text.replace(/^\uFEFF/,'').trim();
 try{return JSON.parse(s)}catch(e){
  // AI replies often wrap the JSON in ``` fences or a sentence.
  const a=s.search(/[\[{]/),b=Math.max(s.lastIndexOf(']'),s.lastIndexOf('}'));
  if(a<0||b<a)throw e;return JSON.parse(s.slice(a,b+1))}}

function bodyOf(p){
 const box=document.createElement('div'),src=p.content??p.body??p.text;
 if(Array.isArray(src))for(const b of src){
  if(typeof b==='string'){box.append(node('p',b));continue}
  if(!b)continue;
  if(b.type==='image'){if(/^https:\/\//i.test(b.url||'')){const f=document.createElement('figure'),i=document.createElement('img');i.setAttribute('src',b.url);i.alt=b.caption||'';f.append(i);if(b.caption)f.append(node('figcaption',b.caption));box.append(f)}continue}
  const t=TAG[b.type]||'p';
  if(t==='ul'||t==='ol'){const l=document.createElement(t);(b.items||[]).forEach(x=>l.append(node('li',x)));box.append(l)}
  else if(b.text)box.append(node(t,b.text))}
 else if(typeof src==='string'){
  if(/<(p|h[2-4]|ul|ol|br|figure)\b/i.test(src))box.innerHTML='',box.append(window.cleanHTML(src));
  else src.split(/\n\s*\n/).filter(x=>x.trim()).forEach(x=>box.append(node('p',x.trim())))}
 const out=document.createElement('div');out.append(window.cleanHTML(box.innerHTML));return out}

const goodDate=d=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&!isNaN(Date.parse(d))&&new Date(d).toISOString().startsWith(d);

export function parsePosts(text){
 const j=readJSON(text),l=Array.isArray(j)?j:Array.isArray(j.posts)?j.posts:[j],posts=[],errors=[];
 l.forEach((p,i)=>{
  const title=String(p?.title??'').trim(),body=p?bodyOf(p):null;
  if(!title||!body.textContent.trim())return errors.push('Post '+(i+1)+': title or text is missing.');
  if(new Blob([body.innerHTML]).size>900000)return errors.push('"'+title+'" is too long. Split it into two posts.');
  const date=String(p.date??'').trim();
  posts.push({title,author:String(p.author??'').trim(),date:goodDate(date)?date:new Date().toLocaleDateString('en-CA'),body:body.innerHTML,words:body.textContent.split(/\s+/).filter(Boolean).length})});
 return{posts,errors}}
