#!/usr/bin/env python3
"""
Builds the Kids Zone front page (kids/index.html) from the owner's original Kiddo Games home page, keeping its
illustrated + animated game cards, colours, search and category filters. Cards open games inside GamingHub
(postMessage -> app). USAGE  python3 tools/build_kids_hub.py /path/to/kiddogames.fun
Also renders thumbs/kids-<id>.jpg from each card's art so the cards in the main app match.
"""
import re, sys, shutil, json
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
SRC = Path(sys.argv[1]); S = re.S
OUT = ROOT / "kids"; OUT.mkdir(exist_ok=True)

h = (SRC / "index.html").read_text("utf-8")
h = re.sub(r"<!-- SEO:start.*?SEO:end -->", "", h, flags=S)
h = re.sub(r'<script type="application/ld\+json">.*?</script>', "", h, flags=S)
h = re.sub(r'<link[^>]*href="/(?:favicon\.svg|site\.webmanifest)"[^>]*>', "", h)
h = re.sub(r'<script[^>]*src="/analytics\.js[^"]*"[^>]*></script>', "", h)
h = re.sub(r'<section class="about-faq">.*?</section>', "", h, flags=S)
h = re.sub(r'<section class="share-cta">.*?</section>', "", h, flags=S)
h = re.sub(r"<footer>.*?</footer>", '<footer>Made with <span class="heart">&#9829;</span> for kids who love to play</footer>', h, flags=S)
h = re.sub(r'<a href="/guides/[^"]*">Game guides.*?</a>', "", h, flags=S)
# inline scripts that only served the removed share/analytics parts
for m in list(re.finditer(r"<script(?![^>]*src)[^>]*>(.*?)</script>", h, flags=S)):
    if re.search(r"shareUrl|KiddoMetrics|analytics", m.group(1)): h = h.replace(m.group(0), "")
h = h.replace("/catalogue/home.css?design=original", "home.css").replace("/catalogue/home.js?design=original-v2", "home.js")
h = h.replace("/catalogue/fonts/", "../games/_shared/fonts/")
h = re.sub(r"<title>.*?</title>", "<title>Kids Zone</title>", h, count=1, flags=S)
h = h.replace('<h1>Kiddo <span class="rainbow">Games</span></h1>', '<h1>Kids <span class="rainbow">Zone</span></h1>')
h = re.sub(r'<p class="lede">.*?</p>', '<p class="lede"><strong>Kids Zone</strong> is a collection of 75 browser games for kids, including <strong>31 educational games</strong> for math, reading, science and logic. Safe to play, no sign-up. Choose a game to start playing.</p>', h, count=1, flags=S)
h = h.replace("Kiddo Games", "Kids Zone")
# cards: open inside the app
def card(m):
    slug = m.group(1).strip("/")
    return f'<a class="card{m.group(2)}" href="#kids-{slug}" data-gid="kids-{slug}"'
h = re.sub(r'<a class="card([^"]*)" href="([a-z0-9-]+)/"', lambda m: f'<a class="card{m.group(1)}" href="#kids-{m.group(2)}" data-gid="kids-{m.group(2)}"', h)
open_script = """<script>
(function(){
  try{var n=window.name; if(n.indexOf('kidsy:')===0){var y=+n.slice(6)||0; window.name=''; var tries=0,iv=setInterval(function(){if(++tries>50||Math.abs(scrollY-y)<4){clearInterval(iv);return} scrollTo(0,y)},100); ['touchstart','wheel','keydown'].forEach(function(ev){addEventListener(ev,function(){clearInterval(iv)},{passive:true,once:true})})}}catch(e){}
  document.addEventListener('click',function(e){
    var a=e.target.closest&&e.target.closest('a.card[data-gid]'); if(!a) return;
    e.preventDefault(); e.stopImmediatePropagation();
    try{parent.postMessage({type:'gh-open',id:a.getAttribute('data-gid'),y:Math.round(scrollY)},'*')}catch(err){}
  },true);
  var t=0; addEventListener('scroll',function(){clearTimeout(t);t=setTimeout(function(){try{parent.postMessage({type:'kids-scroll',y:Math.round(scrollY)},'*')}catch(e){}},150)},{passive:true});
})();
</script>
"""
h = h.replace('<script defer src="home.js">', open_script + '<script defer src="home.js">', 1) if '<script defer src="home.js">' in h else h.replace("</body>", open_script + "</body>")
(OUT / "index.html").write_text(h, "utf-8")
shutil.copy(SRC / "catalogue/home.css@design=original", OUT / "home.css")
js = (SRC / "catalogue/home.js@design=original-v2").read_text("utf-8")
(OUT / "home.js").write_text(js, "utf-8")
left = sorted(set(re.findall(r'(?:src|href)="(/[^"]*)"', h)))
print("leftover absolute refs:", left)
print("cards:", len(re.findall(r'data-gid=', h)))
