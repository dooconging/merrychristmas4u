import glob,os,sys
from playwright.sync_api import sync_playwright
EXE=glob.glob(os.path.expanduser('~/Library/Caches/ms-playwright/chromium-1248/chrome-mac-arm64/*.app/Contents/MacOS/*'))[0]
SP=os.path.dirname(os.path.abspath(__file__))
URL=os.environ.get('URL','http://127.0.0.1:4174/?debug')
def launch(p,extra=[]):return p.chromium.launch(executable_path=EXE,headless=True,args=['--headless=new','--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']+extra)
def newpage(b,mobile=False,errs=None,**k):
    c=b.new_context(viewport={'width':390,'height':844},device_scale_factor=2,is_mobile=True,has_touch=True,**k) if mobile else b.new_context(viewport={'width':1280,'height':800},**k)
    g=c.new_page()
    if errs is not None:
        g.on('console',lambda m:errs.append((m.type,m.text)) if m.type in('error','warning') else None);g.on('pageerror',lambda e:errs.append(('pageerror',str(e))));g.on('requestfailed',lambda r:errs.append(('failed',r.url,r.failure)) if 'ERR_ABORTED' not in str(r.failure) else None)
    return g
def phase(g,n,t=20000):g.wait_for_function(f"document.body.dataset.phase=='{n}'",timeout=t)
def uv(g,u,v):return g.evaluate("([u,v])=>window.__card.debug.uvToScreen(u,v)",[u,v])
def setidle(g,n):
    for _ in range(40):
        if g.evaluate("document.body.dataset.idle")==n:return
        g.reload();phase(g,'idle')
def drag(g,a,b,n=25):
    g.mouse.move(*uv(g,*a));g.mouse.down()
    for i in range(1,n+1):
        t=i/n;g.mouse.move(*uv(g,a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t))
    g.mouse.up();g.wait_for_timeout(40)
def scratch_all(g):
    for k in range(8):
        v=.06+.125*k;drag(g,(.03,v),(.97,v),16)
        if g.inner_text('#message-text'):return k
