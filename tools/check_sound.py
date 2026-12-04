from lib import *
SPY="""(()=>{window.__s=[];const o=AudioBufferSourceNode.prototype.start;AudioBufferSourceNode.prototype.start=function(...a){const d=this.buffer.duration;window.__s.push(this.loop&&d>20?'fire':this.loop?'rub':Math.abs(d-.13)<.002?'tap':d<.3?'click':d<1.2?'open':d<2.4?'win':'sad');return o.apply(this,a)};const st=AudioBufferSourceNode.prototype.stop;AudioBufferSourceNode.prototype.stop=function(...a){if(!this.loop&&this.buffer.duration>1.2)window.__s.push('stop');return st.apply(this,a)};const A=window.Audio;window.Audio=function(u){const a=new A(u);window.__b=a;return a};const G=BaseAudioContext.prototype.createGain;window.__g=[];BaseAudioContext.prototype.createGain=function(){const g=G.call(this);window.__g.push(g);return g};})()"""
R=[]
def ok(n,c,x=''):R.append(bool(c));print('PASS' if c else 'FAIL',n,x,flush=True)
with sync_playwright() as p:
    b=launch(p)
    for mob in(False,True):
        T='모바일 ' if mob else 'PC ';e=[];g=newpage(b,mob,e);g.add_init_script(SPY);g.goto(URL);phase(g,'idle');g.wait_for_timeout(800)
        take=lambda:g.evaluate("window.__s.splice(0)")
        ok(T+'누르기 전 조용함',g.evaluate("!window.__b&&!__s.length"))
        press=g.tap if mob else g.click
        press('#character');g.wait_for_timeout(600);ok(T+'포코요 누름 → 버튼음',(x:=take()).count('click')==1 and x.count('fire')==1 and len(x)==2,x);ok(T+'배경음 재생·반복',g.evaluate("__b&&!__b.paused&&__b.loop&&__b.currentTime>0&&__b.duration>87"))
        g.wait_for_timeout(2500);ok(T+'배경음 작게(0.3)',abs(g.evaluate("__g[1].gain.value")-.3)<.05,g.evaluate("__g[1].gain.value"));ok(T+'벽난로 소리 켜짐',abs(g.evaluate("__g[2].gain.value")-.27)<.07,g.evaluate("__g[2].gain.value"))
        phase(g,'offered');press('#held-card');g.wait_for_timeout(300);ok(T+'카드 받기 → 버튼음',take()==['click']);phase(g,'closed');g.wait_for_timeout(300)
        press('#cue');g.wait_for_timeout(300);x=take();ok(T+'열어봐 → 버튼음+펼침음',sorted(x)==['click','open'],x);phase(g,'open')
        drag(g,(.1,.2),(.9,.2));x=take();ok(T+'긁는 소리 유지',x[:1]==['rub'],x)
        scratch_all(g);g.wait_for_function("document.querySelector('#no1').classList.contains('on')");g.wait_for_timeout(400);take()
        press('#no1');g.wait_for_timeout(250);x=take();ok(T+'싫은데 → 버튼음+울음',sorted(x)==['click','rub','sad'],x)
        g.wait_for_timeout(700);ok(T+'울음 중 배경음 줄임',g.evaluate("__g[1].gain.value")<.16,round(g.evaluate("__g[1].gain.value"),2))
        g.wait_for_function("document.querySelector('#no2').classList.contains('on')");g.wait_for_timeout(800);x=take();ok(T+'시무룩 → 발 탁탁',1<=x.count('tap')<=2,x);press('#no2');g.wait_for_timeout(250);x=take();ok(T+'다시 싫은데 → 울음 안 겹침',x.count('sad')==1 and 'click' in x,x)
        g.wait_for_function("document.querySelector('#no2').classList.contains('on')");g.wait_for_timeout(200);take();press('#yes2');g.wait_for_timeout(250);x=take();ok(T+'당연하지 → 버튼음+환호, 울음 멈춤',x.count('win')==1 and 'click' in x and 'sad' not in x and x.count('stop')>=1,x)
        g.wait_for_timeout(4500);ok(T+'끝나면 배경음 복귀',abs(g.evaluate("__g[1].gain.value")-.3)<.03)
        take();press('#sound');g.wait_for_timeout(300);ok(T+'소리 끄기(벽난로 포함)',g.evaluate("__b.paused&&__g[0].gain.value<.01"));press('#leave');phase(g,'idle');press('#character');g.wait_for_timeout(300);ok(T+'꺼진 동안 무음',take()==[] and g.evaluate("__b.paused"))
        press('#sound');g.wait_for_timeout(400);ok(T+'소리 켜기',g.evaluate("!__b.paused&&__g[0].gain.value>.9"))
        ok(T+'오류 0건',not e,e);g.context.close()
    # 카드 면을 직접 눌러 열기, 파일 실패
    g=newpage(b);g.add_init_script(SPY);g.goto(URL);phase(g,'idle');g.click('#character');phase(g,'offered');g.click('#held-card');phase(g,'closed');g.wait_for_timeout(300);g.evaluate("__s.length=0");g.mouse.click(640,400);g.wait_for_timeout(300);ok('카드 면을 눌러 열기 → 펼침음',g.evaluate("__s")==['open']);g.context.close()
    g=newpage(b);g.route('**/assets/sound/**',lambda r:r.abort());g.goto(URL);phase(g,'idle');g.click('#character');phase(g,'offered');g.click('#held-card');phase(g,'closed');g.keyboard.press('Enter');phase(g,'open');g.keyboard.press('Enter');g.wait_for_function("document.querySelector('#no1').classList.contains('on')");g.click('#yes1');phase(g,'accepted');ok('소리 파일이 없어도 끝까지 진행',True)
print(sum(R),'/',len(R))
