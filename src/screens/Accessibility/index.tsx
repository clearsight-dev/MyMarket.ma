import { useNavigation, type NavigationProp, type ParamListBase } from "@react-navigation/native";
import { StyleSheet, View } from "react-native";
import {
  MenuHeader01,
  SettingsHeader01,
  SettingToggle01,
  type MenuHeader01Props,
  type SettingToggle01Props,
  type SettingsHeader01Props,
} from "@/components/modules";
import { useLLGroup, useTheme } from "@/core/providers";
import { tabPage } from "@/navigation/tabPage";

// Neutral words, any store's, where the tile's own don't fit this place: what the store publishes goes over
// them (2026-10-19, docs/ARCHITECTURE.md §7.4). A screen sets no other values of its own.
const HEADER: SettingsHeader01Props = { title: "Accessibility" };
const SECTION: MenuHeader01Props = { title: "Font Preferences" };
const DYNAMIC_FONT_SIZE: Partial<SettingToggle01Props> = {
  label: "Dynamic Font Size",
  description: "Uses your device settings to show bigger,\neasier-to-read text.",
};

/**
 * Account's Accessibility row: "Dynamic Font Size", whether the app's text follows the phone's text
 * size (off by default, as production; decided 2026-10-04, Head of Engineering). The theme holds it
 * (`useTheme().fontScaling`) and every text follows at once: production asked for a restart.
 */
export default function Accessibility() {
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const { theme, fontScaling, setFontScaling } = useTheme();
  const header = useLLGroup(["accessibility", "tile1"], HEADER);
  const section = useLLGroup(["accessibility", "tile2"], SECTION);
  const dynamicFontSize = useLLGroup(["accessibility", "tile3"], DYNAMIC_FONT_SIZE);

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <SettingsHeader01
        llPath="accessibility.tile1"
        {...header}
        onBack={() => (nav.canGoBack() ? nav.goBack() : nav.navigate("Tabs", tabPage("Account")))}
      />
      <MenuHeader01 llPath="accessibility.tile2" {...section} />
      <SettingToggle01 llPath="accessibility.tile3" {...dynamicFontSize} value={fontScaling} onChange={setFontScaling} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
