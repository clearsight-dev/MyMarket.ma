import { useNavigation, useRoute, type NavigationProp, type ParamListBase } from "@react-navigation/native";
import { Pressable, StyleSheet, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "@/core/providers";

/** Stands in for a screen that hasn't been built yet, so every route already resolves. */
export default function Placeholder() {
  const { theme, font, fontScaling } = useTheme();
  const route = useRoute();
  // Typed loosely, as every screen: the app's own route types come from the navigator that places this
  // screen, so reading them here made them circular (TS2312 on `RootParamList`).
  const navigation = useNavigation<NavigationProp<ParamListBase>>();
  return (
    <SafeAreaView testID={`placeholder-${route.name}`} style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <Text allowFontScaling={fontScaling} style={[styles.name, { color: theme.colors.muted }, font("body")]}>{route.name}</Text>
      {navigation.canGoBack() ? (
        <Pressable accessibilityRole="button" onPress={() => navigation.goBack()} style={styles.back}>
          <Text allowFontScaling={fontScaling} style={{ color: theme.colors.primary }}>Back</Text>
        </Pressable>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: "center", justifyContent: "center" },
  name: { fontSize: 14 },
  back: { marginTop: 12, padding: 8 },
});
