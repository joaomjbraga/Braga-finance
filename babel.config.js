// Expo's default preset includes the expo-router Babel plugin, which replaces
// `process.env.EXPO_ROUTER_APP_ROOT` with a literal directory before Metro
// collects `require.context()` calls. Keeping it explicit avoids stale/partial
// transforms that cause "Invalid call at line 2: process.env.EXPO_ROUTER_APP_ROOT".
module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['expo/internal/babel-preset'],
  };
};
