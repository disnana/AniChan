import React from 'react';
export default function Player({id}:{id:string}){
 if(!/^[\w-]{11}$/.test(id))return null;
 return <iframe title="公式PV" src={'https://www.youtube-nocookie.com/embed/'+id+'?playsinline=1&rel=0'} allow="encrypted-media; picture-in-picture; fullscreen" allowFullScreen style={{display:'block',width:'100%',aspectRatio:'16/9',border:0}}/>;
}
