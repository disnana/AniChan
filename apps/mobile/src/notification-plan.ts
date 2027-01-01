import type {Snapshot, Work} from './model.ts';

export const MAX_ANI_NOTIFICATIONS = 50;
export const IOS_PENDING_LIMIT = 64;
export const NOTIFICATION_OWNER = 'anichan.reminder.v1';
const PREFIX = NOTIFICATION_OWNER + ':';
const DAY = 86_400_000;
const REGISTERING_SOON = 1000;

type Choice = '1週間前' | '前日' | '配信開始';
type Source = 'DMM TVの配信' | '放送';
export type PlannedNotification = {
  id: string; at: number; eventAt: number; choice: Choice; source: Source; title: string; body: string; version: string;
};
export type NotificationPlan = {items: PlannedNotification[]; unknown: number; passed: number; overLimit: number};

// Only dates that explicitly specify all of year, month, day and time are usable.
// Catalog datetimes with no zone are JST; other explicit zones are not inferred.
const exactDate = /(?:^|[^\d])(?:(\d{4})[-/](\d{1,2})[-/](\d{1,2})|(\d{4})年\s*(\d{1,2})月\s*(\d{1,2})日)(?:\s*\(([月火水木金土日])(?:曜(?:日)?)?\))?(?:T|\s*)(\d{1,2}):(\d{2})(?::(\d{2}))?(?![\d:])/gu;
const uncertain = /未定|未発表|調整中|変更前|配信なし|放送なし|延期|中止|配信終了|終了済|候補|\(仮\)|暫定|日時未確認|時刻未確認|[?？]/u;
export function parseExactJst(raw: string): number | undefined {
  const value = raw.normalize('NFKC').trim();
  if (!value || uncertain.test(value)) return;
  const matches = [...value.matchAll(exactDate)];
  if (matches.length !== 1) return;
  const match = matches[0];
  const [, y, m, d, jy, jm, jd, weekday, hh, mm, ss] = match;
  const [year, month, day, hour, minute, second] = [y ?? jy, m ?? jm, d ?? jd, hh, mm, ss ?? '0'].map(Number);
  if (year < 2000 || year > 9999 || month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59 || second > 59) return;
  const wallTime = Date.UTC(year, month - 1, day, hour, minute, second);
  const date = new Date(wallTime);
  if (date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day || (weekday && weekday !== '日月火水木金土'[date.getUTCDay()])) return;
  const tail = value.slice((match.index ?? 0) + match[0].length).trimStart();
  if (/^[+-]/u.test(tail) && !/^\+09:00(?=$|\s|[\/、。,.;)])/u.test(tail) ||
      /^(?:Z\b|UTC\b|GMT\b)/iu.test(tail) ||
      /\b(?:PST|PDT|EST|EDT|CET|CEST|KST|CST|ET|PT)\b/u.test(value)) return;
  // A naked numeric date elsewhere makes the intended airing ambiguous.
  const surrounding = value.slice(0, match.index ?? 0) + ' ' + tail.replace(/^\+09:00/, '');
  if (/(?:^|[^\d])\d{1,2}\/\d{1,2}(?:\D|$)|(?:^|[^\d])\d{1,2}月\s*\d{1,2}日/u.test(surrounding)) return;
  return wallTime - 9 * 3_600_000;
}

export function workNotificationDate(work: Work): {eventAt: number; source: Source} | undefined {
  if (work.link && !/他社独占|未発表|配信終了|中止/.test(work.status)) {
    const dmm = parseExactJst(work.dmm);
    if (dmm !== undefined) return {eventAt: dmm, source: 'DMM TVの配信'};
  }
  const broadcast = parseExactJst(work.air);
  if (broadcast !== undefined) return {eventAt: broadcast, source: '放送'};
}

const lead: Record<Choice, number> = {'1週間前': 7 * DAY, '前日': DAY, '配信開始': 0};
const isChoice = (value: string): value is Choice => Object.prototype.hasOwnProperty.call(lead, value);
export const jstNotificationTime = new Intl.DateTimeFormat('ja-JP', {
  timeZone:'Asia/Tokyo', month:'numeric', day:'numeric', hour:'2-digit', minute:'2-digit', hourCycle:'h23',
});

export function planNotifications(snapshot: Snapshot, now: number, limit = MAX_ANI_NOTIFICATIONS): NotificationPlan {
  const works = new Map(snapshot.works.map(work => [work.key, work]));
  let unknown = 0, passed = 0;
  const items: PlannedNotification[] = [];
  for (const [key, setting] of Object.entries(snapshot.collection.reminders)) {
    if (!isChoice(setting)) continue;
    const work = works.get(key);
    if (!work) continue;
    const date = workNotificationDate(work);
    if (!date) {unknown++; continue;}
    const at = date.eventAt - lead[setting];
    if (at <= now + REGISTERING_SOON) {passed++; continue;}
    const id = PREFIX + work.key;
    const body = setting === '配信開始'
      ? `${date.source}の開始予定です。`
      : `${date.source}は ${jstNotificationTime.format(date.eventAt)}（日本時間）の予定です。`;
    const version = JSON.stringify([at, date.eventAt, setting, date.source, work.title, body]);
    items.push({id, at, ...date, choice:setting, title:work.title, body, version});
  }
  items.sort((a,b) => a.at - b.at || a.id.localeCompare(b.id));
  const cap = Number.isFinite(limit) ? Math.min(MAX_ANI_NOTIFICATIONS, Math.max(0, Math.floor(limit))) : 0;
  return {items:items.slice(0,cap), unknown, passed, overLimit:Math.max(0, items.length-cap)};
}

export type PendingNotification = {identifier: string; data?: Record<string, unknown> | null};
export type NotificationDriver = {
  list: () => Promise<PendingNotification[]>;
  cancel: (id: string) => Promise<void>;
  schedule: (item: PlannedNotification) => Promise<void>;
};
const owned = (entry: PendingNotification) =>
  entry.identifier.startsWith(PREFIX) && entry.data?.owner === NOTIFICATION_OWNER;

export async function reconcileNotificationPlan(
  driver: NotificationDriver, snapshot: Snapshot | undefined, now = Date.now(),
): Promise<NotificationPlan & {failed: number}> {
  const startedAt = Date.now();
  const existing = await driver.list();
  const foreign = existing.filter(entry => !owned(entry));
  const foreignIds = new Set(foreign.map(entry => entry.identifier));
  const plan = snapshot
    ? planNotifications(snapshot, now, IOS_PENDING_LIMIT - foreign.length)
    : {items:[], unknown:0, passed:0, overLimit:0};
  const wanted = new Map(plan.items.map(item => [item.id, item]));
  const upToDate = new Set<string>();
  const cancelFailed = new Set<string>();
  let failed = 0, expiredWhileScheduling = 0;
  for (const entry of existing.filter(owned)) {
    const item = wanted.get(entry.identifier);
    if (item && entry.data?.version === item.version) upToDate.add(item.id);
    else {
      try {await driver.cancel(entry.identifier);}
      catch {failed++; cancelFailed.add(entry.identifier);}
    }
  }
  for (const item of plan.items) {
    if (upToDate.has(item.id) || cancelFailed.has(item.id)) continue;
    if (foreignIds.has(item.id)) {failed++; continue;}
    if (item.at <= now + Math.max(0, Date.now() - startedAt) + REGISTERING_SOON) {expiredWhileScheduling++; continue;}
    try {await driver.schedule(item); upToDate.add(item.id);}
    catch {failed++;}
  }
  return {...plan, passed:plan.passed + expiredWhileScheduling, items:plan.items.filter(item => upToDate.has(item.id)), failed};
}
