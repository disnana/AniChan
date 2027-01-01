import {fetch as expoFetch} from 'expo/fetch';
import type {ApiFetcher} from './sync';
export const publicFetch:ApiFetcher=(url,init)=>expoFetch(url,{method:'GET',signal:init.signal,headers:init.headers,redirect:init.redirect,credentials:'omit'});
