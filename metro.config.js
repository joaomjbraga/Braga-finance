// Learn more https://docs.expo.dev/guides/customizing-metro/
// Expo's Metro config wires up expo-router's virtual routes (require.context).
// An explicit config makes sure the app is never bundled by plain Metro without
// the router transform, which fails with an invalid `require.context` call.
const { getDefaultConfig } = require('expo/metro-config');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

module.exports = config;
