
import type { ConfigContext, ExpoConfig } from 'expo/config';

export default ({ config }: ConfigContext): ExpoConfig => {
  const androidGoogleMapsApiKey =
    process.env.GOOGLE_MAPS_ANDROID_API_KEY ||
    process.env.GOOGLE_MAPS_API_KEY ||
    undefined;

  const iosGoogleMapsApiKey =
    process.env.GOOGLE_MAPS_IOS_API_KEY ||
    process.env.GOOGLE_MAPS_API_KEY ||
    undefined;

  const existingPlugins = config.plugins ?? [];

  const hasMapsPlugin = existingPlugins.some((plugin) =>
    Array.isArray(plugin)
      ? plugin[0] === 'react-native-maps'
      : plugin === 'react-native-maps'
  );

  const mapsPlugin: NonNullable<ExpoConfig['plugins']>[number] =
    androidGoogleMapsApiKey || iosGoogleMapsApiKey
      ? [
          'react-native-maps',
          {
            ...(androidGoogleMapsApiKey ? { androidGoogleMapsApiKey } : {}),
            ...(iosGoogleMapsApiKey ? { iosGoogleMapsApiKey } : {}),
          },
        ]
      : 'react-native-maps';

  return {
    ...config,
    name: config.name ?? 'needMate',
    slug: config.slug ?? 'needMate',

    android: {
      ...config.android,
      package: config.android?.package ?? 'com.ovindijayawardena.needmate',
    },

    plugins: hasMapsPlugin
      ? existingPlugins
      : [...existingPlugins, mapsPlugin],
  };
};
