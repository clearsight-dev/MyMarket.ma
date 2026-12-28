import type { Product } from "@tiledev/sdk-shopify";
import { Image } from "@tiledev/react-native-performant-image";
import { StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";

/** One colour a product comes in, and how its circle is filled. */
export interface ColorChoice {
  name: string;
  /** A colour the phone knows by this name ("Navy", "Sky Blue"), or null. */
  fill: string | null;
  /** A photo of the product in this colour (its variant's), for a colour with no known name. */
  photoUrl: string | null;
}

/**
 * The colour names React Native draws (CSS's named colours), lower case with no spaces. A colour value
 * that is one of them ("Navy", "Sky Blue", "Dark Gray") fills its circle; any other ("Mustard",
 * "Multi") shows its variant's photo instead.
 */
const NAMED_COLORS = new Set(
  (
    "aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood " +
    "cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray " +
    "darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen " +
    "darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue " +
    "firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew " +
    "hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan " +
    "lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray " +
    "lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue " +
    "mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred " +
    "midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid " +
    "palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple " +
    "rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue " +
    "slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white " +
    "whitesmoke yellow yellowgreen"
  ).split(" "),
);

/** The phone's name for a colour value, or null when it doesn't know it. */
export function namedColor(value: string): string | null {
  const key = value.toLowerCase().replace(/[\s_-]+/g, "");
  return NAMED_COLORS.has(key) ? key : null;
}

/**
 * The colours a product comes in, in its option's order: the first option whose name is one of
 * `optionNames` ("Color, Colour", any case). Empty when it has none.
 */
export function colorChoicesOf(product: Product, optionNames: string): ColorChoice[] {
  const wanted = optionNames
    .split(",")
    .map((name) => name.trim().toLowerCase())
    .filter(Boolean);
  const option = product.options.find((candidate) => wanted.includes(candidate.name.toLowerCase()));
  if (!option) return [];
  return option.values.map((value) => {
    const variant = product.variants.find((candidate) =>
      candidate.selectedOptions.some((selected) => selected.name === option.name && selected.value === value),
    );
    return { name: value, fill: namedColor(value), photoUrl: variant?.image?.url ?? null };
  });
}

export interface ColorCirclesProps {
  choices: ColorChoice[];
  /** Circles drawn; the rest are counted in `moreLabel`. */
  maxCircles: number;
  /** After the circles when there are more colours: `{count}` becomes how many more. */
  moreLabel: string;
  /** What a screen reader says: `{count}` becomes how many colours and `{names}` their names. */
  accessibilityLabel: string;
  /** Diameter, in points. */
  size: number;
  borderColor: string;
  emptyColor: string;
  textColor: string;
}

/**
 * The colours a product comes in, as overlapping circles beside its price, with "+N" for the rest:
 * each filled with its colour, or its variant's photo when the phone doesn't know the colour's name.
 * Read as one line by a screen reader. Nothing for a product in one colour or none.
 */
export function ColorCircles({ choices, maxCircles, moreLabel, accessibilityLabel, size, borderColor, emptyColor, textColor }: ColorCirclesProps) {
  const { text, fontScaling } = useTheme();
  if (choices.length < 2) return null;
  const shown = choices.slice(0, maxCircles);
  const more = choices.length - shown.length;
  const label = accessibilityLabel
    .split("{count}")
    .join(String(choices.length))
    .split("{names}")
    .join(choices.map((choice) => choice.name).join(", "));
  return (
    <View accessible accessibilityLabel={label} style={styles.row}>
      {shown.map((choice, index) => (
        <View
          key={choice.name}
          style={[
            styles.circle,
            {
              width: size,
              height: size,
              borderRadius: size / 2,
              borderColor,
              backgroundColor: choice.fill ?? emptyColor,
              marginLeft: index === 0 ? 0 : -size / 3,
            },
          ]}
        >
          {!choice.fill && choice.photoUrl ? (
            <Image source={{ uri: choice.photoUrl }} style={StyleSheet.absoluteFill} resizeMode="cover" transition={0} />
          ) : null}
        </View>
      ))}
      {more > 0 ? (
        <Text allowFontScaling={fontScaling} style={[styles.more, { color: textColor }, text("body", { size: 11 })]}>
          {moreLabel.split("{count}").join(String(more))}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", flexShrink: 0 },
  circle: { borderWidth: 1, overflow: "hidden" },
  more: { marginLeft: 3, alignSelf: "flex-start" },
});
