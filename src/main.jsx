import React,{useSyncExternalStore} from 'react';
import {createRoot} from 'react-dom/client';
import {createPortal,flushSync} from 'react-dom';
import {Button,Paragraph,TextButton,InterfaceProvider} from './ui-kit.jsx';
import {subscribe,getSnapshot} from './ui-state.js';

const portal=(id,content)=>createPortal(content,document.getElementById(id),id);
const Choice=({id,on,variant,children})=><Button id={id} size="xlarge" display="block" className={`choice choice-${variant}${on?' on':''}`} tabIndex={on?0:-1} aria-hidden={on?undefined:true}>{children}</Button>;
function Interface(){
 const ui=useSyncExternalStore(subscribe,getSnapshot);
 return <InterfaceProvider>
  {portal('line-slot',<Paragraph.Text as="p" id="line" typography="t4" fontWeight="bold" className={`line${ui.lineOn?' on':''}`}>{ui.line}</Paragraph.Text>)}
  {portal('cue-slot',<button id="cue" type="button" className={`cue${ui.cueOn?' on':''}`} tabIndex={ui.cueOn?0:-1}><Paragraph.Text as="span" typography="t3" fontWeight="bold" color="#fff4df">{ui.cue}</Paragraph.Text></button>)}
  {portal('reveal-slot',<TextButton as="button" id="reveal-accessible" size="medium" color="#fff4df" hidden={!ui.reveal} className="for-keyboard">메시지 바로 보기</TextButton>)}
  {portal('choices-card',<><Choice id="yes1" on={ui.yes1} variant="yes">당연하지! ♡</Choice><Choice id="no1" on={ui.no1} variant="no">싫은데?</Choice></>)}
  {portal('choices-scene',<><Choice id="yes2" on={ui.yes2} variant="yes">당연하지! ♡</Choice><Choice id="no2" on={ui.no2} variant="no">싫은데?</Choice></>)}
 </InterfaceProvider>;
}
flushSync(()=>createRoot(document.getElementById('tds-root')).render(<Interface/>));
import('./experience.js');
