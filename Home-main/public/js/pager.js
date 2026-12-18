// Shared pager: "1 2 … 169 Next →". Returns an array of nodes for a <nav class="pager">.
// homeHash is the hash that means "page 1" (gallery: "all", blog: "").
(function(){
 window.buildPager=function(cur,total,homeHash){
  if(total<=1)return[];
  const out=[],href=n=>'#'+(n===1?(homeHash||''):'page-'+n);
  const link=(n,text,cls)=>{const a=document.createElement('a');a.href=href(n);a.textContent=text;if(cls)a.className=cls;
   // Same hash as now (e.g. after a search reset): hashchange would not fire, so fire it ourselves.
   a.onclick=e=>{if(location.hash===(href(n)==='#'?'':href(n))){e.preventDefault();dispatchEvent(new HashChangeEvent('hashchange'))}};return a};
  if(cur>1)out.push(link(cur-1,'← Prev','pg-nav'));
  let last=0;
  for(let n=1;n<=total;n++){
   if(!(n<=1||n>=total||Math.abs(n-cur)<=1))continue;
   if(n-last>1){const s=document.createElement('span');s.textContent='…';s.className='pg-gap';out.push(s)}
   if(n===cur){const b=document.createElement('b');b.textContent=n;b.setAttribute('aria-current','page');out.push(b)}
   else out.push(link(n,String(n)));
   last=n}
  if(cur<total)out.push(link(cur+1,'Next →','pg-nav'));
  return out};
})();
