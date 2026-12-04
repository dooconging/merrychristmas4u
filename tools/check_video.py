from lib import *
import base64,io,numpy as np,imageio.v2 as iio
from PIL import Image
OUT=sys.argv[1]
with sync_playwright() as p:
    for mob in(False,True):
        T='모바일' if mob else 'PC';b=launch(p);g=newpage(b,mob);g.goto(URL);phase(g,'idle');setidle(g,'doze' if mob else 'lie')
        W,H=g.viewport_size['width'],g.viewport_size['height'];fr=[];s=g.context.new_cdp_session(g)
        def on(e):
            fr.append((e['metadata']['timestamp'],e['data']));s.send('Page.screencastFrameAck',{'sessionId':e['sessionId']})
        s.on('Page.screencastFrame',on);s.send('Page.startScreencast',{'format':'jpeg','quality':88,'maxWidth':1280,'maxHeight':844,'everyNthFrame':1})
        marks=[]
        def mark(n):marks.append((n,fr[-1][0]))
        g.wait_for_timeout(2600);mark('1_대기');g.click('#character');phase(g,'offered');g.wait_for_timeout(1300);mark('2_카드건네기')
        g.click('#held-card');phase(g,'closed');g.wait_for_timeout(300)
        for x in(.35,.65,.5):g.mouse.move(W*x,H*.45,steps=14);g.wait_for_timeout(350)
        mark('3_카드확대');g.mouse.click(W*.5,H*.5);phase(g,'open');g.wait_for_timeout(700);mark('4_카드열림')
        g.mouse.move(*uv(g,.06,.1));g.mouse.down();k=0;done=False
        while not done and k<320:
            row=k/30;i=min(int(row),9);f=row-int(row);u=.05+.9*(f if i%2==0 else 1-f);g.mouse.move(*uv(g,u,min(.97,.08+.12*i)));g.wait_for_timeout(14);k+=1;done=g.inner_text('#message-text')!=''
            if k==100:mark('5_긁는중')
        g.mouse.up();g.wait_for_function("document.querySelector('#no1').classList.contains('on')");g.wait_for_timeout(1300);mark('6_메시지')
        g.click('#no1');phase(g,'sad');g.wait_for_function("document.querySelector('#no2').classList.contains('on')");g.wait_for_timeout(1300);mark('7_거절');g.click('#no2');g.wait_for_timeout(500);g.wait_for_function("document.querySelector('#no2').classList.contains('on')");g.wait_for_timeout(1300)
        g.click('#yes2');phase(g,'accepted');g.wait_for_timeout(1500);mark('8_수락');g.wait_for_timeout(2700);s.send('Page.stopScreencast');g.wait_for_timeout(200)
        t0=fr[0][0];n=int((fr[-1][0]-t0)*30);j=0;w=iio.get_writer(f'{OUT}/동작영상_{T}.mp4',fps=30,quality=8,macro_block_size=2)
        for k in range(n):
            while j+1<len(fr) and fr[j+1][0]-t0<=k/30:j+=1
            im=np.array(Image.open(io.BytesIO(base64.b64decode(fr[j][1]))).convert('RGB'));w.append_data(im[:im.shape[0]//2*2,:im.shape[1]//2*2])
        w.close()
        for nme,t in marks:
            f=[x for x in fr if x[0]<=t][-1];open(f'{OUT}/{T}_{nme}.jpg','wb').write(base64.b64decode(f[1]))
        print(T,len(fr),'frames',round(n/30,1),'s',round(len(fr)/(n/30),1),'fps');b.close()
