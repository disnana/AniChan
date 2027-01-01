import type {ApiFetcher} from './sync';
export const privateFetch:ApiFetcher=(url,init)=>fetch(url,{...init,credentials:'omit',redirect:'error',cache:'no-store'});
