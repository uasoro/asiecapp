const { AndroidConfig, withGradleProperties } = require('expo/config-plugins');

/**
 * Restricts Android native builds to arm64-v8a to reduce APK size.
 */
module.exports = function withArm64Only(config) {
  return withGradleProperties(config, (mod) => {
    mod.modResults = AndroidConfig.BuildProperties.updateAndroidBuildProperty(
      mod.modResults,
      'reactNativeArchitectures',
      'arm64-v8a'
    );
    return mod;
  });
};
