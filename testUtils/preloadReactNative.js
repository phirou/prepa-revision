// Loads the React Native modules the screens render, while a test file is being set up.
//
// React Native exposes its components through lazy getters (`get ScrollView()`…), so they are
// only required the first time a test renders them, along with the renderer (ReactFabric-dev,
// the biggest file of all). With no transform cache, as on CI, Babel then compiles ~190
// files inside the first rendering test of each file, and that test pays seconds against its
// timeout. Here the cost is paid once per file, before any test starts, and is not timed.
const ReactNative = require('react-native');

// Read each getter once: that is what loads the module behind it.
// prettier-ignore
const USED_BY_THE_APP = [
  'View', 'Text', 'Pressable', 'ScrollView', 'TextInput', 'Modal', 'KeyboardAvoidingView',
  'Animated', 'AppState', 'AccessibilityInfo', 'Platform', 'StyleSheet', 'useColorScheme',
];
for (const name of USED_BY_THE_APP) void ReactNative[name];

// The first ref to a native component (a ScrollView scrolled from code) loads the public
// instance and its DOM-like API the same lazy way. A deep path: if a React Native upgrade
// moves it, only this warm-up is lost, never a test.
try {
  require('react-native/Libraries/ReactNative/ReactFabricPublicInstance/ReactFabricPublicInstance');
} catch {
  // Nothing to warm up.
}
