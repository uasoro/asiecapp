const { withAndroidManifest } = require('expo/config-plugins');

const ICON_ALIASES = [
  { id: 'dark', name: '.MainActivityDark', icon: '@mipmap/ic_launcher_dark', roundIcon: '@mipmap/ic_launcher_dark_round', defaultEnabled: false },
  { id: 'light', name: '.MainActivityLight', icon: '@mipmap/ic_launcher_light', roundIcon: '@mipmap/ic_launcher_light_round', defaultEnabled: true },
  { id: 'newyear', name: '.MainActivityNewYear', icon: '@mipmap/ic_launcher_newyear', roundIcon: '@mipmap/ic_launcher_newyear_round', defaultEnabled: false },
  { id: 'amethyst', name: '.MainActivityAmethyst', icon: '@mipmap/ic_launcher_amethyst', roundIcon: '@mipmap/ic_launcher_amethyst_round', defaultEnabled: false },
  { id: 'sunset', name: '.MainActivitySunset', icon: '@mipmap/ic_launcher_sunset', roundIcon: '@mipmap/ic_launcher_sunset_round', defaultEnabled: false },
  { id: 'space', name: '.MainActivitySpace', icon: '@mipmap/ic_launcher_space', roundIcon: '@mipmap/ic_launcher_space_round', defaultEnabled: false },
  { id: 'ice', name: '.MainActivityIce', icon: '@mipmap/ic_launcher_ice', roundIcon: '@mipmap/ic_launcher_ice_round', defaultEnabled: false },
  { id: 'google', name: '.MainActivityGoogle', icon: '@mipmap/ic_launcher_google', roundIcon: '@mipmap/ic_launcher_google_round', defaultEnabled: false },
];

function isMainLauncherFilter(filter) {
  const hasMain = filter.action?.some(
    (a) => a.$?.['android:name'] === 'android.intent.action.MAIN'
  );
  const hasLauncher = filter.category?.some(
    (c) => c.$?.['android:name'] === 'android.intent.category.LAUNCHER'
  );
  return Boolean(hasMain && hasLauncher);
}

/**
 * Moves the MAIN/LAUNCHER intent-filter off `.MainActivity` onto per-icon `<activity-alias>`
 * entries so `.MainActivity` stays enabled at all times while launcher icons swap dynamically.
 */
module.exports = function withDynamicIcons(config) {
  return withAndroidManifest(config, (mod) => {
    const app = mod.modResults.manifest.application?.[0];
    if (!app) return mod;

    const activities = app.activity ?? [];
    const mainActivity = activities.find(
      (act) => act.$?.['android:name'] === '.MainActivity'
    );

    if (mainActivity && Array.isArray(mainActivity['intent-filter'])) {
      mainActivity['intent-filter'] = mainActivity['intent-filter'].filter(
        (filter) => !isMainLauncherFilter(filter)
      );
    }

    const aliasNames = new Set(ICON_ALIASES.map((a) => a.name));
    const existingAliases = (app['activity-alias'] ?? []).filter(
      (item) => !aliasNames.has(item.$?.['android:name'])
    );

    const generatedAliases = ICON_ALIASES.map((alias) => ({
      $: {
        'android:name': alias.name,
        'android:enabled': alias.defaultEnabled ? 'true' : 'false',
        'android:exported': 'true',
        'android:icon': alias.icon,
        'android:roundIcon': alias.roundIcon,
        'android:label': '@string/app_name',
        'android:targetActivity': '.MainActivity',
      },
      'intent-filter': [
        {
          action: [{ $: { 'android:name': 'android.intent.action.MAIN' } }],
          category: [{ $: { 'android:name': 'android.intent.category.LAUNCHER' } }],
        },
      ],
    }));

    app['activity-alias'] = [...existingAliases, ...generatedAliases];
    return mod;
  });
};
