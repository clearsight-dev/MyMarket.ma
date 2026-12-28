import type { ReactNode } from "react";
import Svg, { Circle, G, Path } from "react-native-svg";
import { useTheme } from "@/core/providers";

/**
 * The pictures of the empty cart, wishlist, search, product list and missing product: one line drawing in the brand's
 * primary colour with an orange accent (the logo's), on a soft circle of the primary. Decoration only: the words under
 * them say what the state is. A picture set in the dashboard takes their place.
 */
const ACCENT = "#E8890C";
const ROUND = { strokeLinecap: "round", strokeLinejoin: "round", fill: "none" } as const;

function Picture({ children }: { children: (ink: string) => ReactNode }) {
  const ink = useTheme().getThemeValue("colors.primary");
  return (
    <Svg width={132} height={132} viewBox="0 0 132 132" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Circle cx={66} cy={66} r={64} fill={ink} fillOpacity={0.1} />
      <G stroke={ink} strokeWidth={4} {...ROUND}>
        {children(ink)}
      </G>
    </Svg>
  );
}

export const EmptyCartPicture = () => (
  <Picture>
    {(ink) => (
      <>
        <Path d="M34 44h9l9 38h38l8-28H47" />
        <Circle cx={57} cy={93} r={4.5} fill={ink} stroke="none" />
        <Circle cx={86} cy={93} r={4.5} fill={ink} stroke="none" />
        <Path d="M72 56v14M65 63h14" stroke={ACCENT} />
      </>
    )}
  </Picture>
);

export const EmptyWishlistPicture = () => (
  <Picture>
    {() => (
      <>
        <Path d="M66 96C44 81 36 69 36 57c0-10 8-18 17-18 6 0 11 3 13 8 2-5 7-8 13-8 9 0 17 8 17 18 0 12-8 24-30 39z" />
        <Path d="M88 34c-4-3-6-5-6-7.5 0-2 1.5-3.5 3.5-3.5 1.2 0 2 .6 2.5 1.6.5-1 1.3-1.6 2.5-1.6 2 0 3.5 1.5 3.5 3.5 0 2.5-2 4.5-6 7.5z" fill={ACCENT} stroke="none" />
      </>
    )}
  </Picture>
);

export const EmptySearchPicture = () => (
  <Picture>
    {() => (
      <>
        <Circle cx={60} cy={60} r={22} />
        <Path d="M76 76l18 18" strokeWidth={6} />
        <Path d="M54 55c0-4 3-6.5 6.5-6.5S67 51 67 54.5c0 5-6 5-6 10" stroke={ACCENT} strokeWidth={3.5} />
        <Circle cx={61} cy={71} r={2.4} fill={ACCENT} stroke="none" />
      </>
    )}
  </Picture>
);

/** A supermarket shelf with nothing on it but one orange carton. */
export const EmptyListPicture = () => (
  <Picture>
    {() => (
      <>
        <Path d="M36 34v66M96 34v66M36 62h60M36 90h60" />
        <Path d="M46 48h10M66 48h20M76 77h10" strokeWidth={3} strokeOpacity={0.35} />
        <Path d="M48 88V74l6-6h8l6 6v14M48 74h20" stroke={ACCENT} />
      </>
    )}
  </Picture>
);

/** An open box with nothing in it. */
export const MissingProductPicture = () => (
  <Picture>
    {() => (
      <>
        <Path d="M40 62v28l26 11 26-11V62M66 73v28" />
        <Path d="M40 62l26 11 26-11M40 62l-8 10 26 11 8-10 8 10 26-11-8-10" />
        <Path d="M59 40c0-4 3-6.5 6.5-6.5S72 36 72 39.5c0 5-6 5-6 10" stroke={ACCENT} strokeWidth={3.5} />
        <Circle cx={66} cy={57} r={2.4} fill={ACCENT} stroke="none" />
      </>
    )}
  </Picture>
);
