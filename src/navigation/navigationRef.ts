import { createNavigationContainerRef, type ParamListBase } from "@react-navigation/native";

/** For code outside the navigator: analytics' page views. */
export const navigationRef = createNavigationContainerRef<ParamListBase>();
