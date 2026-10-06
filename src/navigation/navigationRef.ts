import { createNavigationContainerRef, type ParamListBase } from "@react-navigation/native";

/** For code outside the navigator: analytics, push handling, picture-in-picture. */
export const navigationRef = createNavigationContainerRef<ParamListBase>();
