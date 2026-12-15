import type { MaterialTopTabBarProps } from "@react-navigation/material-top-tabs";
import { useEffect, useRef, type ReactNode, type RefObject } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from "react-native";
import { useTheme } from "@/core/providers";

/**
 * How a tab strip is spaced and lined, set where the navigator draws it (src/navigation/index.tsx). Each
 * option left out keeps the base's look, so an app sets only what its design changes.
 */
export interface TabStripLook {
  /** Room at each side of a tab's label. Default: 12 on a scrolling strip, 0 when the tabs share the width. */
  tabSidePadding?: number;
  /** Room above each label. Default: 10. */
  tabTopPadding?: number;
  /** Between a label and its underline. Default: 8. */
  underlineGap?: number;
  /** How thick the line under the strip is. Default: a hairline, the thinnest line the screen draws. */
  bottomLineWidth?: number;
  /** Room before the first tab and after the last. Default: 0. */
  stripSidePadding?: number;
}

/** The base's look: what each `TabStripLook` option is when an app leaves it out. */
const LOOK = {
  tabSidePadding: 12,
  equalTabSidePadding: 0,
  tabTopPadding: 10,
  underlineGap: 8,
  bottomLineWidth: StyleSheet.hairlineWidth,
  stripSidePadding: 0,
};

/**
 * A top-tab strip: the active label coloured and underlined. Tab labels are each screen's `options.title`
 * in the navigator (code, so changing tabs is an OTA).
 *
 * - **Scrolling** (Home's collections, the default): labels at their own width, the active one kept in
 *   view.
 * - **`equalWidths`** (the Cart's two tabs, decided 2026-10-04, Head of Engineering): the tabs share the
 *   width equally, each label centred, the underline across the whole tab (less any `tabSidePadding`).
 *
 * `activeColor` is the active label's and underline's colour, a theme token or a colour: the theme's
 * brand colour (`colors.primary`) by default, on Home's strip and the Cart's alike, so a store's own
 * theme colours its active tab (decided 2026-12-15, Head of Engineering; Home's strip was ink before).
 * `labelOf` changes a tab's words (the Cart's count, "Cart (2)"); `bordered` off leaves the line under
 * the strip to whatever holds it (the Cart's bar, whose line runs under its back button too). The
 * spacing and the line's thickness are `TabStripLook`.
 */
export function TopTabBar({
  state,
  descriptors,
  navigation,
  equalWidths = false,
  activeColor,
  labelOf,
  bordered = true,
  tabSidePadding,
  tabTopPadding = LOOK.tabTopPadding,
  underlineGap = LOOK.underlineGap,
  bottomLineWidth = LOOK.bottomLineWidth,
  stripSidePadding = LOOK.stripSidePadding,
}: MaterialTopTabBarProps &
  TabStripLook & {
    equalWidths?: boolean;
    activeColor?: string;
    labelOf?: (routeName: string, title: string) => string;
    bordered?: boolean;
  }) {
  const { theme, font, fontScaling, getThemeValue } = useTheme();
  const active = getThemeValue(activeColor, "colors.primary");
  const scroll = useRef<ScrollViewInstance>(null);
  const offsets = useRef<Record<string, number>>({});
  const activeKey = state.routes[state.index]?.key;
  const tabSpacing = {
    paddingHorizontal: tabSidePadding ?? (equalWidths ? LOOK.equalTabSidePadding : LOOK.tabSidePadding),
    paddingTop: tabTopPadding,
  };

  const scrollTabIntoView = (key: string | undefined, animated: boolean) => {
    const tabOffset = key ? offsets.current[key] : undefined;
    if (tabOffset !== undefined) scroll.current?.scrollTo({ x: Math.max(0, tabOffset - 48), animated });
  };

  useEffect(() => scrollTabIntoView(activeKey, true), [activeKey]);

  return (
    <View
      accessibilityRole="tablist"
      style={[
        bordered && { borderBottomWidth: bottomLineWidth },
        { backgroundColor: theme.colors.background, borderBottomColor: "#E2E2E2" },
      ]}
    >
      <TabRow equalWidths={equalWidths} scroll={scroll} sidePadding={stripSidePadding}>
        {state.routes.map((route, index) => {
          const focused = state.index === index;
          const title = descriptors[route.key]?.options.title ?? route.name;
          const label = labelOf ? labelOf(route.name, title) : title;
          const onPress = () => {
            const event = navigation.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) navigation.navigate(route.name, route.params);
          };
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={label}
              onLayout={(event) => {
                offsets.current[route.key] = event.nativeEvent.layout.x;
                // The active tab may measure after the first effect ran.
                if (route.key === activeKey) scrollTabIntoView(route.key, false);
              }}
              onPress={onPress}
              style={[equalWidths && styles.equalTab, tabSpacing]}
            >
              <Text
                allowFontScaling={fontScaling}
                style={[
                  styles.label,
                  equalWidths && styles.centredLabel,
                  { color: focused ? active : theme.colors.onBackground },
                  font("subheading", focused ? "600" : "500"),
                ]}
              >
                {label}
              </Text>
              <View
                style={[styles.indicator, { marginTop: underlineGap, backgroundColor: focused ? active : "transparent" }]}
              />
            </Pressable>
          );
        })}
      </TabRow>
    </View>
  );
}

/** The tabs' row: a horizontal scroller, or a plain row whose tabs share the width. */
function TabRow({
  equalWidths,
  scroll,
  sidePadding,
  children,
}: {
  equalWidths: boolean;
  scroll: RefObject<ScrollViewInstance | null>;
  sidePadding: number;
  children: ReactNode;
}) {
  if (equalWidths) return <View style={[styles.equalRow, { paddingHorizontal: sidePadding }]}>{children}</View>;
  return (
    <ScrollView
      ref={scroll}
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ paddingHorizontal: sidePadding }}
    >
      {children}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  equalRow: { flexDirection: "row" },
  equalTab: { flex: 1 },
  label: { fontSize: 15.75 },
  centredLabel: { textAlign: "center" },
  indicator: { height: 3, borderRadius: 1.5 },
});
