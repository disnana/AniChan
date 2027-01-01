import React from 'react';
import { Platform, View, Text, Pressable, StyleSheet } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { type Work, workImage, thumbnail } from './model';

export const phone = Platform.OS === 'ios' && !Platform.isPad && !Platform.isTV;
export const ink = '#101010',
  white = '#F4F4F4',
  yellow = '#FFEF36',
  gray = '#A3A3A3';
export const capsule = {
  backgroundColor: '#323232ED',
  borderWidth: StyleSheet.hairlineWidth,
  borderColor: '#FFFFFF35',
  borderRadius: 32,
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'center',
  minHeight: 44,
} as const;
type SymbolName = React.ComponentProps<typeof SymbolView>['name'];
export function Glyph({
  name,
  size = 21,
  color = white,
}: {
  name: SymbolName;
  size?: number;
  color?: string;
}) {
  return <SymbolView name={name} size={size} tintColor={color} weight="semibold" />;
}
export function Tool({
  name,
  label,
  onPress,
}: {
  name: SymbolName;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => ({
        width: 46,
        height: 44,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: pressed ? 0.5 : 1,
      })}
    >
      <Glyph name={name} />
    </Pressable>
  );
}
export function Back({ onPress = () => (router.canGoBack() ? router.back() : router.replace('/')) }) {
  return (
    <View style={capsule}>
      <Tool name="chevron.left" label="戻る" onPress={onPress} />
    </View>
  );
}
export function Bar({ title, right }: { title: string; right?: React.ReactNode }) {
  return (
    <View
      style={{
        flexDirection: 'row',
        paddingHorizontal: 16,
        paddingVertical: 8,
        alignItems: 'center',
        marginBottom: 12,
      }}
    >
      <View style={{ width: 74, alignItems: 'flex-start' }}>
        <Back />
      </View>
      <Text
        accessibilityRole="header"
        numberOfLines={1}
        style={{ flex: 1, textAlign: 'center', fontSize: 16, fontWeight: '700', color: white }}
      >
        {title}
      </Text>
      <View style={{ width: 74, alignItems: 'flex-end' }}>{right}</View>
    </View>
  );
}
export function Banner({ work, hero = false }: { work: Work; hero?: boolean }) {
  const src = thumbnail(work.pv) || workImage(work);
  const [failed, setFailed] = React.useState('');
  const showTitle = hero || !src || failed === src;
  return (
    <View
      style={{
        aspectRatio: 16 / 9,
        overflow: 'hidden',
        borderRadius: 7,
        backgroundColor: '#272727',
        justifyContent: 'flex-end',
      }}
    >
      {!!src && failed !== src && (
        <Image
          source={{ uri: src }}
          recyclingKey={src}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          contentPosition="center"
          onError={() => setFailed(src)}
        />
      )}
      {showTitle && (
        <LinearGradient
          colors={['transparent', '#000D']}
          style={{ padding: hero ? 16 : 6, paddingTop: hero ? 52 : 10 }}
        >
          <Text numberOfLines={2} style={{ color: white, fontWeight: '800', fontSize: hero ? 19 : 12 }}>
            {work.title}
          </Text>
        </LinearGradient>
      )}
    </View>
  );
}
