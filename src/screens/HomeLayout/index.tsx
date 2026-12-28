import { useNavigation, type NavigationProp, type ParamListBase } from "@react-navigation/native";
import { useCart, useWishlist } from "@tiledev/sdk-shopify";
import { useUnreadNotificationCount } from "@tiledev/sdk-tile-notification";
import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import {
  AnnouncementBar01,
  CartBar01,
  ChatButton01,
  RewardsBubble01,
  StoreHeader01,
  type AnnouncementBar01Props,
  type CartBar01Props,
  type ChatButton01Props,
  type RewardsBubble01Props,
  type StoreHeader01Props,
} from "@/components/modules";
import { openWebPage } from "@/core/services/storeLinks";
import { APP_INFO, useAppSettings, useBrandLogo, useLLGroup, useTheme } from "@/core/providers";
import { tabPage } from "@/navigation/tabPage";

// From app.json, the store's own file: app-wide values, under anything the store publishes (a screen sets no
// Live Layer values of its own, 2026-10-19, docs/ARCHITECTURE.md §7.4).
const STORE_NAME: StoreHeader01Props = { title: APP_INFO.name };
const REWARDS_PAGE: RewardsBubble01Props = { url: APP_INFO.brand.rewardsUrl };

/** From the chat button to the screen's side. */
const CHAT_SIDE = 10;

/**
 * Wraps Home (the bottom tab's `layout`): the header and announcement stay pinned above the scrolling
 * page, and the rewards bubble floats over it. The D2C base's Home is one page, no collection strip
 * (2026-10-26, docs/D2C.md).
 */
export default function HomeLayout({ children }: { children: ReactNode }) {
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const { theme } = useTheme();
  // The store header's counts, logo and routes, the same on every screen that shows it.
  const { itemCount, cart } = useCart();
  const wishlist = useWishlist();
  const unreadCount = typeof useUnreadNotificationCount === "function" ? useUnreadNotificationCount() : 0;
  // One brand, one logo: the Theme panel's `brand.logo`; without one, the store's name.
  const brandLogo = useBrandLogo();

  // The Settings panel's Common Buttons: each tile's default for these words and icons.
  const app = useAppSettings();

  const header = useLLGroup<StoreHeader01Props>(["homeLayout", "tile1"], undefined, {
    ...STORE_NAME,
    cartIcon: app.buttons.cartIcon,
    wishlistIcon: app.buttons.wishlistNotSavedIcon,
  });
  const announcement = useLLGroup<AnnouncementBar01Props>(["homeLayout", "tile2"]);
  const rewards = useLLGroup<RewardsBubble01Props>(["homeLayout", "tile4"], undefined, REWARDS_PAGE);
  const cartBar = useLLGroup<CartBar01Props>(["homeLayout", "tile5"]);
  const chat = useLLGroup<ChatButton01Props>(["homeLayout", "tile6"]);
  // The chat button stands on the View Cart pill's line: the pill keeps clear of it.
  const chatRoom = chat.hide === true || !chat.url ? 0 : CHAT_SIDE + (Number(chat.size) || 52) + 8;

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <StoreHeader01
        llPath="homeLayout.tile1"
        {...header}
        logo={brandLogo?.uri}
        logoWidth={brandLogo?.size}
        unreadCount={unreadCount}
        cartCount={itemCount}
        wishlistCount={wishlist.ids.length}
        onPressMenu={() => nav.navigate("Tabs", tabPage("CollectionsList"))}
        onPressAccount={() => nav.navigate("Tabs", tabPage("Account"))}
        onPressNotifications={() => nav.navigate("NotificationHistory")}
        onPressSearch={() => nav.navigate("Search")}
        onPressCart={() => nav.navigate("Cart")}
        onPressWishlist={() => nav.navigate("Wishlist")}
      />
      <AnnouncementBar01 llPath="homeLayout.tile2" {...announcement} />
      <View style={styles.page}>{children}</View>

      <View pointerEvents="box-none" style={styles.rewards}>
        <RewardsBubble01 llPath="homeLayout.tile4" {...rewards} />
      </View>
      <CartBar01
        llPath="homeLayout.tile5"
        {...cartBar}
        cartCount={itemCount}
        endRoom={chatRoom}
        photos={(cart?.lines ?? []).flatMap((line) => line.merchandise.image?.url ?? [])}
        onPress={() => nav.navigate("Cart")}
      />
      <View pointerEvents="box-none" style={styles.chat}>
        <ChatButton01 llPath="homeLayout.tile6" {...chat} onPress={openWebPage} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  page: { flex: 1 },
  // As tall as the View Cart pill, on its line: the two share a middle.
  chat: { position: "absolute", end: CHAT_SIDE, bottom: 16, height: 52, justifyContent: "center" },
  // Over the chat button.
  rewards: { position: "absolute", right: 14, bottom: 80 },
});
