# SDF 장면(GLSL)을 경로 추적으로 그려 투명 PNG로 저장합니다. 사용: render.py 장면.glsl 출력접두사 폭 높이 프레임수 샘플수 [프레임목록]
import sys,os,base64,glob,json
from playwright.sync_api import sync_playwright
EXE=glob.glob(os.path.expanduser('~/Library/Caches/ms-playwright/chromium-*/chrome-mac-arm64/*.app/Contents/MacOS/*'))[0]
D=os.path.dirname(os.path.abspath(__file__))
scene,out,W,H,N,SPP=sys.argv[1],sys.argv[2],*map(int,sys.argv[3:7])
which=[int(x) for x in sys.argv[7].split(',')] if len(sys.argv)>7 else range(N)
VIEW=[float(x) for x in os.environ['VIEW'].split(',')] if 'VIEW' in os.environ else None
frag=open(f'{D}/pt.glsl').read().replace('//SCENE',open(scene).read().replace('#lie',open(f'{D}/lie_body.glsl').read()).replace('#fireplace',open(f'{D}/fireplace.glsl').read()).replace('#shelf',open(f'{D}/shelf_common.glsl').read()).replace('#include',open(f'{D}/room_common.glsl').read()))
JS='''async([frag,W,H,f,N,SPP,VIEW])=>{
 if(!window.G){const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('webgl2',{alpha:true,premultipliedAlpha:false,preserveDrawingBuffer:true});
  g.getExtension('EXT_color_buffer_float');g.getExtension('EXT_float_blend');
  const mk=fs=>{const p=g.createProgram();for(const[t,s]of[[g.VERTEX_SHADER,'#version 300 es\\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}'],[g.FRAGMENT_SHADER,fs]]){const h=g.createShader(t);g.shaderSource(h,s);g.compileShader(h);if(!g.getShaderParameter(h,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(h));g.attachShader(p,h);}g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p));return p;};
  const P=mk(frag),Q=mk(`#version 300 es
precision highp float;uniform sampler2D t;out vec4 o;vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec4 a=texelFetch(t,ivec2(gl_FragCoord.xy),0);float n=texelFetch(t,ivec2(0),0).w;vec4 d=texelFetch(t,ivec2(gl_FragCoord.xy),0);float al=a.w/float(${SPP});vec3 c=al>0.?a.rgb/a.w:vec3(0);c=aces(c*1.0);o=vec4(pow(c,vec3(1./2.2)),al);}`);
  const tx=g.createTexture();g.bindTexture(g.TEXTURE_2D,tx);g.texStorage2D(g.TEXTURE_2D,1,g.RGBA32F,W,H);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.NEAREST);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.NEAREST);const fb=g.createFramebuffer();g.bindFramebuffer(g.FRAMEBUFFER,fb);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,tx,0);g.bindVertexArray(g.createVertexArray());
  window.G={g,c,P,Q,fb,tx};}
 const{g,c,P,Q,fb}=G;g.bindFramebuffer(g.FRAMEBUFFER,fb);g.viewport(0,0,W,H);g.disable(g.SCISSOR_TEST);g.clearColor(0,0,0,0);g.clear(g.COLOR_BUFFER_BIT);g.useProgram(P);g.enable(g.BLEND);g.blendFunc(g.ONE,g.ONE);g.enable(g.SCISSOR_TEST);
 const U=n=>g.getUniformLocation(P,n);g.uniform2f(U('R'),W,H);g.uniform1f(U('T'),f/N);if(VIEW)g.uniform4f(U('VIEW'),...VIEW);const T=200,px=new Float32Array(4);
 for(let s=0;s<SPP;s++){g.uniform1i(U('S'),s);for(let y=0;y<H;y+=T)for(let x=0;x<W;x+=T){g.scissor(x,y,T,T);g.drawArrays(g.TRIANGLES,0,3);}g.readPixels(0,0,1,1,g.RGBA,g.FLOAT,px);}
 g.disable(g.BLEND);g.disable(g.SCISSOR_TEST);g.bindFramebuffer(g.FRAMEBUFFER,null);g.useProgram(Q);g.drawArrays(g.TRIANGLES,0,3);return c.toDataURL('image/png').split(',')[1];}'''
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=EXE,headless=True,args=['--headless=new','--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist'])
    g=b.new_page();g.set_default_timeout(0)
    for f in which:
        d=g.evaluate(JS,[frag,W,H,f,N,SPP,VIEW]);open(f'{out}{f:02d}.png','wb').write(base64.b64decode(d))
