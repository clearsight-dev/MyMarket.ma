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
  // On CI (GitHub's runners, slower than a laptop) a whole-screen test can pass 5 s: CollectionHeader01's
  // and LiveAuctionWin01's took 28 s and 11 s a suite here on Node 20, and timed out under load.
  ...(process.env.CI ? { testTimeout: 20000 } : {}),
  // jest-expo's list, plus the packages that ship untranspiled code.
  transformIgnorePatterns: [
    "node_modules/(?!((jest-)?react-native|@react-native(-community)?)|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|@shopify/flash-list|@tiledev/.*)",
  ],
};
