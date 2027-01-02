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
