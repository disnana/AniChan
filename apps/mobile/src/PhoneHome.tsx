import {useWorkActions} from './useWorkActions';
import React, { useState, useMemo } from 'react';
import { View, Text, FlatList, Pressable, ScrollView, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import { Banner, Tool, capsule, ink, white, yellow } from './phone';
import { type Work, workImage } from './model';
import { workNotificationDate } from './notification-plan';
import { genreTags } from './search-index';
import { SectionHeading } from './catalog-ui';
import { FavoriteToggle } from './FavoriteToggle';

export function PhoneHeader({ library = false }) {
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
        paddingVertical: 8,
        marginBottom: 12,
      }}
    >
      <View style={[capsule, { paddingHorizontal: 15, gap: 8 }]}>
        <Text style={{ color: yellow, fontSize: 19, fontWeight: '900' }}>A</Text>
        <Text style={{ color: white, fontSize: 14, fontWeight: '700' }}>
          {library ? 'マイページ' : 'アニちゃん'}
        </Text>
      </View>
      <View style={capsule}>
        {library ? (
          <Tool
            name="bell.fill"
            label="通知設定"
            onPress={() => router.push('/settings/notifications')}
          />
        ) : (
          <Tool name="clock.arrow.circlepath" label="視聴履歴" onPress={() => router.push('/history')} />
        )}
        {library ? (
          <Tool name="gearshape.fill" label="設定" onPress={() => router.push('/data')} />
        ) : (
          <Tool name="magnifyingglass" label="検索" onPress={() => router.navigate('/search')} />
        )}
      </View>
    </View>
  );
}

function Carousel({ items }: { items: Work[] }) {
  const { width } = useWindowDimensions(),
    step = width - 24;
  const {menu}=useWorkActions();
  const [index, setIndex] = useState(0);
  if (!items.length) return null;
  return (
    <View style={{ marginBottom: 24 }}>
      <FlatList
        key={width}
        horizontal
        data={items}
        keyExtractor={(w) => w.key}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}
        snapToInterval={step}
        decelerationRate="fast"
        disableIntervalMomentum
        onScroll={(e) => setIndex(Math.min(items.length - 1, Math.max(0, Math.round(e.nativeEvent.contentOffset.x / step))))}
        scrollEventThrottle={32}
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            onLongPress={()=>menu(item)} accessibilityLabel={item.title}
            style={{ width: step - 8 }}
            onPress={() => router.push({ pathname: '/work/[key]', params: { key: item.key } })}
          >
            <Banner work={item} hero />
          </Pressable>
        )}
      />
      {items.length > 1 && (
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 3, marginTop: 8 }}>
          {items.map((w, i) => (
            <View
              key={w.key}
              style={{
                height: 4,
                width: 10,
                borderRadius: 2,
                backgroundColor: i === index ? yellow : '#383838',
              }}
            />
          ))}
        </View>
      )}
    </View>
  );
}
const jstDay = (time: number) => new Date(time + 9 * 3600000).getUTCDay();
export function Highlights({
  works,
  season,
  favorites,
}: {
  works: Work[];
  season: string;
  favorites: string[];
}) {
  const { width } = useWindowDimensions();
  const {menu}=useWorkActions();
  const [day, setDay] = useState<number | null>(null);
  const { items, tags, events } = useMemo(() => {
    const items = works.filter(workImage).slice(0, 8);
    const tags = [...new Set(works.flatMap((w) => genreTags(w.genre)))].slice(0, 10);
    const events = works
      .flatMap((work) => {
        const event = workNotificationDate(work);
        return event ? [{ work, at: event.eventAt, source: event.source, weekday: jstDay(event.eventAt) }] : [];
      })
      .sort((a, b) => a.at - b.at);
    return { items, tags, events };
  }, [works]);
  const selected = (events.some(e => e.weekday === day) ? day : null) ?? (events.find((e) => e.at >= Date.now()) ?? events[0])?.weekday;
  const visible = events.filter((e) => e.weekday === selected);
  return (
    <>
      <Carousel key={items.map((w) => w.key).join() + width} items={items} />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, gap: 8, marginBottom: 18 }}
      >
        {['', ...tags].map((genre) => (
          <Pressable
            key={genre}
            accessibilityRole="button"
            onPress={() =>
              router.push({ pathname: '/works/[filter]', params: { filter: 'search', season, genre } })
            }
            style={[
              capsule,
              {
                backgroundColor: 'transparent',
                paddingHorizontal: 15,
                minHeight: 34,
                borderColor: '#555',
              },
            ]}
            hitSlop={4}
          >
            <Text style={{ color: white, fontSize: 13 }}>{genre || 'すべて'}</Text>
          </Pressable>
        ))}
      </ScrollView>
      {!!events.length && (
        <View style={{ marginBottom: 24 }}>
          <SectionHeading
            title="放送・配信カレンダー"
            onPress={() =>
              router.push({ pathname: '/works/[filter]', params: { filter: 'all', season } })
            }
          />
          <View style={{ flexDirection: 'row', paddingHorizontal: 16, gap: 6, marginBottom: 12 }}>
            {Array.from('月火水木金土日', (label, i) => {
              const id = (i + 1) % 7,
                active = id === selected,
                enabled = events.some((e) => e.weekday === id);
              return (
                <Pressable
                  key={label}
                  disabled={!enabled}
                  accessibilityRole="button"
                  accessibilityLabel={label + '曜日'}
                  accessibilityState={{ selected: active, disabled: !enabled }}
                  onPress={() => setDay(id)}
                  style={[
                    capsule,
                    {
                      flex: 1,
                      minHeight: 36,
                      opacity: enabled ? 1 : 0.35,
                      backgroundColor: active ? white : '#303030',
                    },
                  ]}
                  hitSlop={3}
                >
                  <Text style={{ color: active ? ink : white }}>{label}</Text>
                </Pressable>
              );
            })}
          </View>
          <FlatList
            horizontal
            key={selected}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}
            data={visible}
            keyExtractor={(e) => e.work.key}
            renderItem={({ item: { work, at, source } }) => {
              const date = new Date(at + 9 * 3600000);
              return (
                <View style={{ width: (width - 40) / 2 }}>
                  <Pressable
                    accessibilityRole="button"
                    onLongPress={()=>menu(work)} onPress={() => router.push({ pathname: '/work/[key]', params: { key: work.key } })}
                  >
                    <Banner work={work} />
                    <Text style={{ color: yellow, fontSize: 11, fontWeight: '700', marginTop: 6 }}>
                      {date.getUTCMonth() + 1}/{date.getUTCDate()} {date.toISOString().slice(11, 16)}{' '}
                      {source === '放送' ? '放送' : '配信'}
                    </Text>
                    <Text
                      numberOfLines={2}
                      style={{
                        color: white,
                        fontSize: 12,
                        lineHeight: 17,
                        paddingRight: 32,
                        marginTop: 3,
                      }}
                    >
                      {work.title}
                    </Text>
                  </Pressable>
                  <View style={{ position: 'absolute', right: 0, bottom: 0 }}>
                    <FavoriteToggle
                      title={work.title}
                      workKey={work.key}
                      favorite={favorites.includes(work.key)}
                      color={favorites.includes(work.key) ? yellow : white}
                      backgroundColor="transparent"
                    />
                  </View>
                </View>
              );
            }}
          />
        </View>
      )}
    </>
  );
}
