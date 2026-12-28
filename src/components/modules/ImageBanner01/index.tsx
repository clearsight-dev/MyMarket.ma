import { Image } from "@tiledev/react-native-performant-image";
import type {
  TAspectRatio,
  TBoolean,
  TColor,
  TEnum,
  TImage,
  TLink,
  TNumber,
  TShopifyCollectionHandle,
  TShopifyProductHandle,
  TSpacing,
  TText,
  TTypography,
  TUrl,
} from "@tiledev/types";
import { useFocusEffect } from "@react-navigation/native";
import { useCustomer } from "@tiledev/sdk-shopify";
import { LinearGradient } from "expo-linear-gradient";
import { useCallback, useEffect, useRef, useState, type MutableRefObject, type ReactElement, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { EmptyTilePlaceholder, showToast, useTheme, withAlpha } from "@/core/providers";

export interface ImageBanner01Props {
  llPath?: string;
  /**
   * The picture: an https:// address, or a picture inside the app's code (a `data:image/…` address, for
   * one that must show with no network and in the web preview). Anything else draws nothing.
   */
  imageUrl?: TImage;
  /**
   * The picture's width over its height, 0.25–10 (default 0.69, a tall portrait; 8 a thin strip across
   * the screen). Anything else: the default.
   */
  aspectRatio?: TAspectRatio;
  /** What screen readers say for the banner. Empty: its heading, else the default. */
  accessibilityLabel?: TText;
  /**
   * Where a tap goes (since 2026-10-27, the dashboard's link control): a collection, a product, a page
   * (https only) or one of the app's screens, each through its own callback below. Null, or an empty
   * destination: the banner is a picture, not a link. Unset: the three fields below, as published before.
   */
  link?: TLink;
  /** Before `link` (read only while `link` is unset; no longer in the panel): the collection a tap opens. */
  collectionHandle?: TShopifyCollectionHandle;
  /** Before `link`: a page a tap opens instead of the collection (https only). */
  linkUrl?: TUrl;
  /** Before `link`: a product a tap opens instead of the collection; a page set as well wins. */
  productHandle?: TShopifyProductHandle;
  /** Default: off. */
  hide?: TBoolean;
  /**
   * Hide the banner from a shopper subscribed to email (sdk-shopify's `customer.acceptsMarketing`), and while the
   * session is still being read; a guest, a shopper not subscribed and a failed read see it. After a tap, the next
   * time the screen regains navigation focus the shopper is read again, once (a web page opened in the in-app browser does
   * not blur the screen, so a signup there shows on the next focus, not on closing the browser).
   * Default: off, and off the tile reads neither the shopper nor the screen's focus.
   */
  hideWhenSubscribed?: TBoolean;
  /**
   * A tap subscribes the shopper to email instead of opening `link`. Signed in: their email marketing consent is
   * turned on (sdk-shopify's `updateProfile`), a toast says so (`subscribedMessage`) and the banner hides. A guest
   * signs in first (`onSignIn`) and is subscribed as that sign-in completes; backing out of it subscribes nobody.
   * Hides from subscribers as `hideWhenSubscribed` does. Without `onSignIn`, a guest's tap opens `link` as usual.
   * Default: off, and off the tile reads neither the shopper nor the screen's focus.
   */
  subscribeOnTap?: TBoolean;
  /** The toast once a tap has subscribed the shopper. Default: "You're subscribed to our emails." */
  subscribedMessage?: TText;
  /** The toast when Shopify refuses it or the phone is offline. Default: "We couldn't subscribe you. Please try again." */
  subscribeFailedMessage?: TText;
  /** Corner radius of the picture, and of the card when it has a border: 0–24 (default 0, square). */
  cornerRadius?: TNumber;
  /**
   * Padding and margin of the banner. Default: none, edge to edge. With a card border, the padding is
   * inside the card and the margin outside it.
   */
  spacing?: TSpacing;
  /** A border round the whole banner, making it a card: 0–4 (default 0, none). */
  cardBorderWidth?: TNumber;
  /** The card's border. Default: light grey, #E2E2E2. */
  cardBorderColor?: TColor;

  /**
   * `picture` (the default): the picture alone. `wordsOver`: the heading, line and button over the
   * picture, which is one link. `wordsBeside`: the picture beside a column with them, where only the
   * button is a link. `wordsAbove`: them above the picture, centred, the whole banner one link (a sale's
   * card, with a card border). `wordsBelow`: them under the picture, centred, the whole banner one link;
   * on a colour of their own (`wordsBackgroundColor`), or in a card over the picture's foot (`wordsOverlap`).
   */
  layout?: TEnum<"picture" | "wordsOver" | "wordsBeside" | "wordsAbove" | "wordsBelow">;
  /** Which side the picture takes in `wordsBeside`: `left` (default) or `right`. */
  picturePosition?: TEnum<"left" | "right">;
  /** Empty hides each. */
  heading?: TText;
  subheading?: TText;
  buttonLabel?: TText;
  /**
   * Where the words sit over the picture: its `bottom` (default), its `top`, or its `middle`, halfway
   * down (a thin strip's words).
   */
  wordsPosition?: TEnum<"top" | "middle" | "bottom">;
  /** How far the words sit from the top or bottom edge, 0–300 (default 24). Not in the middle. */
  wordsOffset?: TNumber;
  /** Default: centred over, above or under the picture; left beside it, or with the button beside the words. */
  wordsAlign?: TEnum<"left" | "center">;
  /**
   * Round the words. Default: 16 at the sides over the picture; 16 on the inner side beside it; 16
   * under them above it, between them and the picture; 16 above them under it, or, on a colour or in a
   * card, 12 above and below and 16 at the sides (and the card 16 in from the picture's sides).
   */
  wordsSpacing?: TSpacing;
  /**
   * Under the picture (`wordsBelow`): how far the words rise over its foot as a card, 0–160 (default 0:
   * under it). The card is the words' colour, else the page's.
   */
  wordsOverlap?: TNumber;
  /** Behind the words under the picture (`wordsBelow`), joined to its foot. Default, or `transparent`: none. */
  wordsBackgroundColor?: TColor;
  /** Between the heading and the line, 0–24 (default 4). */
  wordsGap?: TNumber;
  /** Before the button: above it, or at its left beside the words; 0–40 (default 10). */
  buttonGap?: TNumber;
  /** The heading's lines: "0" (default) for no limit, else 1–3. */
  headingLines?: TEnum<"0" | "1" | "2" | "3">;
  /** Default: the theme's onPrimary over the picture, its onBackground elsewhere. */
  headingColor?: TColor;
  headingTypography?: TTypography;
  /** Default: as the heading. */
  subheadingColor?: TColor;
  subheadingTypography?: TTypography;
  /** Default: the theme's primary. */
  buttonColor?: TColor;
  /** Default: the theme's onPrimary. */
  buttonTextColor?: TColor;
  /** Default: none. */
  buttonBorderColor?: TColor;
  /** 0–2 (default 0, none). */
  buttonBorderWidth?: TNumber;
  /** 0–24 (default 0, square). */
  buttonCornerRadius?: TNumber;
  /** `fit` (default) its words, or the `full` width of the words. */
  buttonWidth?: TEnum<"fit" | "full">;
  /**
   * The button `below` the words (default), or `beside` them at their right. Over, above or under the
   * picture; beside the picture it stays under the words.
   */
  buttonPosition?: TEnum<"below" | "beside">;
  buttonTypography?: TTypography;
  /** A dark fade over the picture: `none` (default), from `scrimStart` down to the `bottom`, the `full` height, or a
   * flat `tint` of `scrimColor` over the whole picture (fleet-lift-2, Ob `40e04e5`). */
  scrim?: TEnum<"none" | "bottom" | "full" | "tint">;
  /** The fade's or tint's colour, a `#rrggbb` or a theme colour. Default: black. */
  scrimColor?: TColor;
  /** The fade's darkness at the foot, 0–1 (default 0.5). */
  scrimOpacity?: TNumber;
  /** Where a `bottom` fade starts, as a share of the height, 0–0.9 (default 0.5). */
  scrimStart?: TNumber;
  /** The banner's ground beside the picture (`wordsBeside`), and behind the words and picture above or under it. Default: none. */
  backgroundColor?: TColor;
  /**
   * A small logo on a tag in a corner of the picture: an https:// address or a picture inside the app's
   * code. Empty (the default), or anything else: none. It draws once its shape is known.
   */
  logoUrl?: TImage;
  /** Which corner of the picture: `topLeft` (default), `topRight`, `bottomLeft` or `bottomRight`. */
  logoPosition?: TEnum<"topLeft" | "topRight" | "bottomLeft" | "bottomRight">;
  /** How wide the logo draws, 40–200 (default 80). Its height follows from its shape. */
  logoWidth?: TNumber;
  /** The tag behind the logo. Default: the theme's background. */
  logoBackgroundColor?: TColor;

  /** A tap on a banner that links a collection: the screen opens it, by its handle. */
  onPress?: (collectionHandle: string) => void;
  /** A tap on a banner that links a page (https): the screen opens the page. */
  onPressUrl?: (url: string) => void;
  /** A tap on a banner that links a product: the screen opens it, by its handle. */
  onOpenProduct?: (productHandle: string) => void;
  /** A tap on a banner that links one of the app's screens: the screen opens it, by its name. */
  onOpenScreen?: (screen: string) => void;
  /** With `subscribeOnTap`, a guest's tap: the screen starts the app's sign-in (sdk-shopify's `useSignIn().start`). */
  onSignIn?: () => void;
}

const DEFAULTS = {
  accessibilityLabel: "Banner",
  aspectRatio: 0.69,
  subscribed: "You're subscribed to our emails.",
  subscribeFailed: "We couldn't subscribe you. Please try again.",
};

/**
 * How long after a guest's tap their sign-in still subscribes them: long enough to type a code from an email,
 * short enough that a sign-in much later, for something else, never does.
 */
const SIGN_IN_TO_SUBSCRIBE_MS = 10 * 60 * 1000;

/** The logo tag's logo: how wide it draws, and the shapes it is held to. */
const LOGO_WIDTH = { min: 40, max: 200, default: 80 };
const LOGO_SHAPE = { min: 0.25, max: 10 };

const SPACING: TSpacing = {};

const SPACING_SIDES = [
  "paddingTop", "paddingRight", "paddingBottom", "paddingLeft",
  "marginTop", "marginRight", "marginBottom", "marginLeft",
] as const;

/**
 * The PM's spacing over this tile's own, side by side. A side left empty keeps the default, and so
 * does one that isn't a number of 0 or more: a bad value can spoil the layout but never the app.
 */
function spacingStyle(requestedSpacing: TSpacing | undefined, defaults: TSpacing): TSpacing {
  const merged: TSpacing = { ...defaults };
  for (const side of SPACING_SIDES) {
    const sideValue: unknown = requestedSpacing?.[side];
    const asNumber = typeof sideValue === "string" && sideValue.trim() !== "" ? Number(sideValue) : sideValue;
    if (typeof asNumber === "number" && Number.isFinite(asNumber) && asNumber >= 0) merged[side] = asNumber;
  }
  return merged;
}

/** A number in range, or the fallback when it isn't a number (a publish may send "2" or words). */
function numberInRange(value: unknown, min: number, max: number, fallback: number): number {
  const asNumber = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
  return typeof asNumber === "number" && Number.isFinite(asNumber) ? Math.min(max, Math.max(min, asNumber)) : fallback;
}


/**
 * A shape's width over its height, held to min–max: a "W:H" shape from the dashboard's aspect-ratio
 * control, or a plain number, as published before the control (2026-10-27). Anything else: the fallback.
 */
function shapeOf(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value === "string" && value.includes(":")) {
    const [width, height] = value.split(":").map(Number);
    return width > 0 && height > 0 ? Math.min(max, Math.max(min, width / height)) : fallback;
  }
  return numberInRange(value, min, max, fallback);
}

/** Only an https:// address or a picture in the code can be drawn; anything else is no picture. */
function drawableAddress(imageUrl: unknown): string | null {
  if (typeof imageUrl !== "string") return null;
  const address = imageUrl.trim();
  return /^https:\/\//i.test(address) || /^data:image\//i.test(address) ? address : null;
}

/** Words the PM set, trimmed; anything else is none. */
const wordsOf = (value: unknown) => (typeof value === "string" ? value.trim() : "");

/** `subscribeOnTap`'s side of the gate: where the banner's tap goes, and what it says. */
interface SubscribeOnTap {
  /** Set by the gate: subscribes, or starts a guest's sign-in. False when it can't (a guest and no `onSignIn`). */
  tap: MutableRefObject<(() => boolean) | null>;
  onSignIn?: () => void;
  subscribedMessage: string;
  failedMessage: string;
}

/**
 * `hideWhenSubscribed` on (fleet-lift-2 story 28, lifted from Velvet Noire `3bedc58`, SUP-970, as Ob's Home has it):
 * nothing while the session restores or for an email subscriber, else the banner. After a tap (`opened`), the next
 * focus reads the shopper again, once; a failed read is swallowed and the banner stays. Mounted only when the option
 * is on, so a banner without it never reads the shopper or the screen's focus.
 *
 * With `subscribeOnTap` (`subscription`), the tap is this gate's: a signed-in shopper is subscribed on the spot; a
 * guest's tap starts the sign-in and remembers it for `SIGN_IN_TO_SUBSCRIBE_MS`, and the sign-in completing within
 * that subscribes them. Coming back to the screen still signed out (the sign-in page closed) forgets it.
 */
function HiddenWhenSubscribed({
  opened,
  subscription,
  children,
}: {
  opened: MutableRefObject<boolean>;
  subscription?: SubscribeOnTap;
  children: ReactElement;
}) {
  const { restoring, loggedIn, customer, refresh, updateProfile } = useCustomer();
  /** When a guest tapped to subscribe, until their sign-in completes or they come back without one. */
  const signInAskedAt = useRef<number | null>(null);
  const subscribing = useRef(false);
  const signedIn = useRef(loggedIn);
  useEffect(() => {
    signedIn.current = loggedIn;
  }, [loggedIn]);

  useFocusEffect(
    useCallback(() => {
      // Back on the screen still signed out (the sign-in page closed): the shopper backed out.
      if (signInAskedAt.current !== null && !signedIn.current) signInAskedAt.current = null;
      if (!opened.current) return;
      opened.current = false;
      refresh().catch(() => undefined);
    }, [opened, refresh]),
  );

  const subscribedMessage = subscription?.subscribedMessage ?? "";
  const failedMessage = subscription?.failedMessage ?? "";
  const subscribe = useCallback(async () => {
    if (subscribing.current) return;
    subscribing.current = true;
    // Never throws; true once Shopify took it, with `customer` showing it, so the banner hides.
    const done = await updateProfile({ acceptsMarketing: true });
    subscribing.current = false;
    showToast(done ? subscribedMessage : failedMessage, done ? "success" : "error");
  }, [updateProfile, subscribedMessage, failedMessage]);

  // A guest's sign-in, asked for by a tap, has completed: subscribe them (unless they already are).
  useEffect(() => {
    const askedAt = signInAskedAt.current;
    if (!loggedIn || !customer || askedAt === null) return;
    signInAskedAt.current = null;
    if (Date.now() - askedAt <= SIGN_IN_TO_SUBSCRIBE_MS && customer.acceptsMarketing !== true) void subscribe();
  }, [loggedIn, customer, subscribe]);

  const onSignIn = subscription?.onSignIn;
  const tapRef = subscription?.tap;
  useEffect(() => {
    if (!tapRef) return;
    tapRef.current = () => {
      if (signedIn.current) {
        void subscribe();
        return true;
      }
      if (!onSignIn) return false;
      signInAskedAt.current = Date.now();
      onSignIn();
      return true;
    };
    return () => {
      tapRef.current = null;
    };
  }, [tapRef, onSignIn, subscribe]);

  return restoring || customer?.acceptsMarketing === true ? null : children;
}

/** The callbacks a tap goes through, one for each kind of link. */
interface LinkOpeners {
  onPress?: (collectionHandle: string) => void;
  onPressUrl?: (url: string) => void;
  onOpenProduct?: (productHandle: string) => void;
  onOpenScreen?: (screen: string) => void;
}

/**
 * What a tap does: opens the link's destination through the callback for its kind. Null when it opens
 * nothing: no link, an empty destination, a page that isn't https, or no callback for that kind.
 */
function tapFor(link: TLink | null | undefined, open: LinkOpeners): (() => void) | null {
  if (!link || typeof link !== "object") return null;
  const { onPress, onPressUrl, onOpenProduct, onOpenScreen } = open;
  if (link.type === "collection") {
    const handle = wordsOf(link.handle);
    return handle && onPress ? () => onPress(handle) : null;
  }
  if (link.type === "product") {
    const handle = wordsOf(link.handle);
    return handle && onOpenProduct ? () => onOpenProduct(handle) : null;
  }
  if (link.type === "page") {
    const url = wordsOf(link.url);
    return /^https:\/\//i.test(url) && onPressUrl ? () => onPressUrl(url) : null;
  }
  if (link.type === "screen") {
    const screen = wordsOf(link.screen);
    return screen && onOpenScreen ? () => onOpenScreen(screen) : null;
  }
  return null;
}

/**
 * The link that the fields before `link` make, for values published before it (2026-10-27), chosen as a
 * tap chose before: an https page, else a product, else a collection, each only when the screen can open
 * it. Null when none is.
 */
function linkFromOldFields(linkUrl: unknown, productHandle: unknown, collectionHandle: unknown, open: LinkOpeners): TLink | null {
  const url = wordsOf(linkUrl);
  if (/^https:\/\//i.test(url) && open.onPressUrl) return { type: "page", url };
  if (wordsOf(productHandle) && open.onOpenProduct) return { type: "product", handle: wordsOf(productHandle) };
  if (wordsOf(collectionHandle) && open.onPress) return { type: "collection", handle: wordsOf(collectionHandle) };
  return null;
}

/**
 * The logo's width over its height, measured from the picture: nothing until it is known, so the logo
 * never draws at a wrong size and then jumps.
 */
function useLogoShape(address: string | null): number | null {
  const [measuredShape, setMeasuredShape] = useState<{ address: string; shape: number } | null>(null);
  useEffect(() => {
    if (!address) return;
    let stillMounted = true;
    Image.getSize(
      address,
      (pictureWidth, pictureHeight) => {
        if (stillMounted && pictureWidth > 0 && pictureHeight > 0) setMeasuredShape({ address, shape: pictureWidth / pictureHeight });
      },
      () => undefined,
    );
    return () => {
      stillMounted = false;
    };
  }, [address]);
  if (!address || measuredShape?.address !== address) return null;
  return Math.min(LOGO_SHAPE.max, Math.max(LOGO_SHAPE.min, measuredShape.shape));
}

/**
 * One picture across the screen at its own shape, so nothing below it jumps when it loads, alone or
 * with words: over the picture, above or under it (the whole banner one link), or beside it (the button
 * the link). A tap reports the banner's `link` (a collection, a product, a page or a screen) through the
 * callback for its kind, and the screen opens it. A card border (`cardBorderWidth`) frames the whole banner, the
 * spacing's padding inside it. A small logo can sit on a tag in a corner of the picture. Without a
 * picture it draws nothing.
 */
export default function ImageBanner01({
  imageUrl,
  aspectRatio,
  accessibilityLabel,
  link,
  collectionHandle,
  linkUrl,
  productHandle,
  hide = false,
  hideWhenSubscribed = false,
  subscribeOnTap = false,
  subscribedMessage,
  subscribeFailedMessage,
  cornerRadius,
  spacing,
  cardBorderWidth = 0,
  cardBorderColor,
  layout = "picture",
  picturePosition = "left",
  heading,
  subheading,
  buttonLabel,
  wordsPosition = "bottom",
  wordsOffset,
  wordsAlign,
  wordsSpacing,
  wordsGap,
  buttonGap,
  headingLines = "0",
  headingColor,
  headingTypography,
  subheadingColor,
  subheadingTypography,
  buttonColor,
  buttonTextColor,
  buttonBorderColor,
  buttonBorderWidth,
  buttonCornerRadius,
  buttonWidth = "fit",
  buttonPosition = "below",
  buttonTypography,
  scrim = "none",
  scrimColor,
  scrimOpacity,
  scrimStart,
  backgroundColor,
  wordsOverlap,
  wordsBackgroundColor,
  logoUrl,
  logoPosition = "topLeft",
  logoWidth,
  logoBackgroundColor,
  onPress,
  onPressUrl,
  onOpenProduct,
  onOpenScreen,
  onSignIn,
}: ImageBanner01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const address = drawableAddress(imageUrl);
  const logoAddress = drawableAddress(logoUrl);
  // Before the early return, so hiding never changes the hook order.
  const logoShape = useLogoShape(hide || !address ? null : logoAddress);
  // hideWhenSubscribed: a tap marks the banner opened, for the next focus to read the shopper again (story 28).
  const opened = useRef(false);
  // subscribeOnTap: the gate sets what a tap does (subscribe, or a guest's sign-in).
  const subscribeTap = useRef<(() => boolean) | null>(null);
  if (hide) return null;
  // Nothing to show: a placeholder a PM can see and fill on the dev Live Layer, nothing on prod (2026-10-19).
  if (!address) return <EmptyTilePlaceholder tileName="ImageBanner01" height={200} message="Add a picture in the dashboard" />;

  const mode =
    layout === "wordsOver" || layout === "wordsBeside" || layout === "wordsAbove" || layout === "wordsBelow" ? layout : "picture";
  const shape = shapeOf(aspectRatio, 0.25, 10, DEFAULTS.aspectRatio);
  const radius = numberInRange(cornerRadius, 0, 24, 0);
  const headingWords = mode === "picture" ? "" : wordsOf(heading);
  const lineWords = mode === "picture" ? "" : wordsOf(subheading);
  const buttonWords = mode === "picture" ? "" : wordsOf(buttonLabel);
  const label = wordsOf(accessibilityLabel) || headingWords || DEFAULTS.accessibilityLabel;
  // Where a tap goes: the banner's link, or, while it has none, what the fields before it said.
  const subscribes = subscribeOnTap === true;
  const subscriberGated = hideWhenSubscribed === true || subscribes;
  const marked = <T,>(open: ((value: T) => void) | undefined) =>
    subscriberGated && open
      ? (value: T) => {
          opened.current = true;
          open(value);
        }
      : open;
  const openers = { onPress: marked(onPress), onPressUrl: marked(onPressUrl), onOpenProduct: marked(onOpenProduct), onOpenScreen: marked(onOpenScreen) };
  const subscription: SubscribeOnTap | undefined = subscribes
    ? {
        tap: subscribeTap,
        onSignIn,
        subscribedMessage: wordsOf(subscribedMessage) || DEFAULTS.subscribed,
        failedMessage: wordsOf(subscribeFailedMessage) || DEFAULTS.subscribeFailed,
      }
    : undefined;
  const gated = (banner: ReactElement) =>
    subscriberGated ? (
      <HiddenWhenSubscribed opened={opened} subscription={subscription}>
        {banner}
      </HiddenWhenSubscribed>
    ) : (
      banner
    );
  const linkTap = tapFor(link !== undefined ? link : linkFromOldFields(linkUrl, productHandle, collectionHandle, openers), openers);
  // subscribeOnTap: the tap subscribes; a guest with no sign-in to start falls back to the link.
  const tap = subscribes
    ? () => {
        if (!subscribeTap.current?.()) linkTap?.();
      }
    : linkTap;

  const over = mode === "wordsOver";
  const above = mode === "wordsAbove";
  const below = mode === "wordsBelow";
  // The button at the words' right: over, above or under the picture, with words to sit beside.
  const buttonBeside = buttonPosition === "beside" && mode !== "wordsBeside" && !!buttonWords && !!(headingWords || lineWords);
  const centred = wordsAlign === "center" || (wordsAlign !== "left" && (over || above || below) && !buttonBeside);
  const lines = Math.round(numberInRange(headingLines, 0, 3, 0));
  const headingInk = getThemeValue(headingColor, over ? "colors.onPrimary" : "colors.onBackground");
  const lineInk = getThemeValue(subheadingColor, headingInk);
  const ground = getThemeValue(backgroundColor);
  const groundStyle = ground ? { backgroundColor: ground } : {};
  const borderWidth = numberInRange(buttonBorderWidth, 0, 2, 0);
  const full = buttonWidth === "full";
  const button = buttonWords ? (
    <View
      style={[
        styles.button,
        {
          backgroundColor: getThemeValue(buttonColor, "colors.primary"),
          borderRadius: numberInRange(buttonCornerRadius, 0, 24, 0),
          borderWidth,
          // Without a colour of the PM's the border draws nothing.
          borderColor: borderWidth ? getThemeValue(buttonBorderColor) || "transparent" : "transparent",
          alignSelf: buttonBeside ? "center" : full ? "stretch" : centred ? "center" : "flex-start",
          ...(buttonBeside ? { marginLeft: numberInRange(buttonGap, 0, 40, 10) } : { marginTop: numberInRange(buttonGap, 0, 40, 10) }),
        },
      ]}
    >
      <Text
        allowFontScaling={fontScaling}
        numberOfLines={1}
        style={[styles.centred, { color: getThemeValue(buttonTextColor, "colors.onPrimary") }, text("body", { size: 14 }, buttonTypography)]}
      >
        {buttonWords}
      </Text>
    </View>
  ) : null;
  const headingAndLine = (
    <>
      {headingWords ? (
        <Text
          allowFontScaling={fontScaling}
          numberOfLines={lines || undefined}
          style={[centred && styles.centred, { color: headingInk }, text("heading", { size: 24, weight: "700" }, headingTypography)]}
        >
          {headingWords}
        </Text>
      ) : null}
      {lineWords ? (
        <Text
          allowFontScaling={fontScaling}
          style={[
            centred && styles.centred,
            { color: lineInk, marginTop: headingWords ? numberInRange(wordsGap, 0, 24, 4) : 0 },
            text("body", { size: 16 }, subheadingTypography),
          ]}
        >
          {lineWords}
        </Text>
      ) : null}
    </>
  );
  const words = buttonBeside ? (
    // The heading and line in a column, the button at its right.
    <View style={styles.wordsAndButton}>
      <View style={[styles.wordsColumn, { alignItems: centred ? "center" : "flex-start" }]}>{headingAndLine}</View>
      {button}
    </View>
  ) : headingWords || lineWords || button ? (
    <>
      {headingAndLine}
      {button}
    </>
  ) : null;

  const pictureImage = (corners: number) => (
    <Image
      source={{ uri: address }}
      resizeMode="cover"
      style={[styles.picture, { aspectRatio: shape, borderRadius: corners }]}
    />
  );
  const image = pictureImage(radius);

  // The logo's tag, in its corner of the picture, rounded where the picture is.
  const logoAt = logoPosition === "topRight" || logoPosition === "bottomLeft" || logoPosition === "bottomRight" ? logoPosition : "topLeft";
  const logoTag =
    logoAddress && logoShape ? (
      <View
        pointerEvents="none"
        style={[
          styles.logoTag,
          logoAt === "topLeft" && { top: 0, left: 0, borderTopLeftRadius: radius },
          logoAt === "topRight" && { top: 0, right: 0, borderTopRightRadius: radius },
          logoAt === "bottomLeft" && { bottom: 0, left: 0, borderBottomLeftRadius: radius },
          logoAt === "bottomRight" && { bottom: 0, right: 0, borderBottomRightRadius: radius },
          { backgroundColor: getThemeValue(logoBackgroundColor, "colors.background") },
        ]}
      >
        <Image
          source={{ uri: logoAddress }}
          resizeMode="contain"
          style={{ width: numberInRange(logoWidth, LOGO_WIDTH.min, LOGO_WIDTH.max, LOGO_WIDTH.default), aspectRatio: logoShape }}
        />
      </View>
    ) : null;
  /** The picture with its logo tag over it, when it has one. */
  const withLogo = (picture: ReactNode) =>
    logoTag ? (
      <View>
        {picture}
        {logoTag}
      </View>
    ) : (
      picture
    );
  const fade = numberInRange(scrimOpacity, 0, 1, 0.5);
  // Only a colour the PM set, and only one withAlpha can fade (#rgb / #rrggbb): an rgb(), rgba() or #rrggbbaa
  // would come back unchanged and draw opaque. Unset or such a colour: the fade keeps its own black, the tint black too.
  const setInk = getThemeValue(scrimColor);
  const fadeInk = setInk && withAlpha(setInk, 0) !== setInk ? setInk : undefined;
  const shade = !over || fade <= 0 ? null : scrim === "tint" ? (
      <View
        pointerEvents="none"
        testID="banner-tint"
        style={[StyleSheet.absoluteFill, { backgroundColor: withAlpha(fadeInk ?? "#000000", fade), borderRadius: radius }]}
      />
    ) : scrim === "bottom" || scrim === "full" ? (
      <LinearGradient
        pointerEvents="none"
        colors={
          fadeInk
            ? [withAlpha(fadeInk, 0) as string, withAlpha(fadeInk, fade) as string]
            : ["rgba(0,0,0,0)", `rgba(0,0,0,${fade})`]
        }
        locations={[scrim === "full" ? 0 : numberInRange(scrimStart, 0, 0.9, 0.5), 1]}
        style={[StyleSheet.absoluteFill, { borderRadius: radius }]}
      />
    ) : null;

  // The card round the whole banner sits on the view that carries the spacing: its padding is inside the
  // border, its margin outside, its corners the picture's. No border (the default) leaves the spacing as it was.
  const cardWidth = numberInRange(cardBorderWidth, 0, 4, 0);
  const outer = {
    ...spacingStyle(spacing, SPACING),
    ...(cardWidth > 0 ? { borderWidth: cardWidth, borderColor: getThemeValue(cardBorderColor, "#E2E2E2"), borderRadius: radius } : {}),
  };
  const linked = (content: ReactNode, style: object, name: string) =>
    tap ? (
      <Pressable accessibilityRole={subscribes ? "button" : "link"} accessibilityLabel={name} onPress={tap} style={({ pressed }) => [style, pressed && styles.pressed]}>
        {content}
      </Pressable>
    ) : (
      <View accessible accessibilityRole="image" accessibilityLabel={name} style={style}>
        {content}
      </View>
    );

  if (mode === "wordsBeside") {
    const column = spacingStyle(wordsSpacing, picturePosition === "right" ? { paddingRight: 16 } : { paddingLeft: 16 });
    return gated(
      <View
        style={[
          outer,
          styles.beside,
          picturePosition === "right" && styles.besideReversed,
          groundStyle,
        ]}
      >
        <View style={styles.half} accessible accessibilityRole="image" accessibilityLabel={label}>
          {withLogo(image)}
        </View>
        <View style={[styles.half, column, { alignItems: centred ? "center" : "flex-start" }]}>
          {headingAndLine}
          {/* Beside the picture only the button is a link; without one the words are words. */}
          {button ? linked(button, full ? styles.fullWidth : {}, buttonWords) : null}
        </View>
      </View>
    );
  }

  if (above) {
    // The words, then the picture under them; the whole banner one link (a sale's card).
    const wordsBlock = spacingStyle(wordsSpacing, { paddingBottom: 16 });
    return gated(
      linked(
        <>
          {words ? <View style={[wordsBlock, { alignItems: centred ? "center" : "flex-start" }]}>{words}</View> : null}
          {withLogo(image)}
        </>,
        { ...outer, ...groundStyle },
        label,
      ),
    );
  }

  if (below) {
    // The picture, then the words under it; the whole banner one link. On a colour of their own the words
    // are a box joined to the picture's foot, rounded with it; risen over its foot, a card in from its sides.
    const overlap = numberInRange(wordsOverlap, 0, 160, 0);
    const card = overlap > 0;
    // A colour of the PM's puts the words on it; a card is on the page's colour without one. `transparent`
    // (what a layout writes for none) is no colour.
    const chosenFill = getThemeValue(wordsBackgroundColor);
    const wordsFill = chosenFill && chosenFill !== "transparent" ? chosenFill : "";
    const onColour = card || !!wordsFill;
    const joined = onColour && !card;
    const boxRoom: TSpacing = { paddingTop: 12, paddingRight: 16, paddingBottom: 12, paddingLeft: 16 };
    const wordsBlock = spacingStyle(wordsSpacing, card ? { ...boxRoom, marginRight: 16, marginLeft: 16 } : onColour ? boxRoom : { paddingTop: 16 });
    const wordsUnder = words ? (
      <View
        style={[
          wordsBlock,
          { alignItems: centred ? "center" : "flex-start" },
          onColour ? { backgroundColor: wordsFill || getThemeValue("colors.background") } : null,
          card ? { marginTop: (wordsBlock.marginTop ?? 0) - overlap, borderRadius: radius } : null,
        ]}
      >
        {words}
      </View>
    ) : null;
    const content =
      joined && radius > 0 ? (
        <View style={[styles.joined, { borderRadius: radius }]}>
          {withLogo(pictureImage(0))}
          {wordsUnder}
        </View>
      ) : (
        <>
          {withLogo(joined ? pictureImage(0) : image)}
          {wordsUnder}
        </>
      );
    return gated(linked(content, { ...outer, ...groundStyle }, label));
  }

  const offset = numberInRange(wordsOffset, 0, 300, 24);
  const block = spacingStyle(wordsSpacing, { paddingLeft: 16, paddingRight: 16 });
  const picture =
    words || shade || logoTag ? (
      // Clipped at the picture's edge and corners: words taller than a thin strip are cut there, never
      // drawn over the tile below.
      <View style={[styles.overPicture, { borderRadius: radius }]}>
        {image}
        {shade}
        {logoTag}
        {words ? (
          <View
            pointerEvents="none"
            style={[
              styles.words,
              block,
              wordsPosition === "middle" ? styles.wordsInMiddle : wordsPosition === "top" ? { top: offset } : { bottom: offset },
              { alignItems: centred ? "center" : "flex-start" },
            ]}
          >
            {words}
          </View>
        ) : null}
      </View>
    ) : (
      image
    );
  return gated(linked(picture, outer, label));
}

const styles = StyleSheet.create({
  picture: { width: "100%", overflow: "hidden" },
  // The picture with what lies over it (words, fade, logo), cut at its edge.
  overPicture: { overflow: "hidden" },
  words: { position: "absolute", left: 0, right: 0 },
  // Halfway down the picture: the words' box as tall as the picture, its words centred in it.
  wordsInMiddle: { top: 0, bottom: 0, justifyContent: "center" },
  centred: { textAlign: "center" },
  button: { paddingVertical: 12, paddingHorizontal: 20 },
  beside: { flexDirection: "row", alignItems: "center" },
  besideReversed: { flexDirection: "row-reverse" },
  half: { flex: 1 },
  fullWidth: { alignSelf: "stretch" },
  pressed: { opacity: 0.85 },
  wordsAndButton: { flexDirection: "row", alignItems: "center", alignSelf: "stretch" },
  wordsColumn: { flex: 1 },
  // The picture and the words' box under it, as one piece with the picture's corners.
  joined: { overflow: "hidden" },
  logoTag: { position: "absolute", paddingVertical: 6, paddingHorizontal: 10 },
});
