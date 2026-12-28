import { StackActions, type NavigationProp, type ParamListBase } from "@react-navigation/native";

/** The tabs, by the page each opens on. */
const TAB_OF = { Home: "HomeTab", CollectionsList: "CollectionsListTab", Cart: "CartTab", Account: "AccountTab" } as const;

/**
 * What `navigate("Tabs", …)` takes to show a tab on its own page, whatever that tab had open:
 * `nav.navigate("Tabs", tabPage("Home"))`.
 */
export const tabPage = (page: keyof typeof TAB_OF) => ({ screen: TAB_OF[page], params: { screen: page, pop: true } });

/** From a page over the tabs (the variant sheet): closes it and opens a page in the tab the shopper is in. */
export function openInTab(nav: NavigationProp<ParamListBase>, page: string, params?: object) {
  const tabs = nav.getState()?.routes.find((route) => route.name === "Tabs")?.state;
  const tab = tabs?.routes[tabs.index ?? 0]?.name ?? TAB_OF.Home;
  nav.dispatch(StackActions.popTo("Tabs", { screen: tab, params: { screen: page, params } }));
}

/**
 * Opens a screen a link names (a menu row, a banner). A tab's own page (All categories) is in its tab, not in the
 * history of the tab the shopper is in, where `navigate` wouldn't find it. The cart is in every tab's.
 */
export function openScreenByName(nav: Pick<NavigationProp<ParamListBase>, "navigate">, screen: string) {
  if (screen === "Home" || screen === "CollectionsList" || screen === "Account") nav.navigate("Tabs", tabPage(screen));
  else nav.navigate(screen);
}
