/* qf-bitrewards.js: scroll-reveal + nav icons. Safe: if it fails the page just stays static. */
(function(){
try{
  var de=document.documentElement;
  var reduce=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  /* nav icons (lucide-style, inline) */
  var I={how:'<path d="M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z"/><path d="M12 16v-4M12 8h.01"/>',pay:'<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 0 1 0 5"/>',faq:'<path d="M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"/>'};
  var map={'#how':'how','#payments':'pay','#faq':'faq'};
  document.querySelectorAll('#guest-nav a').forEach(function(a){
    var k=map[a.getAttribute('href')];
    if(k&&!a.querySelector('svg')){a.insertAdjacentHTML('afterbegin','<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+I[k]+'</svg>');}
  });
  if(reduce||!('IntersectionObserver' in window))return;
  var els=document.querySelectorAll('#guest-view section:not(.hero):not(#account) h2, #guest-view section .lead, .steps .card, #payments .mcards, .faq details');
  if(!els.length)return;
  de.classList.add('qf-js');
  var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('rv-in');io.unobserve(e.target);}})},{threshold:.12,rootMargin:'0px 0px -6% 0px'});
  els.forEach(function(el,i){el.classList.add('rv');el.style.transitionDelay=((i%3)*70)+'ms';io.observe(el);});
  setTimeout(function(){els.forEach(function(el){el.classList.add('rv-in')})},6000); /* safety: never leave content hidden */
}catch(e){}
})();
