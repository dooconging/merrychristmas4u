import React,{forwardRef} from 'react';

// Independent components for the public web. Typography sizes and button
// geometry follow the public TDS documentation; no restricted TDS runtime is
// bundled or patched. The installed package remains untouched in the user's home.
const typography={t1:[30,40],t2:[26,35],t3:[22,31],t4:[20,29],t5:[17,25.5],t6:[15,22.5],t7:[13,19.5]};
const weight={regular:400,medium:500,semibold:600,bold:700};
const Text=forwardRef(function Text({as:Tag='span',typography:token='t5',fontWeight='regular',color,style,className='',...props},ref){const [size,lineHeight]=typography[token];return <Tag ref={ref} className={`ui-text ${className}`} style={{fontSize:`${size/16}rem`,lineHeight:`${lineHeight/16}rem`,fontWeight:weight[fontWeight]||fontWeight,color,...style}} {...props}/>;});
export const Paragraph={Text};
export const Button=forwardRef(function Button({as:Tag='button',size='xlarge',display='inline',variant='fill',color='primary',className='',...props},ref){return <Tag ref={ref} type={Tag==='button'?'button':undefined} className={`ui-button ui-button-${size} ui-button-${display} ${className}`} {...props}/>;});
export const TextButton=forwardRef(function TextButton({as:Tag='button',size='medium',color,variant='clear',className='',style,...props},ref){return <Tag ref={ref} type={Tag==='button'?'button':undefined} className={`ui-text-button ${className}`} style={{color,...style}} {...props}/>;});
export function InterfaceProvider({children}){return children;}
