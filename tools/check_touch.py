from lib import *
OUT=[]
with sync_playwright() as p:
    b=launch(p)
    for w,h in((390,844),(360,640),(320,568),(430,932),(768,1024),(844,390),(1920,1080)):
        errs=[];c=b.new_context(viewport={'width':w,'height':h},device_scale_factor=1,is_mobile=w<900,has_touch=True);g=c.new_page();g.on('pageerror',lambda e:errs.append(str(e)));g.goto(URL);phase(g,'idle');g.wait_for_timeout(700);g.screenshot(path=f'shots/z{w}a.png')
        g.tap('#character');phase(g,'offered');g.wait_for_timeout(700);g.screenshot(path=f'shots/z{w}b.png');g.tap('#held-card');phase(g,'closed');g.wait_for_timeout(700);g.screenshot(path=f'shots/z{w}c.png')
        g.touchscreen.tap(w/2,h*.55);phase(g,'open');g.wait_for_timeout(300)
        s=c.new_cdp_session(g)
        def t(k,pt=None):s.send('Input.dispatchTouchEvent',{'type':k,'touchPoints':[{'x':pt[0],'y':pt[1]}] if pt else []})
        for k in range(10):
            v=.06+.095*k;t('touchStart',uv(g,.05,v))
            for i in range(1,16):t('touchMove',uv(g,.05+.9*i/15,v))
            if k==2:g.screenshot(path=f'shots/z{w}d.png')
            t('touchEnd');g.wait_for_timeout(50)
            if g.inner_text('#message-text'):break
        g.wait_for_function("document.querySelector('#no1').classList.contains('on')");g.wait_for_timeout(700);g.screenshot(path=f'shots/z{w}e.png')
        bt=g.evaluate("['#yes1','#no1'].map(q=>{const r=document.querySelector(q).getBoundingClientRect();return[r.left,r.top,r.right,r.bottom].map(Math.round)})")
        inside=all(x[0]>=0 and x[2]<=w and x[3]<=h and x[3]-x[1]>=44 for x in bt)
        g.tap('#no1');phase(g,'sad');g.wait_for_function("document.querySelector('#no2').classList.contains('on')");g.wait_for_timeout(700);g.screenshot(path=f'shots/z{w}f.png')
        g.tap('#yes2');phase(g,'accepted');g.wait_for_timeout(1300);g.screenshot(path=f'shots/z{w}g.png');g.wait_for_timeout(2500);g.screenshot(path=f'shots/z{w}h.png')
        good=inside and not errs and g.evaluate("scrollY")==0 and g.evaluate("document.documentElement.scrollWidth<=innerWidth");OUT.append((w,h,good));print(w,h,'PASS' if good else 'FAIL',bt,errs);c.close()
import json;json.dump(OUT,open('touch.json','w'))
