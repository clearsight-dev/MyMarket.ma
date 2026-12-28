import { Ionicons } from "@expo/vector-icons";
import { type NavigationProp, type ParamListBase, useNavigation } from "@react-navigation/native";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLanguage } from "@/core/language/LanguageProvider";
import { LANGUAGES } from "@/core/language/languages";
import { tr, useTheme } from "@/core/providers";

/**
 * Choose the app's language. Opened only by the shopper, from Account: the app starts in the phone's language and
 * never shows this on its own (SUP-1147: the old app's screen kept coming back).
 */
export default function Language() {
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const insets = useSafeAreaInsets();
  const { theme, text, fontScaling } = useTheme();
  const { language, setLanguage } = useLanguage();
  const [picked, setPicked] = useState(language);
  const { primary, onPrimary, background, onBackground } = theme.colors;

  const confirm = () => {
    if (picked.code === language.code) nav.goBack();
    // The app restarts or remounts on Home in the new language.
    else setLanguage(picked);
  };

  return (
    <View style={[styles.root, { backgroundColor: background, paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel={tr("SKIP")} hitSlop={12} onPress={() => nav.goBack()}>
          <Text allowFontScaling={fontScaling} style={[{ color: primary }, text("body", { size: 14, weight: "600" })]}>{tr("SKIP")}</Text>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <Ionicons name="globe-outline" size={40} color={primary} />
        <Text accessibilityRole="header" allowFontScaling={fontScaling} style={[styles.title, { color: onBackground }, text("heading", { size: 20, weight: "700" })]}>
          {tr("Select Language")}
        </Text>
        <View accessibilityRole="radiogroup" style={styles.options}>
          {LANGUAGES.map((option) => {
            const selected = option.code === picked.code;
            return (
              <Pressable
                key={option.code}
                accessibilityRole="radio"
                accessibilityLabel={option.name}
                accessibilityState={{ checked: selected }}
                onPress={() => setPicked(option)}
                style={[styles.option, { borderColor: selected ? primary : "#E2E2E2" }]}
              >
                <Text allowFontScaling={fontScaling} style={[{ color: selected ? primary : onBackground }, text("body", { size: 16, weight: selected ? "700" : "400" })]}>
                  {option.name}
                </Text>
                {selected ? <Ionicons name="checkmark-circle" size={20} color={primary} /> : null}
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={tr("Continue")}
        onPress={confirm}
        style={[styles.button, { backgroundColor: primary, marginBottom: insets.bottom + 16 }]}
      >
        <Text allowFontScaling={fontScaling} style={[{ color: onPrimary }, text("body", { size: 16, weight: "700" })]}>{tr("Continue")}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: "row", justifyContent: "flex-end", paddingHorizontal: 16, paddingVertical: 14 },
  content: { alignItems: "center", paddingHorizontal: 16, paddingTop: 24, paddingBottom: 24 },
  title: { marginTop: 16, marginBottom: 24 },
  options: { alignSelf: "stretch", gap: 12 },
  option: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 52,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderRadius: 8,
  },
  button: { minHeight: 50, marginHorizontal: 16, borderRadius: 8, alignItems: "center", justifyContent: "center" },
});
