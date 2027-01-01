import type { ConfigContext, ExpoConfig } from 'expo/config';

export default ({ config }: ConfigContext): ExpoConfig => {
  const projectId = process.env.EXPO_PROJECT_ID?.trim() || config.extra?.eas?.projectId;
  const owner = process.env.EXPO_OWNER?.trim() || config.owner;
  const base = { ...config, ...(owner ? { owner } : {}), runtimeVersion: { policy: 'sdkVersion' } } as ExpoConfig;
  if (!projectId) return base;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(projectId)) throw new Error('Invalid EXPO_PROJECT_ID');
  return {
    ...base,
    updates: { ...config.updates, url: `https://u.expo.dev/${projectId}` },
    extra: { ...config.extra, eas: { ...config.extra?.eas, projectId } }
  };
};
