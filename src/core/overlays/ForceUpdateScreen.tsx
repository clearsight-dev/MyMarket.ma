import { useTileUpdater, useUpdateGate } from "@tiledev/tile-updater";
import { Image, Modal, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { tr, useTheme } from "@/core/providers";

/**
 * Force update: a full-screen wall over the app on a version older than the lowest one still allowed, with one
 * button to the store. For a fix only a new store version can carry; anything else goes out as an update
 * (`AppUpdateScreen`).
 *
 * **Off until a floor is published** (`tile ota policy set`); `tile ota policy disable` lifts it, and phones notice
 * the next time the app is opened or comes back to the front. With no connection, or no store link in the floor, it
 * never shows.
 *
 * **Its words are the app's own**, in the shopper's language, not the floor's `--title` / `--message` / `--button`:
 * those are one text for everybody, and this store has three languages.
 *
 * An over-the-air update goes first: while one downloads the wall waits, since it may be the fix.
 *
 * A `Modal`, so it lies over open sheets too and Android's back button can't get round it. Mount once, beside the
 * navigator, inside `ThemeProvider`.
 */
export function ForceUpdateScreen() {
  // No store version to hold back on web, and the preview's stand-in for tile-updater answers with nothing.
  if (Platform.OS === "web") return null;
  return <Wall />;
}

function Wall() {
  const gate = useUpdateGate();
  const { isDownloading } = useTileUpdater();
  const { theme, text, fontScaling } = useTheme();
  if (!gate.blocked || isDownloading) return null;

  const button = tr("Update now");
  return (
    <Modal visible animationType="fade" onRequestClose={() => undefined} statusBarTranslucent navigationBarTranslucent>
      <View style={[styles.screen, { backgroundColor: theme.colors.background }]} testID="ForceUpdateScreen">
        <Image source={APP_ICON} style={styles.icon} accessibilityIgnoresInvertColors accessible={false} />
        <Text
          accessibilityRole="header"
          allowFontScaling={fontScaling}
          style={[styles.centred, { color: theme.colors.onBackground }, text("heading", { size: 22, weight: "700" })]}
        >
          {tr("Time to update the app")}
        </Text>
        <Text allowFontScaling={fontScaling} style={[styles.centred, styles.message, text("body", { size: 15, lineHeight: 22 })]}>
          {tr("This version is no longer supported. Update to the latest version to keep shopping.")}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={button}
          onPress={() => void gate.openStore()}
          style={({ pressed }) => [styles.button, { backgroundColor: theme.colors.primary }, pressed && styles.pressed]}
        >
          <Text allowFontScaling={fontScaling} style={[{ color: theme.colors.onPrimary }, text("body", { size: 16, weight: "600" })]}>
            {button}
          </Text>
        </Pressable>
      </View>
    </Modal>
  );
}

const APP_ICON = require("../../../assets/icon.png");

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32 },
  icon: { width: 96, height: 96, borderRadius: 22, marginBottom: 28 },
  centred: { textAlign: "center" },
  message: { color: "#707070", marginTop: 10, marginBottom: 28 },
  button: { alignSelf: "stretch", alignItems: "center", borderRadius: 8, paddingVertical: 15 },
  pressed: { opacity: 0.8 },
});
