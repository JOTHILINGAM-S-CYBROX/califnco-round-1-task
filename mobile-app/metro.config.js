const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const config = getDefaultConfig(__dirname);

config.resolver.sourceExts.push('cjs');

// Ensure all Firebase packages resolve to the same CommonJS module instance
// so that registerAuth and initializeAuth share the exact same ComponentContainer
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === '@firebase/app') {
    return {
      filePath: path.resolve(__dirname, 'node_modules/@firebase/app/dist/index.cjs.js'),
      type: 'sourceFile',
    };
  }
  if (moduleName === '@firebase/component') {
    return {
      filePath: path.resolve(__dirname, 'node_modules/@firebase/component/dist/index.cjs.js'),
      type: 'sourceFile',
    };
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
