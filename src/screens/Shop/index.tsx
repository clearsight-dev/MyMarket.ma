import { useNavigation, type NavigationProp, type ParamListBase } from "@react-navigation/native";
import { ScrollView, StyleSheet, View } from "react-native";
import {
  CollectionsCarousel01,
  CollectionsGrid01,
  StoreHeader01,
  type CollectionsCarousel01Props,
  type CollectionsGrid01Props,
  type StoreHeader01Props,
} from "@/components/modules";
import { APP_NAME } from "@/config";
import { useCommonButtons } from "@/core/hooks/useCommonButtons";
import { useStoreHeader } from "@/core/hooks/useStoreHeader";
import { useLLGroup, useTheme } from "@/core/providers";

// From app.json, the store's own file: app-wide values, under anything the store publishes (a screen sets no
// Live Layer values of its own, 2026-10-19, docs/ARCHITECTURE.md §7.4).
const STORE_NAME: StoreHeader01Props = { title: APP_NAME };

/**
 * Shop tab: the store's landing under the store header, a grid of collections over a row of collections,
 * each list the store's own (picked in the dashboard, published in its Live Layer). Every card and circle
 * opens its collection's page (decided 2026-10-05, Head of Engineering: "every grid card has to open PLP").
 * See docs/ARCHITECTURE.md "Shop today".
 */
export default function Shop() {
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const { theme } = useTheme();
  const storeHeader = useStoreHeader();
  // The Settings panel's Common Buttons: each tile's default for these words and icons.
  const commonButtons = useCommonButtons();
  const header = useLLGroup<StoreHeader01Props>(["shop", "tile1"], undefined, { ...STORE_NAME, ...commonButtons.storeHeader });
  // Numbers start at 38: tile2–37 were earlier layouts' rows until 2026-10-05, and a tile number is never
  // reused (§6.4).
  const shopAll = useLLGroup<CollectionsGrid01Props>(["shop", "tile38"]);
  const byCollections = useLLGroup<CollectionsCarousel01Props>(["shop", "tile39"]);

  const openCollection = (handle: string) => nav.navigate("Collection", { handle });

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <StoreHeader01 llPath="shop.tile1" {...header} {...storeHeader} />
      <ScrollView showsVerticalScrollIndicator={false}>
        <CollectionsGrid01 llPath="shop.tile38" {...shopAll} onPress={openCollection} />
        <CollectionsCarousel01 llPath="shop.tile39" {...byCollections} onPress={openCollection} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
