import { StyleSheet, Text, View } from "react-native";
import { useLiveLayerEnvironment } from "./LiveLayerProvider";
import { useTheme } from "./ThemeProvider";

interface EmptyTilePlaceholderProps {
  /** The tile's name, as the dashboard's Layers list shows it (`CollectionsGrid01`). */
  tileName: string;
  /** How tall the tile usually draws, so the page keeps its shape while it is empty. Default: 120. */
  height?: number;
  /** What the PM does to fill it. Default: "Add items in the dashboard". */
  message?: string;
}

const DEFAULT_HEIGHT = 120;
const DEFAULT_MESSAGE = "Add items in the dashboard";

/**
 * What a tile with nothing to show draws in its place (decided 2026-10-19, Head of Engineering:
 * "Placeholder in dev env and not in prod"): on the dev Live Layer (the dashboard's preview, the web
 * preview, dev-channel builds) a dashed outline at the tile's usual height with its name and what to do,
 * so a PM sees the empty tile and fills it; on prod, which shoppers read, nothing, as before. A tile
 * returns it where it would return null for an empty list, a missing picture or no words; never when the
 * PM hid the tile, and never when it has something to show.
 */
export function EmptyTilePlaceholder({ tileName, height = DEFAULT_HEIGHT, message = DEFAULT_MESSAGE }: EmptyTilePlaceholderProps) {
  const environment = useLiveLayerEnvironment();
  const { theme, text, fontScaling } = useTheme();
  if (environment !== "dev") return null;
  return (
    <View
      accessibilityLabel={`${tileName}: ${message}`}
      // A grey dash on a soft grey panel: the secondary words' grey, as a lighter line disappears on the panel.
      style={[styles.outline, { minHeight: height, borderColor: "#707070", backgroundColor: "#F1F1F1" }]}
    >
      <Text allowFontScaling={fontScaling} style={[{ color: theme.colors.onBackground }, text("body", { size: 13, weight: "600" })]}>
        {tileName}
      </Text>
      <Text allowFontScaling={fontScaling} style={[{ color: "#707070" }, text("body", { size: 12 })]}>
        {message}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  outline: {
    marginHorizontal: 16,
    marginVertical: 8,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    padding: 12,
  },
});
