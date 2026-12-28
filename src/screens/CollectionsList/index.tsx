import { useNavigation, type NavigationProp, type ParamListBase } from "@react-navigation/native";
import { useCart } from "@tiledev/sdk-shopify";
import { ScrollView, StyleSheet, View } from "react-native";
import { CategoryAccordion01, StoreHeader01, type CategoryAccordion01Props, type StoreHeader01Props } from "@/components/modules";
import { openWebPage } from "@/core/services/storeLinks";
import { useAppSettings, useLLGroup, useTheme } from "@/core/providers";
import { openScreenByName } from "@/navigation/tabPage";

const HEADER: StoreHeader01Props = { title: "Shop All" };

/**
 * Shop All, the second tab: the store's departments, each its picture and name over the collections under it, as in
 * the live app. The merchant sets every one in the dashboard, per language; 20 places, the unused ones hidden.
 */
export default function CollectionsList() {
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const { theme } = useTheme();
  const { itemCount } = useCart();
  const app = useAppSettings();
  const header = useLLGroup(["collectionsList", "tile1"], HEADER, { cartIcon: app.buttons.cartIcon });
  const department1 = useLLGroup<CategoryAccordion01Props>(["collectionsList", "tile2"]);
  const department2 = useLLGroup<CategoryAccordion01Props>(["collectionsList", "tile3"]);
  const department3 = useLLGroup<CategoryAccordion01Props>(["collectionsList", "tile4"]);
  const department4 = useLLGroup<CategoryAccordion01Props>(["collectionsList", "tile5"]);
  const department5 = useLLGroup<CategoryAccordion01Props>(["collectionsList", "tile6"]);
  const department6 = useLLGroup<CategoryAccordion01Props>(["collectionsList", "tile7"]);
  const department7 = useLLGroup<CategoryAccordion01Props>(["collectionsList", "tile8"]);
  const department8 = useLLGroup<CategoryAccordion01Props>(["collectionsList", "tile9"]);
  const department9 = useLLGroup<CategoryAccordion01Props>(["collectionsList", "tile10"]);
  const department10 = useLLGroup<CategoryAccordion01Props>(["collectionsList", "tile11"]);
  const department11 = useLLGroup<CategoryAccordion01Props>(["collectionsList", "tile12"]);
  const department12 = useLLGroup<CategoryAccordion01Props>(["collectionsList", "tile13"]);
  const department13 = useLLGroup<CategoryAccordion01Props>(["collectionsList", "tile14"]);
  const department14 = useLLGroup<CategoryAccordion01Props>(["collectionsList", "tile15"]);
  const department15 = useLLGroup<CategoryAccordion01Props>(["collectionsList", "tile16"]);
  const department16 = useLLGroup<CategoryAccordion01Props>(["collectionsList", "tile17"]);
  const department17 = useLLGroup<CategoryAccordion01Props>(["collectionsList", "tile18"]);
  const department18 = useLLGroup<CategoryAccordion01Props>(["collectionsList", "tile19"]);
  const department19 = useLLGroup<CategoryAccordion01Props>(["collectionsList", "tile20"]);
  const department20 = useLLGroup<CategoryAccordion01Props>(["collectionsList", "tile21"]);

  const openCollection = (handle: string) => nav.navigate("Collection", { handle });
  const openProduct = (handle: string) => nav.navigate("Product", { handle });
  const openScreen = (screen: string) => openScreenByName(nav, screen);

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <StoreHeader01
        llPath="collectionsList.tile1"
        {...header}
        cartCount={itemCount}
        onPressSearch={() => nav.navigate("Search")}
        onPressCart={() => nav.navigate("Cart")}
      />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.page}>
        <CategoryAccordion01 llPath="collectionsList.tile2" {...department1} onPress={openCollection} onPressUrl={openWebPage} onOpenProduct={openProduct} onOpenScreen={openScreen} />
        <CategoryAccordion01 llPath="collectionsList.tile3" {...department2} onPress={openCollection} onPressUrl={openWebPage} onOpenProduct={openProduct} onOpenScreen={openScreen} />
        <CategoryAccordion01 llPath="collectionsList.tile4" {...department3} onPress={openCollection} onPressUrl={openWebPage} onOpenProduct={openProduct} onOpenScreen={openScreen} />
        <CategoryAccordion01 llPath="collectionsList.tile5" {...department4} onPress={openCollection} onPressUrl={openWebPage} onOpenProduct={openProduct} onOpenScreen={openScreen} />
        <CategoryAccordion01 llPath="collectionsList.tile6" {...department5} onPress={openCollection} onPressUrl={openWebPage} onOpenProduct={openProduct} onOpenScreen={openScreen} />
        <CategoryAccordion01 llPath="collectionsList.tile7" {...department6} onPress={openCollection} onPressUrl={openWebPage} onOpenProduct={openProduct} onOpenScreen={openScreen} />
        <CategoryAccordion01 llPath="collectionsList.tile8" {...department7} onPress={openCollection} onPressUrl={openWebPage} onOpenProduct={openProduct} onOpenScreen={openScreen} />
        <CategoryAccordion01 llPath="collectionsList.tile9" {...department8} onPress={openCollection} onPressUrl={openWebPage} onOpenProduct={openProduct} onOpenScreen={openScreen} />
        <CategoryAccordion01 llPath="collectionsList.tile10" {...department9} onPress={openCollection} onPressUrl={openWebPage} onOpenProduct={openProduct} onOpenScreen={openScreen} />
        <CategoryAccordion01 llPath="collectionsList.tile11" {...department10} onPress={openCollection} onPressUrl={openWebPage} onOpenProduct={openProduct} onOpenScreen={openScreen} />
        <CategoryAccordion01 llPath="collectionsList.tile12" {...department11} onPress={openCollection} onPressUrl={openWebPage} onOpenProduct={openProduct} onOpenScreen={openScreen} />
        <CategoryAccordion01 llPath="collectionsList.tile13" {...department12} onPress={openCollection} onPressUrl={openWebPage} onOpenProduct={openProduct} onOpenScreen={openScreen} />
        <CategoryAccordion01 llPath="collectionsList.tile14" {...department13} onPress={openCollection} onPressUrl={openWebPage} onOpenProduct={openProduct} onOpenScreen={openScreen} />
        <CategoryAccordion01 llPath="collectionsList.tile15" {...department14} onPress={openCollection} onPressUrl={openWebPage} onOpenProduct={openProduct} onOpenScreen={openScreen} />
        <CategoryAccordion01 llPath="collectionsList.tile16" {...department15} onPress={openCollection} onPressUrl={openWebPage} onOpenProduct={openProduct} onOpenScreen={openScreen} />
        <CategoryAccordion01 llPath="collectionsList.tile17" {...department16} onPress={openCollection} onPressUrl={openWebPage} onOpenProduct={openProduct} onOpenScreen={openScreen} />
        <CategoryAccordion01 llPath="collectionsList.tile18" {...department17} onPress={openCollection} onPressUrl={openWebPage} onOpenProduct={openProduct} onOpenScreen={openScreen} />
        <CategoryAccordion01 llPath="collectionsList.tile19" {...department18} onPress={openCollection} onPressUrl={openWebPage} onOpenProduct={openProduct} onOpenScreen={openScreen} />
        <CategoryAccordion01 llPath="collectionsList.tile20" {...department19} onPress={openCollection} onPressUrl={openWebPage} onOpenProduct={openProduct} onOpenScreen={openScreen} />
        <CategoryAccordion01 llPath="collectionsList.tile21" {...department20} onPress={openCollection} onPressUrl={openWebPage} onOpenProduct={openProduct} onOpenScreen={openScreen} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  page: { paddingTop: 10 },
});
