/**
 * Unit tests (docs/ARCHITECTURE.md §12): every tile's `<Tile>.test.tsx`, beside it, rendering its
 * `fixtures.ts`. jest-expo runs them on React Native's test renderer with Expo's native modules mocked;
 * src/test/setup.ts mocks the rest.
 *
 *   npm test
 */
module.exports = {
  preset: "jest-expo",
  testMatch: ["<rootDir>/src/**/*.test.{ts,tsx}"],
  setupFiles: ["<rootDir>/src/test/setup.ts"],
  // jest-expo's list, plus the packages that ship untranspiled code.
  transformIgnorePatterns: [
    "node_modules/(?!((jest-)?react-native|@react-native(-community)?)|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|@shopify/flash-list|@tiledev/.*)",
  ],
};
