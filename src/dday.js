// 크리스마스까지 남은 날. 보는 사람이 어느 나라에 있든 한국 시간(UTC+9) 날짜로 셉니다.
const KST=9*3600e3,DAY=864e5,XMAS=Date.UTC(2026,11,25);
export function daysLeft(now=Date.now()){return Math.round((XMAS-Math.floor((now+KST)/DAY)*DAY)/DAY);}
export function msToNextDay(now=Date.now()){return DAY-(now+KST)%DAY;}
// [윗줄, 큰 글자, 아랫줄]
export function ddayLines(n=daysLeft()){
  if(n>0)return['이제 크리스마스가',`D-${n}`,'남았어!'];
  if(n===0)return['오늘은','D-DAY','크리스마스야!'];
  return['','메리','크리스마스!'];
}
