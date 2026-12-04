from lib import *
import json,time
R=[]
def ok(n,c,x=''):R.append((n,bool(c),x));print('PASS' if c else 'FAIL',n,x,flush=True)
def alpha(g,u,v):return g.evaluate("([u,v])=>{const c=window.__card.debug.foil.material.map.image;return c.getContext('2d').getImageData(u*c.width|0,v*c.height|0,1,1).data[3]}",[u,v])
P=lambda g:g.evaluate("document.body.dataset.phase")
L=lambda g:g.inner_text('#line')
def line(g,t):g.wait_for_function("t=>{const e=document.querySelector('#line');return e.textContent===t&&e.classList.contains('on')}",arg=t,timeout=8000)
def toopen(g):
    g.goto(URL);phase(g,'idle');g.click('#character');phase(g,'offered');g.click('#held-card');phase(g,'closed');g.keyboard.press('Enter');phase(g,'open')
def card_pts(g):return g.evaluate("()=>{const d=window.__card.debug,o=[];d.scene.updateMatrixWorld();d.root.traverse(m=>{if(m.isMesh&&/core/.test(m.name)){m.geometry.computeBoundingBox();const b=m.geometry.boundingBox;for(const x of[b.min.x,b.max.x])for(const y of[b.min.y,b.max.y])for(const z of[b.min.z,b.max.z]){const v=b.min.clone().set(x,y,z).applyMatrix4(m.matrixWorld).project(d.camera);o.push([(v.x+1)/2*innerWidth,(1-v.y)/2*innerHeight])}}});return o}")
with sync_playwright() as p:
    b=launch(p)
    for mob in(False,True):
        T='모바일390' if mob else 'PC1280';errs=[];g=newpage(b,mob,errs);g.goto(URL);phase(g,'idle');g.wait_for_timeout(900)
        W,H=g.viewport_size['width'],g.viewport_size['height']
        ok(T+' 첫 문구',L(g)=='나를 눌러봐!');ok(T+' 가로 넘침 없음',g.evaluate("document.documentElement.scrollWidth<=innerWidth"))
        vis=g.evaluate("()=>[...document.querySelectorAll('main p,main h1,main span,main button')].filter(e=>e.offsetParent&&getComputedStyle(e).visibility!=='hidden'&&+getComputedStyle(e).opacity>0&&e.innerText.trim()).map(e=>e.innerText)")
        ok(T+' 지정 문구 외 글자 없음',vis==['나를 눌러봐!'],vis)
        g.evaluate("()=>{window.__ph=[];new MutationObserver(()=>window.__ph.push(document.body.dataset.phase)).observe(document.body,{attributes:true,attributeFilter:['data-phase']})}")
        t0=g.evaluate("performance.now()");g.evaluate("()=>{const c=document.querySelector('#character');for(let i=0;i<8;i++)c.click()}");ok(T+' 누르면 즉시 반응',P(g)=='greeting')
        line(g,'짠! 너한테 줄 게 있어!');ok(T+' 전달 문구',True);phase(g,'offered');g.wait_for_timeout(1500);ok(T+' 카드 내민 자세 유지',P(g)=='offered' and g.is_visible('#held-card'))
        g.evaluate("()=>{const h=document.querySelector('#held-card');for(let i=0;i<8;i++)h.click()}");t=time.time();phase(g,'closed');d=time.time()-t;ok(T+' 카드 확대 500~700ms',.5<=d<=.8,round(d,2))
        g.wait_for_timeout(350);ok(T+' 열어봐!',g.inner_text('#cue')=='열어봐!' and g.evaluate("document.querySelector('#cue').classList.contains('on')"))
        bd=g.evaluate("(()=>{const s=getComputedStyle(document.querySelector('dialog'),'::backdrop');return[s.backgroundColor,s.backdropFilter]})()");ok(T+' 딤 50~60%·블러 4~6px','0.58' in bd[0] and bd[1]=='blur(5px)',bd)
        pts=card_pts(g);cue=g.evaluate("(()=>{const r=document.querySelector('#cue').getBoundingClientRect();return[r.top,r.bottom]})()")
        ok(T+' 닫힌 카드 잘림·겹침 없음',min(q[0] for q in pts)>=0 and max(q[0] for q in pts)<=W and min(q[1] for q in pts)>=cue[1]-3 and max(q[1] for q in pts)<=H,[round(cue[1]),round(min(q[1] for q in pts))])
        mx=0
        for x,y in((2,2),(W-2,2),(2,H-2),(W-2,H-2),(W-2,H/2),(W/2,2)):
            g.mouse.move(x,y);g.wait_for_timeout(700);a=g.evaluate("Math.hypot(window.__card.debug.root.rotation.x,window.__card.debug.root.rotation.y)*180/Math.PI");mx=max(mx,a)
        ok(T+' 기울기 8도 이내',2<mx<=8,round(mx,2))
        g.mouse.move(W/2,H/2);g.wait_for_timeout(1500);r1=g.evaluate("[window.__card.debug.root.rotation.x,window.__card.debug.root.rotation.y]");g.wait_for_timeout(600);r2=g.evaluate("[window.__card.debug.root.rotation.x,window.__card.debug.root.rotation.y]");ok(T+' 가만히 두면 안정',max(abs(a-c) for a,c in zip(r1,r2))<.001)
        g.mouse.click(6,H-6);g.wait_for_timeout(100);ok(T+' 카드 밖을 누르면 안 열림',P(g)=='closed')
        x,y=uv(g,.5,.5);g.mouse.move(x-40,y);g.mouse.down();g.mouse.move(x+40,y+30,steps=6);g.mouse.up();g.wait_for_timeout(100);ok(T+' 끌기는 열기로 처리 안 함',P(g)=='closed')
        g.evaluate("()=>{const c=document.querySelector('#card3d'),r=innerWidth/2,o={clientX:r,clientY:innerHeight*.45,bubbles:true};for(let i=0;i<6;i++){c.dispatchEvent(new PointerEvent('pointerdown',o));c.dispatchEvent(new MouseEvent('click',o));}}")
        t=time.time();phase(g,'open');d=time.time()-t;ok(T+' 카드 열기 800~1000ms',.75<=d<=1.15,round(d,2))
        ok(T+' 연타해도 순서 유지',g.evaluate("window.__ph.join()")=='greeting,offering,offered,lifting,closed,opening,open',g.evaluate("window.__ph.join()"))
        g.wait_for_timeout(300);pts=card_pts(g);top=H-max(112,H*.15);ok(T+' 펼친 카드 잘림·버튼 겹침 없음',min(q[0] for q in pts)>=0 and max(q[0] for q in pts)<=W and min(q[1] for q in pts)>=0 and max(q[1] for q in pts)<=H-95,[round(min(q[0] for q in pts)),round(max(q[0] for q in pts))])
        cx=(min(q[0] for q in pts)+max(q[0] for q in pts))/2;ok(T+' 펼친 카드 가운데',abs(cx-W/2)<14,round(cx))
        g.mouse.click(*uv(g,.5,.5));g.wait_for_timeout(120);ok(T+' 한 번 눌러 공개 안 됨',not g.inner_text('#message-text'))
        drag(g,(.1,.25),(.9,.25));on=[alpha(g,u/10,.25) for u in range(1,10)];off=[alpha(g,u/10,.85) for u in range(1,10)];ok(T+' 지나간 줄만 지워짐',max(on)==0 and min(off)>200)
        g.mouse.move(*uv(g,.5,.8));g.mouse.down();ra=g.evaluate("window.__card.debug.root.rotation.y");g.mouse.move(*uv(g,.1,.1),steps=12);g.wait_for_timeout(200);rb=g.evaluate("window.__card.debug.root.rotation.y");g.mouse.up();ok(T+' 긁는 동안 기울기 멈춤',abs(ra-rb)<.002,round(abs(ra-rb),4))
        g.set_viewport_size({'width':844,'height':390} if mob else {'width':900,'height':700});g.wait_for_timeout(500);ok(T+' 크기 변경 후 진행 유지',max(alpha(g,u/10,.25) for u in range(1,10))==0)
        drag(g,(.6,.9),(.95,.9));ok(T+' 크기 변경 후 좌표 일치',alpha(g,.75,.9)==0 and alpha(g,.3,.9)>200);g.set_viewport_size({'width':W,'height':H});g.wait_for_timeout(500)
        at=0
        for k in range(10):
            v=.05+.1*k;drag(g,(.02,v),(.98,v),14)
            if g.inner_text('#message-text'):break
            at=g.evaluate("(()=>{const c=window.__card.debug.foil.material.map.image,d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0,t=0;for(let i=3;i<d.length;i+=148){t++;if(d[i]<80)n++}return n/t})()")
        ok(T+' 약 65%에서 공개',.45<at<=.66,round(at,2));ok(T+' 공개 문구',g.inner_text('#message-text')=='이번 크리스마스, 나랑 같이 보낼래?')
        ok(T+' 공개 전 버튼 없음',not g.is_visible('#yes1'));g.wait_for_function("document.querySelector('#yes1').classList.contains('on')");f=g.evaluate("window.__card.debug.foil.material.opacity");n=g.evaluate("document.querySelector('#no1').classList.contains('on')");ok(T+' 다 사라진 뒤 버튼 순차 등장',f<.05 and not n,round(f,3));g.wait_for_timeout(700)
        g.screenshot(path=f'shots/rv_{"m" if mob else "d"}.png');pos=lambda:g.evaluate("(()=>{const r=document.querySelector('#no2').getBoundingClientRect();return[r.left,r.top,r.width]})()")
        g.click('#no1');g.evaluate("document.querySelector('#no1').click();document.querySelector('#yes1').click()");phase(g,'sad');line(g,'다시 생각해봐줘 plz....');g.wait_for_function("document.querySelector('#no2').classList.contains('on')");g.wait_for_timeout(500);p0=pos();ok(T+' 거절 → 시무룩·문구·버튼',True)
        for _ in range(3):g.click('#no2');g.wait_for_timeout(150);g.wait_for_function("document.querySelector('#no2').classList.contains('on')");line(g,'다시 생각해봐줘 plz....');g.wait_for_timeout(450)
        ok(T+' 반복 거절 동일·버튼 자리 그대로',P(g)=='sad' and pos()==p0 and g.inner_text('#yes2')=='당연하지! ♡',p0)
        g.evaluate("for(let i=0;i<5;i++){document.querySelector('#yes2').click();document.querySelector('#no2').click()}");phase(g,'accepted');line(g,'그럼 25일에 만나! ♡');ok(T+' 거절 뒤 수락',True);g.wait_for_timeout(5200);ok(T+' 최종 문구 유지',L(g)=='그럼 25일에 만나! ♡' and P(g)=='accepted')
        ok(T+' 축하 효과 사라짐',g.evaluate("(()=>{const c=document.querySelector('#fx');return !c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(v=>v)})()"))
        ids=[]
        g.click('#leave');phase(g,'idle');ids.append(g.evaluate("document.body.dataset.idle"))
        g.click('#character');phase(g,'offered');g.click('#held-card');phase(g,'closed');g.keyboard.press('Escape');g.keyboard.press('Escape');phase(g,'offered');ok(T+' 닫으면 손으로 돌아감',g.evaluate("document.activeElement.id")=='held-card' and not g.evaluate("document.querySelector('dialog').open"))
        g.click('#held-card');g.wait_for_timeout(250);g.evaluate("for(let i=0;i<5;i++)document.querySelector('#close').click()");phase(g,'offered');g.wait_for_timeout(1800);ok(T+' 확대 중 닫기',P(g)=='offered')
        g.click('#held-card');phase(g,'closed');g.keyboard.press('Enter');g.wait_for_timeout(450);g.click('#close');phase(g,'offered');g.wait_for_timeout(1500);ok(T+' 여는 중 닫기',P(g)=='offered')
        g.click('#held-card');phase(g,'closed');g.wait_for_timeout(300);g.click('#cue');phase(g,'open');g.keyboard.press('Enter');g.wait_for_function("document.querySelector('#no1').classList.contains('on')");ok(T+' 키보드 Enter로 공개',g.evaluate("document.activeElement.id")=='yes1')
        g.click('#yes1');phase(g,'accepted');line(g,'그럼 25일에 만나! ♡');ok(T+' 바로 수락',True)
        g.wait_for_selector('#leave:not([hidden])')
        for _ in range(0):pass
        for _ in range(6):
            g.evaluate("document.querySelector('#leave').click()");g.reload();phase(g,'idle');ids.append(g.evaluate("document.body.dataset.idle"))
        ok(T+' 접속마다 다른 포즈',all(a!=c for a,c in zip(ids[1:],ids[2:])),ids)
        g.click('#sound');ok(T+' 소리 버튼',g.get_attribute('#sound','aria-pressed')=='false')
        ok(T+' 오류·경고 0건',not errs,errs);g.context.close()
    g=newpage(b);toopen(g);ok('눈이 카드 뒤',g.evaluate("!document.querySelector('dialog').contains(document.querySelector('#snow'))&&document.querySelector('dialog').matches(':modal')"));g.context.close()
    e=[];g=newpage(b,False,e,reduced_motion='reduce');g.goto(URL);phase(g,'idle');t=time.time();g.click('#character');phase(g,'offered');g.click('#held-card');phase(g,'closed');g.keyboard.press('Enter');phase(g,'open');d=time.time()-t;g.keyboard.press('Enter');g.wait_for_function("document.querySelector('#no1').classList.contains('on')");g.click('#no1');phase(g,'sad');g.wait_for_timeout(500);g.click('#yes2');phase(g,'accepted');ok('동작 줄이기 전체 흐름',d<3 and not e,[round(d,2),e]);g.context.close()
    g=newpage(b);g.route('**/pocoyo-frames.webp',lambda r:r.abort());g.goto(URL);phase(g,'error');ok('포코요 그림 실패 안내',g.is_visible('#retry'));g.context.close()
    g=newpage(b);g.route('**/cover-front.webp',lambda r:r.abort());g.goto(URL);phase(g,'idle');g.click('#character');phase(g,'offered');g.click('#held-card');phase(g,'open');g.wait_for_timeout(300);ok('카드 그림 실패 → 평면 카드',g.is_visible('#fallback'));g.context.close()
    g=newpage(b);toopen(g);g.evaluate("window.__card.debug.renderer.forceContextLoss()");g.wait_for_timeout(400);ok('3D 끊김 → 평면 카드',g.is_visible('#fallback'));g.focus('#scratch2d');g.keyboard.press('Enter');g.wait_for_function("document.querySelector('#no1').classList.contains('on')");g.click('#yes1');phase(g,'accepted');ok('3D 끊김 뒤에도 끝까지 진행',True);g.context.close();b.close()
    b=launch(p,['--disable-gpu','--disable-3d-apis'])
    for mob in(False,True):
        g=newpage(b,mob);g.goto(URL);phase(g,'idle');g.click('#character');phase(g,'offered');g.click('#held-card');phase(g,'open');g.wait_for_timeout(700);q=g.evaluate("(()=>{const r=document.querySelector('#scratch2d').getBoundingClientRect();return[r.left,r.top,r.width,r.height]})()")
        for k in range(9):
            y=q[1]+q[3]*(.06+.11*k);g.mouse.move(q[0]+5,y);g.mouse.down();g.mouse.move(q[0]+q[2]-5,y,steps=15);g.mouse.up()
            if k==0:g.screenshot(path=f'shots/fb_{"m" if mob else "d"}.png')
        ok('3D 없음: 평면 카드 긁기 '+('m' if mob else 'd'),g.inner_text('#message-text')!='')
json.dump(R,open('result.json','w'),ensure_ascii=False);print(sum(r[1] for r in R),'/',len(R))
