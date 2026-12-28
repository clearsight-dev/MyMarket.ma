import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, BackHandler, StyleSheet, View } from "react-native";
import { WebView, type WebViewMessageEvent, type WebViewNavigation } from "react-native-webview";
import type {
  ShouldStartLoadRequest,
  WebViewErrorEvent,
  WebViewNavigationEvent,
  WebViewOpenWindowEvent,
  WebViewProgressEvent,
} from "react-native-webview/lib/WebViewTypes";
import { PageMessage } from "./PageMessage";
import {
  DRAWN_ENOUGH,
  LEAST_BAR_PROGRESS,
  LONGEST_COVER_MS,
  hidePartsScript,
  isOfflineError,
  isPageInternal,
  messageFromPage,
  pageTitleOf,
  siteHostOf,
  whereLinkOpens,
  type WebPageViewProps,
} from "./shared";

type Failure = "offline" | "error";

/**
 * The page in a web view (react-native-webview), or a message in its place when it can't load: the
 * offline message when the phone has no connection, else the error message, each with Retry, which
 * draws a new web view on the page from the start (as CheckoutWebView01's Retry does).
 */
export function WebPageView(props: WebPageViewProps) {
  const { url, onCanGoBackChange, onPageTitle, errorText, offlineText, retryLabel, messageColor, buttonColor, buttonTextColor } = props;
  const [failure, setFailure] = useState<Failure | null>(null);
  // Each Retry draws a new web view, which loads the page from the start.
  const [attempt, setAttempt] = useState(0);
  // What the screen was last told, so it hears of a change only once.
  const reportedCanGoBack = useRef(false);

  const reportCanGoBack = (canGoBack: boolean) => {
    if (reportedCanGoBack.current === canGoBack) return;
    reportedCanGoBack.current = canGoBack;
    onCanGoBackChange?.(canGoBack);
  };

  // A new page starts clean.
  useEffect(() => {
    setFailure(null);
  }, [url]);

  const fail = (kind: Failure) => {
    // Nothing to go back to behind the message, and no page whose title the bar could show.
    reportCanGoBack(false);
    onPageTitle?.("");
    setFailure(kind);
  };

  if (failure) {
    return (
      <PageMessage
        message={failure === "offline" ? offlineText : errorText}
        isError
        buttonLabel={retryLabel}
        onPressButton={() => {
          setFailure(null);
          setAttempt((count) => count + 1);
        }}
        messageColor={messageColor}
        buttonColor={buttonColor}
        buttonTextColor={buttonTextColor}
      />
    );
  }

  return <PageInWebView key={`${attempt} ${url}`} {...props} reportCanGoBack={reportCanGoBack} onFail={fail} />;
}

interface PageInWebViewProps extends WebPageViewProps {
  reportCanGoBack: (canGoBack: boolean) => void;
  onFail: (kind: Failure) => void;
}

/**
 * One load of the page: the web view with its loading bar or cover. Drawn afresh for each page and each
 * Retry, so every load starts with the bar at its start and the cover up.
 *
 * - **The bar** (`loadingStyle: "bar"`): a thin line across the top of the page, over it, as wide as
 *   the load has gone (the web view's own progress, a tenth at least so it shows at once); it goes once
 *   the page has loaded, and comes back for each page the shopper opens inside it.
 * - **The cover** (`"cover"`): the page's background with a spinner, over the first page until it is
 *   drawn (`DRAWN_ENOUGH` of its load, or loaded), at most `LONGEST_COVER_MS`.
 * - **The PM's hidden parts** (`hiddenSelectors`): a stylesheet the page gets before it draws
 *   (`hidePartsScript`). The first page also stays covered (the background, no spinner) until the page
 *   says the stylesheet is in, or has loaded, at most `LONGEST_COVER_MS`, so the website's header never
 *   shows for a moment, even on Android, where the script runs as the page starts rather than before
 *   it. A page opened from inside it runs the same script.
 */
function PageInWebView({
  url,
  siteHosts,
  loadingStyle,
  hiddenPartsCss,
  screenOnShow,
  backPressCount,
  onOpenOutside,
  onPageTitle,
  onLoaded,
  rewriteUrl,
  loadingLabel,
  backgroundColor,
  barColor,
  barHeight,
  spinnerColor,
  reportCanGoBack,
  onFail,
}: PageInWebViewProps) {
  // react-native-webview 14.0.1 types WebView's extra props as `undefined` by default, which makes every
  // prop `never` under strict TypeScript; `object` means no extra props.
  const pageRef = useRef<WebView<object>>(null);
  // Whether the web view has an earlier page to go back to (Android's back goes there first).
  const canGoBackInPage = useRef(false);
  // Whether the web view has reported a page yet: on Android, before that, a request for another site is
  // the opening address's redirect (whereLinkOpens).
  const firstPageArrived = useRef(false);
  // Where the opening address landed after its redirects (the store's other domain; Shopify's account
  // pages for an order status page): that is the site too, noted until the first page has loaded.
  const landedHosts = useRef<string[]>([]);
  const firstPageLoaded = useRef(false);
  // The addresses the screen had loaded in place of others, each asked for once.
  const rewritten = useRef<string[]>([]);
  const [address, setAddress] = useState(url);
  // The one just given, until it starts: what the web view says before then is of the page it was stopped on.
  const waitingFor = useRef<string | null>(null);
  // The screen's back presses already gone back for; one made before this load counts as done.
  const backPressesDone = useRef(backPressCount);
  // How far the page under way has loaded, 0–1; null once it has (the bar goes).
  const [progress, setProgress] = useState<number | null>(0);
  const [pageDrawn, setPageDrawn] = useState(false);
  const [partsHidden, setPartsHidden] = useState(false);

  const script = useMemo(() => (hiddenPartsCss ? hidePartsScript(hiddenPartsCss) : undefined), [hiddenPartsCss]);
  const covered = (loadingStyle === "cover" && !pageDrawn) || (!!script && !partsHidden);

  // A page that never reports enough progress, or never says its parts are hidden, still shows.
  useEffect(() => {
    if (!covered) return;
    const timer = setTimeout(() => {
      setPageDrawn(true);
      setPartsHidden(true);
    }, LONGEST_COVER_MS);
    return () => clearTimeout(timer);
  }, [covered]);

  // Android's back button goes back a page inside the web view when it can, while this screen is the one
  // on show; otherwise it is the screen's, which leaves. Its handler runs before the navigator's.
  useEffect(() => {
    if (!screenOnShow) return;
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      if (!canGoBackInPage.current || !pageRef.current) return false;
      pageRef.current.goBack();
      return true;
    });
    return () => subscription.remove();
  }, [screenOnShow]);

  // The screen's own back button, while the page can go back: each new count goes back a page.
  useEffect(() => {
    if (backPressCount === backPressesDone.current) return;
    const pressedAgain = backPressCount > backPressesDone.current;
    backPressesDone.current = backPressCount;
    if (pressedAgain) pageRef.current?.goBack();
  }, [backPressCount]);

  /** The site's hosts: the screen's, the page's own, and where the opening address landed. */
  const siteHostsNow = () => {
    const hosts = [...siteHosts];
    for (const host of [siteHostOf(url), ...landedHosts.current]) if (host && !hosts.includes(host)) hosts.push(host);
    return hosts;
  };

  const noteLanding = (address: unknown) => {
    if (firstPageLoaded.current || typeof address !== "string") return;
    const host = siteHostOf(address);
    if (host && !landedHosts.current.includes(host)) landedHosts.current.push(host);
  };

  // Every address the page asks for: the same site loads here, everything else goes to the phone.
  const onShouldStartLoadWithRequest = (request: ShouldStartLoadRequest) => {
    if (request.isTopFrame !== false) waitingFor.current = null;
    const instead = request.isTopFrame === false ? null : rewriteUrl?.(request.url);
    if (instead && instead !== request.url && !rewritten.current.includes(instead)) {
      rewritten.current.push(instead);
      // Given to the web view as its page: stopped in a redirect, it has no page yet to run a script in.
      waitingFor.current = instead;
      setAddress(instead);
      return false;
    }
    if (whereLinkOpens(request, siteHostsNow(), firstPageArrived.current) === "here") return true;
    onOpenOutside(request.url);
    return false;
  };

  // A link that asks for a new window (`target="_blank"`, `window.open`): there are no windows here, so
  // a page of the same site opens in this one, and anything else goes to the phone.
  const onOpenWindow = (event: WebViewOpenWindowEvent) => {
    const target = event.nativeEvent.targetUrl;
    if (!target || isPageInternal(target)) return;
    if (whereLinkOpens({ url: target, navigationType: "click" }, siteHostsNow(), true) === "phone") {
      onOpenOutside(target);
      return;
    }
    pageRef.current?.injectJavaScript(`window.location.assign(${JSON.stringify(target)});\ntrue;`);
  };

  // A page is under way. On Android this also comes for the page's own history changes, which load
  // nothing (`loading` false): no bar for those.
  const onLoadStart = (event: WebViewNavigationEvent) => {
    firstPageArrived.current = true;
    if (event.nativeEvent.url?.split("?")[0] === waitingFor.current?.split("?")[0]) waitingFor.current = null;
    // On Android this is the address the opening one landed on; on iOS the opening one itself.
    noteLanding(event.nativeEvent.url);
    if (event.nativeEvent.loading !== false) setProgress((current) => current ?? 0);
  };

  const onLoadProgress = (event: WebViewProgressEvent) => {
    const loaded = event.nativeEvent.progress;
    if (loaded >= DRAWN_ENOUGH) setPageDrawn(true);
    setProgress(loaded >= 1 ? null : loaded);
  };

  // Loaded: the page's own title for the screen's bar. On iOS, the first is where the opening address landed.
  const onLoad = (event: WebViewNavigationEvent) => {
    // The page a redirect was stopped on, or the empty one it leaves, is not the page.
    if (waitingFor.current || isPageInternal(event.nativeEvent.url ?? "")) return;
    noteLanding(event.nativeEvent.url);
    firstPageLoaded.current = true;
    const title = pageTitleOf(event.nativeEvent.title, event.nativeEvent.url || url);
    if (title) onPageTitle?.(title);
    onLoaded?.();
  };

  // Loaded or failed: the bar goes, and the cover lifts (the after-load script has put the stylesheet in).
  const onLoadEnd = () => {
    setProgress(null);
    setPageDrawn(true);
    setPartsHidden(true);
  };

  const onNavigationStateChange = (state: WebViewNavigation) => {
    canGoBackInPage.current = state.canGoBack === true;
    reportCanGoBack(canGoBackInPage.current);
  };

  const onMessage = (event: WebViewMessageEvent) => {
    if (messageFromPage(event.nativeEvent.data)?.kind === "partsHidden") setPartsHidden(true);
  };

  // The page itself couldn't load (the web view reports these for the page, never for a picture or a
  // script inside it), or the web view's page process stopped.
  const onError = (event: WebViewErrorEvent) => onFail(isOfflineError(event.nativeEvent) ? "offline" : "error");
  const onPageFailed = () => onFail("error");

  const shownProgress = progress === null ? 0 : Math.min(1, Math.max(LEAST_BAR_PROGRESS, progress));

  return (
    <View style={styles.fill}>
      <WebView<object>
        ref={pageRef}
        style={[styles.fill, { backgroundColor }]}
        source={{ uri: address }}
        // Every address comes to onShouldStartLoadWithRequest, which decides where it opens; with its
        // default list, react-native-webview would open an email or phone link itself.
        originWhitelist={["*"]}
        onShouldStartLoadWithRequest={onShouldStartLoadWithRequest}
        onOpenWindow={onOpenWindow}
        injectedJavaScriptBeforeContentLoaded={script}
        injectedJavaScript={script}
        onMessage={onMessage}
        onLoadStart={onLoadStart}
        onLoadProgress={onLoadProgress}
        onLoad={onLoad}
        onLoadEnd={onLoadEnd}
        onNavigationStateChange={onNavigationStateChange}
        onError={onError}
        onHttpError={onPageFailed}
        onContentProcessDidTerminate={onPageFailed}
        onRenderProcessGone={onPageFailed}
        // A store page's video plays in the page, as in Safari, not full screen.
        allowsInlineMediaPlayback
        // Out of screen readers' reach while covered.
        accessibilityElementsHidden={covered}
        importantForAccessibility={covered ? "no-hide-descendants" : "auto"}
      />
      {covered ? (
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.cover, { backgroundColor }]}>
          {loadingStyle === "cover" ? (
            <ActivityIndicator accessible accessibilityRole="progressbar" accessibilityLabel={loadingLabel} color={spinnerColor} />
          ) : null}
        </View>
      ) : null}
      {loadingStyle === "bar" && progress !== null ? (
        <View
          pointerEvents="none"
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={loadingLabel}
          accessibilityValue={{ min: 0, max: 100, now: Math.round(shownProgress * 100) }}
          style={[styles.barTrack, { height: barHeight }]}
        >
          <View style={{ height: barHeight, width: `${Math.round(shownProgress * 100)}%`, backgroundColor: barColor }} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  cover: { alignItems: "center", justifyContent: "center" },
  // Over the page's top edge, so the page doesn't move when the bar comes and goes.
  barTrack: { position: "absolute", top: 0, left: 0, right: 0 },
});
