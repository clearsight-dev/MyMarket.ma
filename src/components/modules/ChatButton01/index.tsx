import { Ionicons } from "@expo/vector-icons";
import type { TBoolean, TColor, TNumber, TText, TUrl } from "@tiledev/types";
import { Pressable, StyleSheet } from "react-native";
import { useTheme } from "@/core/providers";

type IconName = keyof typeof Ionicons.glyphMap;

export interface ChatButton01Props {
  llPath?: string;
  /** Default: off. */
  hide?: TBoolean;
  /** Where a tap goes: a WhatsApp link (https://wa.me/…), or any https, mailto or tel address. Empty: no button. */
  url?: TUrl;
  /** For screen readers. */
  label?: TText;
  /** An Ionicons name. Default: "logo-whatsapp". */
  icon?: TText;
  /** 40–72 (default 52). */
  size?: TNumber;
  /** The circle. Default: WhatsApp's green, #25D366. */
  buttonColor?: TColor;
  /** Default: white, #FFFFFF. */
  iconColor?: TColor;
  onPress?: (url: string) => void;
}

const DEFAULTS = { label: "Chat with us", icon: "logo-whatsapp" };
const SAFE_URL = /^(https:\/\/\S+|mailto:\S+|tel:[+\d][\d\s()-]*)$/i;

/** A round button that floats over a page and opens a chat with the store. The screen places it. */
export default function ChatButton01({ hide = false, url, label = DEFAULTS.label, icon = DEFAULTS.icon, size, buttonColor, iconColor, onPress }: ChatButton01Props) {
  const { getThemeValue } = useTheme();
  const address = typeof url === "string" ? url.trim() : "";
  if (hide === true || !SAFE_URL.test(address)) return null;
  const asked = Number(size);
  const side = size != null && Number.isFinite(asked) ? Math.min(72, Math.max(40, asked)) : 52;
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={label || DEFAULTS.label}
      onPress={() => onPress?.(address)}
      style={({ pressed }) => [styles.button, { width: side, height: side, borderRadius: side / 2, backgroundColor: getThemeValue(buttonColor, "#25D366") }, pressed && styles.pressed]}
    >
      <Ionicons name={(icon in Ionicons.glyphMap ? icon : DEFAULTS.icon) as IconName} size={Math.round(side * 0.58)} color={getThemeValue(iconColor, "#FFFFFF")} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { alignItems: "center", justifyContent: "center", shadowColor: "#000000", shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.2, shadowRadius: 6, elevation: 6 },
  pressed: { opacity: 0.8 },
});
