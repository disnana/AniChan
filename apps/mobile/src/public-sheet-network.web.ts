import type {ApiFetcher} from './sync';
export const publicFetch:ApiFetcher=(url,init)=>fetch(url,{...init,credentials:'omit',cache:'no-store'});
