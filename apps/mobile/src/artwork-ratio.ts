export function intrinsicArtworkRatio(width:number,height:number):number|undefined {
 if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)return undefined;
 return Math.max(.25,Math.min(4,width/height));
}
export function ratioClass(ratio:number):'portrait'|'square'|'landscape'{
 return ratio<.85?'portrait':ratio>1.18?'landscape':'square';
}
const intrinsicCache=new Map<string,number>();
const MAX_CACHED=512;
export function rememberedRatio(src:string){return intrinsicCache.get(src)}
export function rememberRatio(src:string,width:number,height:number){
 const value=intrinsicArtworkRatio(width,height);if(value===undefined||!src)return undefined;
 intrinsicCache.delete(src);intrinsicCache.set(src,value);
 while(intrinsicCache.size>MAX_CACHED)intrinsicCache.delete(intrinsicCache.keys().next().value!);
 return value;
}
