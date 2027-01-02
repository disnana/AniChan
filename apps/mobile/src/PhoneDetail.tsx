import {useWorkActions} from './useWorkActions';
import {router} from 'expo-router';
import {LATER} from './visibility';
import React, { useState } from 'react';
import { View, Text, Pressable, Share, ScrollView, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { type Work, workImage, thumbnail } from './model';
import { Back, Tool, capsule, white, gray, ink, yellow, Glyph } from './phone';
import {editions} from './editions';
import { openURL, Button, Pill } from './ui';
import Player from './Player';
import { Shelf } from './catalog-ui';
import { genreTags } from './search-index';
import { useStore } from './store';

type Props = {
  work: Work;
  favorite: boolean;
  toggle: () => void;
  info: React.ReactNode;
  library: React.ReactNode;
  record: React.ReactNode;
};
export function PhoneDetail({ work: w, favorite, toggle, info, library, record }: Props) {
  const {menu,saved,toggle:changeList}=useWorkActions();
  const later=saved(w);
  const { snapshot, loaded, preferBroadcast } = useStore();
  const choices=editions(w,preferBroadcast);
  const [selected,setSelected]=useState<string>();
  const edition=choices.find(item=>item.label===selected)??choices[0];
  const direct=edition?.url;
  const dmmHome=w.link==='https://tv.dmm.com/vod/'||w.link==='https://tv.dmm.com/';
  const otherService=edition&&!direct;
  const officialGuide=!!(otherService&&w.official);
  const destination=direct||(otherService?w.official:w.link);
  const action=direct?edition.label+'を開く':officialGuide?'公式サイトで配信先を確認':destination&&dmmHome?'DMM TVを開く':destination?'DMM TVで作品を開く':w.pv?'▶  公式PVを見る':'公式サイトを開く';
  const [tab, setTab] = useState('作品情報'),
    [scrolled, setScrolled] = useState(false);
  const [failed, setFailed] = useState(false),
    [playing, setPlaying] = useState(false);
  const src = thumbnail(w.pv) || workImage(w);
  const share = () =>
    void Share.share({ message: w.title, url: direct || w.official || destination || undefined }).catch(() => {});
  const related = React.useMemo(() => {
    const tags = new Set(genreTags(w.genre));
    return snapshot.works
      .filter((v) => v.key !== w.key && genreTags(v.genre).some((tag) => tags.has(tag)))
      .slice(0, 10);
  }, [snapshot.works, w]);
  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        keyboardDismissMode="interactive"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={{ paddingBottom: 60 }}
        scrollEventThrottle={32}
        onScroll={(e) => setScrolled(e.nativeEvent.contentOffset.y > 130)}
      >
        <View style={{ aspectRatio: 16 / 9, backgroundColor: '#252525' }}>
          {!!src && !failed && (
            <Image
              source={{ uri: src }}
              style={StyleSheet.absoluteFill}
              contentFit={w.pv ? 'cover' : 'contain'}
              onError={() => setFailed(true)}
            />
          )}
          <LinearGradient
            style={StyleSheet.absoluteFill}
            colors={['#0005', 'transparent', ink]}
            locations={[0, 0.55, 1]}
          />
        </View>
        <View style={{ paddingHorizontal: 16, gap: 8 }}>
          <Text accessibilityRole="header" style={{ fontSize: 22, fontWeight: '800', color: white }}>
            {w.title}
          </Text>
          <Text style={{ fontSize: 12, color: '#D0D0D0' }}>
            {[w.season, w.type, w.genre].filter(Boolean).join('  ·  ')}
          </Text>
          {!!w.status && (
            <Text
              style={{
                color: yellow,
                fontSize: 11,
                borderColor: yellow,
                borderWidth: 1,
                borderRadius: 4,
                paddingHorizontal: 5,
                paddingVertical: 2,
                alignSelf: 'flex-start',
              }}
            >
              {w.status}
            </Text>
          )}
          {edition&&<>
            <Text style={{color:white,fontSize:14,fontWeight:'600'}}>配信バージョン</Text>
            <View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>
              {choices.map(item=><Pill key={item.label} label={item.label} selected={item===edition} onPress={()=>setSelected(item.label)}/>)}
            </View>
            {!!edition.services.length&&<Text style={{color:white,fontSize:13}}>{edition.label}　{edition.services.join('・')}</Text>}
            {!direct&&<Text style={{color:gray,fontSize:12,lineHeight:18}}>「{edition.label}」の個別リンクは未登録です。</Text>}
          </>}
          {!!(destination || (!edition && (w.pv || w.official))) && (
            <Button
              primary
              label={action}
              onPress={() =>
                destination
                  ? void openURL(destination)
                  : w.pv
                    ? (setTab('公式PV'), setPlaying(true))
                    : void openURL(w.official)
              }
            />
          )}
          <View style={{ flexDirection: 'row', paddingVertical: 9 }}>
            {(
              [
                [favorite ? 'checkmark' : 'heart', 'お気に入り', toggle],
                [later?'bookmark.fill':'bookmark', '気になる', () => changeList(w,LATER)],
                ['clock.arrow.circlepath', '視聴記録', () => setTab('視聴記録')],
                ['ellipsis.circle', 'その他', () => menu(w,()=>router.canGoBack()?router.back():router.replace('/'))],
              ] as const
            ).map(([icon, label, onPress]) => (
              <Pressable
                key={label}
                accessibilityRole="button"
                disabled={label === 'お気に入り' && !loaded}
                accessibilityState={{ selected: label === 'お気に入り' ? favorite : label==='気になる'?later:tab===label }}
                onPress={onPress}
                style={({ pressed }) => ({
                  flex: 1,
                  gap: 7,
                  minHeight: 46,
                  alignItems: 'center',
                  opacity: pressed ? 0.5 : 1,
                })}
              >
                <Glyph
                  name={icon}
                  size={24}
                  color={(label === 'お気に入り' && favorite)||(label==='気になる'&&later) ? yellow : white}
                />
                <Text style={{ color: gray, fontSize: 10 }}>{label}</Text>
              </Pressable>
            ))}
          </View>
        </View>
        <View
          style={{
            flexDirection: 'row',
            borderBottomWidth: StyleSheet.hairlineWidth,
            borderBottomColor: '#444',
          }}
        >
          {['作品情報', ...(w.pv ? ['公式PV'] : []), 'マイリスト', '視聴記録'].map((label) => (
            <Pressable
              key={label}
              accessibilityRole="tab"
              accessibilityState={{ selected: tab === label }}
              onPress={() => setTab(label)}
              style={{
                flex: 1,
                minHeight: 44,
                justifyContent: 'center',
                borderBottomWidth: 3,
                borderColor: label === tab ? white : 'transparent',
              }}
            >
              <Text style={{ color: tab === label ? white : gray, textAlign: 'center', fontSize: 13 }}>
                {label}
              </Text>
            </Pressable>
          ))}
        </View>
        <View style={{ padding: 16, gap: 14 }}>
          {tab === '作品情報'
            ? info
            : tab === 'マイリスト'
              ? library
              : tab === '視聴記録'
                ? record
                : w.pv && (
                    <>
                      {playing ? (
                        <Player id={w.pv} />
                      ) : (
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel="公式PVを再生"
                          onPress={() => setPlaying(true)}
                          style={{ aspectRatio: 16 / 9, alignItems: 'center', justifyContent: 'center' }}
                        >
                          <Image source={{ uri: thumbnail(w.pv) }} style={StyleSheet.absoluteFill} />
                          <View style={[capsule, { width: 46 }]}>
                            <Glyph name="play.fill" />
                          </View>
                        </Pressable>
                      )}
                      <Button
                        label="YouTubeで開く"
                        onPress={() => void openURL('https://www.youtube.com/watch?v=' + w.pv)}
                      />
                    </>
                  )}
        </View>
        <Shelf title="関連作品" works={related} favorites={snapshot.collection.favorites} />
      </ScrollView>
      <View
        pointerEvents="box-none"
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          paddingVertical: 8,
          paddingHorizontal: 16,
          gap: 12,
          backgroundColor: scrolled ? '#181818F5' : 'transparent',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <Back />
        {scrolled && (
          <Text numberOfLines={1} style={{ color: white, fontSize: 15, fontWeight: '700', flex: 1 }}>
            {w.title}
          </Text>
        )}
        <View style={capsule}>
          <Tool name="square.and.arrow.up" label="シェア" onPress={share} />
        </View>
      </View>
    </View>
  );
}
