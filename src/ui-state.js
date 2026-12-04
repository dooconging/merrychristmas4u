import { flushSync } from 'react-dom';
let value={line:'',lineOn:false,cue:'열어봐!',cueOn:false,reveal:false,yes1:false,no1:false,yes2:false,no2:false};
const listeners=new Set();
export const subscribe=listener=>{listeners.add(listener);return()=>listeners.delete(listener);};
export const getSnapshot=()=>value;
export function updateUI(patch){value={...value,...patch};flushSync(()=>listeners.forEach(listener=>listener()));}
