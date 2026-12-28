import { Image } from "expo-image";
import { I18nManager, useWindowDimensions, View } from "react-native";
import { tr } from "@/core/language/appText";

type Picture = { default: string };

/**
 * Drawn by scripts/brand/loaders.cjs, the size of the page they stand for. Each is read the first time it is shown, not at launch, and is in the
 * app, so nothing is downloaded.
 */
const PICTURES = {
  plp: { read: () => (require("./loaders/plp") as Picture).default, aspect: 310 / 900 },
  search: { read: () => (require("./loaders/search") as Picture).default, aspect: 390 / 936 },
  pdp: { read: () => (require("./loaders/pdp") as Picture).default, aspect: 390 / 844 },
};

/** The grey outline of a page while it loads, a light sweeping across it. Mirrored in a right-to-left app. */
export function LoadingPicture({ page, beside = 0 }: { page: keyof typeof PICTURES; /** What stands beside it, such as the list's column. */ beside?: number }) {
  const width = useWindowDimensions().width - beside;
  const { read, aspect } = PICTURES[page];
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={tr("Loading")}>
      <Image
        source={{ uri: read() }}
        autoplay
        contentFit="fill"
        cachePolicy="memory"
        style={{ width, height: width / aspect, transform: I18nManager.isRTL ? [{ scaleX: -1 }] : [] }}
      />
    </View>
  );
}
