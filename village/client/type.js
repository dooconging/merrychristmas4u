// 글자 통일: 화면(캔버스)에 그리는 모든 글자도 프리텐다드 세미볼드(600), 자간 -2%.
// 간판·이름표·지도처럼 캔버스에 그리는 글자는 CSS가 닿지 않아서, 글꼴을 정할 때 여기서 한 번에 맞춰요.
const proto = CanvasRenderingContext2D.prototype;
const d = Object.getOwnPropertyDescriptor(proto, 'font');
if (d && !proto.__sobokType) {
  proto.__sobokType = true;
  Object.defineProperty(proto, 'font', {
    configurable: true,
    get() { return d.get.call(this); },
    set(v) {
      v = String(v);
      const emoji = /Emoji/.test(v) && !/Pretendard/.test(v);
      if (!emoji) v = v.replace(/^\s*(?:(?:normal|bold|bolder|lighter|\d{3})\s+)?/, '600 ');
      d.set.call(this, v);
      const m = /(\d+(?:\.\d+)?)px/.exec(v);
      if ('letterSpacing' in this) this.letterSpacing = emoji || !m ? '0px' : (-0.02 * m[1]).toFixed(2) + 'px';
    },
  });
}
