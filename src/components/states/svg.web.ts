import { createElement, type ComponentType } from "react";
import type * as Native from "react-native-svg";

/**
 * The browser's own shapes: react-native-svg's web build needs `@react-native/assets-registry`, which React Native
 * no longer ships (0.87+), so Tile's web preview stopped at it (tile-cli 0.4.0, 2026-12-28). Phones never load this file.
 */
const shape = <Shape,>(tag: string) =>
  (({ accessibilityElementsHidden, importantForAccessibility, ...props }: Record<string, unknown>) =>
    createElement(tag, accessibilityElementsHidden || importantForAccessibility ? { ...props, "aria-hidden": true } : props)) as unknown as Shape;

export const Svg = shape<ComponentType<Native.SvgProps>>("svg");
export const Circle = shape<ComponentType<Native.CircleProps>>("circle");
export const G = shape<ComponentType<Native.GProps>>("g");
export const Path = shape<ComponentType<Native.PathProps>>("path");
