export const CATALOG_PAGE_SIZE=24;
export function pageWindow(total:number,page:number,size=CATALOG_PAGE_SIZE){
 if(!Number.isSafeInteger(total)||total<0||!Number.isSafeInteger(size)||size<1)throw Error('Invalid page dimensions');
 const pages=Math.ceil(total/size);
 const index=pages?Math.min(pages-1,Math.max(0,Number.isSafeInteger(page)?page:0)):0;
 const start=index*size,end=Math.min(total,start+size);
 return {index,pages,start,end,previous:index>0,next:index+1<pages};
}
