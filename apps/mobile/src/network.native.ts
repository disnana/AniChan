import {fetch as expoFetch} from 'expo/fetch';
import type {ApiFetcher} from './sync';
// Expo Fetch honors redirect:'error' natively; React Native's legacy fetch polyfill does not.
export const privateFetch:ApiFetcher=(url,init)=>expoFetch(url,{
  method:init.method,credentials:'omit',redirect:'error',signal:init.signal,
  headers:init.headers,body:init.body
});
