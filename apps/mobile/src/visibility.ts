import type {Snapshot} from './model.ts';

const normalize = (text:string) => text.normalize('NFKC').trim().toLowerCase();
const isNsfw = (tag:string) => /^#?nsfw$/.test(normalize(tag));
const hasTag = (text:string) => normalize(text).split(/[\s,、・/|;]+/).some(isNsfw);

// A read-only projection. Backups, sync and edits always use the complete snapshot.
export function visibleSnapshot(snapshot:Snapshot, hideNsfw:boolean):Snapshot {
  if (!hideNsfw) return snapshot;
  const {collection} = snapshot;
  const keys = new Set<string>();
  const titles = new Set<string>();
  const works = snapshot.works.filter(work => {
    if (!hasTag(work.genre) && !hasTag(work.tags ?? '') &&
        !(Array.isArray(collection.assignments[work.key]) && collection.assignments[work.key].some(isNsfw))) return true;
    keys.add(work.key);
    titles.add(normalize(work.title));
    return false;
  });
  if (!keys.size) return snapshot;
  const history = collection.history.filter(entry =>
    entry.workKey ? !keys.has(entry.workKey) : !titles.has(normalize(entry.title)));
  return {...snapshot, works, collection:{...collection, history}};
}

export const LATER='気になる';
export const HIDDEN='興味なし';
export const customCategories=(names:string[])=>names.filter(n=>n!==LATER&&n!==HIDDEN);

// Filter NSFW first, including on the list used to restore individually hidden titles.
export function splitCatalog(snapshot:Snapshot, hideNsfw:boolean, enableHidden=true){
  const allowed=visibleSnapshot(snapshot,hideNsfw);
  const hidden=enableHidden?allowed.works.filter(w=>{
    const assigned=allowed.collection.assignments[w.key];
    return Array.isArray(assigned)&&assigned.includes(HIDDEN);
  }):[];
  if(!hidden.length)return {visible:allowed,hidden};
  const keys=new Set(hidden.map(w=>w.key));
  const titles=new Set(hidden.map(w=>normalize(w.title)));
  const history=allowed.collection.history.filter(h=>h.workKey?!keys.has(h.workKey):!titles.has(normalize(h.title)));
  return {hidden,visible:{...allowed,works:allowed.works.filter(w=>!keys.has(w.key)),collection:{...allowed.collection,history}}};
}
