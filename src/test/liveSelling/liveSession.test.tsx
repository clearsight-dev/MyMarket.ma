/**
 * These test sdk-apptile-live-selling's session provider and page hooks inside the base app: ported from
 * the app's own tests (src/core/providers/liveSession.test.tsx) on 2026-10-21, when the code moved to
 * the SDK (0.14.0), until the SDK has a React Native test setup.
 *
 * The app's live session (`ShopifyLiveSessionProvider`, App.tsx; the app's `AppLiveSessionProvider`
 * before 0.14.0) is the SDK's own `LiveSessionProvider`, run for real here on a stand-in room: the rule
 * the Live screen is built on is that the session never ticks (sdk-apptile-live-selling 0.9.0, "SDK
 * move 2"). Before it, the SDK's session changed every 200 ms in an auction round and every second while
 * a show played, and every screen reading it was drawn with it; amore-v2 kept a copy of the session
 * without the countdown (`liveSessionWithoutCountdown.tsx`) to stop that, and this test proved it
 * against that copy. Now it proves it against the SDK's session and the SDK's `useLiveAuction`.
 *
 * Every other test reads the stand-in session (src/test/stand-ins/liveSelling.ts). This one takes the
 * SDK's real provider and hooks from its `dist`, with only what touches the outside world stood in: the
 * room (Zego), the gateway and the phone's picture-in-picture module. The room's events are sent by
 * the test (`mockRoom.say`), as the host's would arrive.
 */
import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, render } from "@testing-library/react-native";
import type { LiveEvent, LiveSession } from "@tiledev/sdk-apptile-live-selling";
import { memoryStorage } from "../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/client";
import { useAuctionCountdown } from "../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/react/clocks";
import { LiveSellingProvider } from "../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/react/LiveSellingProvider";
import { useLiveSession } from "../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/react/platformSession";
import { ShopifyLiveSessionProvider } from "../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/react/shopifyProviders";
import { useLiveAuction } from "../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/react/useLiveAuction";
import { blockedNamesFrom } from "../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/showNames";

// Jest lets a mock factory read only names that start with "mock".
/** The room this phone is in: the show's record the gateway answers with, and the session's ear. */
const mockRoom = {
  record: null as unknown,
  hear: null as ((event: LiveEvent) => void) | null,
  /** The room says something, as the host's message would arrive. */
  say(event: LiveEvent) {
    this.hear?.(event);
  },
};
const mockAuctions = {
  hasAcceptedTerms: async () => true,
  acceptTerms: async () => undefined,
  unpaidStreamIds: async () => [] as string[],
  isBiddingBlocked: () => false,
  recordBid: async () => undefined,
};

// The SDK's client: the room (Zego's engine), the gateway's reads, this phone's viewer id. Everything
// else in the session (the reducer, its timers, the memos) is the SDK's own.
jest.mock("../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/liveSelling", () => ({
  liveSelling: {
    // `LiveSellingProvider` configures it as it mounts (the blocked names' test).
    configure: () => undefined,
    engine: {
      subscribe: (hear: (event: LiveEvent) => void) => {
        mockRoom.hear = hear;
        return () => {
          if (mockRoom.hear === hear) mockRoom.hear = null;
        };
      },
      join: async () => undefined,
      leave: async () => undefined,
      setViewerName: () => undefined,
      setMutedDeviceIds: () => undefined,
      setMuted: () => undefined,
      stopPlayback: async () => undefined,
      refreshPlayback: async () => undefined,
      setBackgroundVideoEnabled: async () => undefined,
      bindView: async () => undefined,
      sendBid: async () => undefined,
    },
    streams: {
      ongoing: async () => mockRoom.record,
      byId: async () => mockRoom.record,
      zegoToken: async () => "token",
      commentHistory: async () => [],
    },
    viewer: { id: async () => "viewer-1", cachedName: () => null, loadName: async () => null },
    polls: { loadVotedOption: async () => null },
    get auctions() {
      return mockAuctions;
    },
  },
}));
// The gateway client is configured (`ShopifyLiveSellingProvider`, App.tsx): the record can be read.
jest.mock("../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/react/LiveSellingProvider", () => ({
  ...jest.requireActual<Record<string, unknown>>("../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/react/LiveSellingProvider"),
  useLiveSelling: () => ({ ready: true, error: null }),
}));
// What the SDK's page hooks and providers read the session from (`dist/react/platformSession`): its real
// session, show and bid gate, without the video target, whose module loads Zego's native view (no
// surface is drawn here).
jest.mock("../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/react/platformSession", () => ({
  ...jest.requireActual<Record<string, unknown>>("../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/react/useLiveSession"),
  ...jest.requireActual<Record<string, unknown>>("../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/react/useLiveShow"),
  ...jest.requireActual<Record<string, unknown>>("../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/react/useAuctionBidGate"),
}));
// No picture-in-picture module in the binary: nothing to arm.
jest.mock("@tiledev/sdk-apptile-live-selling-native", () => ({
  isLivePipSupported: false,
  livePip: { configure: async () => undefined, setStream: async () => undefined, setArmed: async () => undefined, start: async () => undefined, stop: async () => undefined, addListener: () => undefined },
}));

// The Live screen's route, focused, and a signed-in bidder.
jest.mock("@react-navigation/native", () => {
  const React = jest.requireActual<typeof import("react")>("react");
  return {
    ...jest.requireActual<Record<string, unknown>>("@react-navigation/native"),
    useRoute: () => ({ key: "Live-1", name: "Live", params: { streamId: "s-1" } }),
    useNavigation: () => ({ navigate: jest.fn() }),
    useIsFocused: () => true,
    useFocusEffect: (effect: () => void | (() => void)) => React.useEffect(effect, [effect]),
  };
});
const mockCustomer = { loggedIn: true, restoring: false, sessionKind: "shopify", customer: { id: "gid://shopify/Customer/77", email: "jess@example.com", firstName: "Jess" } };
jest.mock("@tiledev/sdk-shopify", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-shopify"),
  useCustomer: () => mockCustomer,
  useSignIn: () => ({ start: async () => undefined, signingIn: false, failed: false }),
}));

/** An auction show on air, as the gateway's record has it. */
const SHOW = {
  streamingId: "s-1",
  roomId: "room-1",
  mixedStreamId: null,
  title: "10/06 - Auction Night",
  status: "live",
  isAuction: true,
  hostName: "Jess",
  startedAtMs: Date.now() - 12 * 60_000,
  thumbnailUrl: null,
  mutedDeviceIds: [],
  hasActiveGuest: false,
  products: [{ storeProductId: "1", name: "Leather Tote", price: "120.00", thumbnailUrl: null, baseBidPrice: 20, winnerCount: 0, isCurrent: true, sellId: null, externalUrl: null }],
  giveaways: [],
  poll: null,
  pollResults: null,
  pinnedComment: null,
  viewerMultiplier: 1,
  reactionStyle: "single",
  bidCap: null,
  extendedBiddingMs: 30_000,
};

/** Lets the session settle: the record's read, the join, the room's answers. */
const settle = (ms = 0) => act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)));
/**
 * Time going by a tenth of a second at a time, each tenth drawn as a frame would be. One wait of a
 * whole second inside `act` would draw everything that changed in it once, at its end, and hide a
 * session that changed five times.
 */
async function timePasses(ms: number) {
  for (let passed = 0; passed < ms; passed += 100) await settle(100);
}
/** The room says something, inside React's act, as a message arriving would be handled. */
const roomSays = (event: LiveEvent) => act(() => mockRoom.say(event));

/** What the screen and its clock saw. */
let screenDrawn = 0;
let clockDrawn = 0;
let session: LiveSession | null = null;
let auction: ReturnType<typeof useLiveAuction> | null = null;

/** The round's countdown, as `LiveBidBar01` keeps it: in the component that shows it. */
function RoundClock({ closesAt }: { closesAt: number | null }) {
  clockDrawn += 1;
  useAuctionCountdown(closesAt);
  return null;
}

/** The Live screen as far as the auction goes: it reads the session as every Live hook does. */
function LiveScreen() {
  screenDrawn += 1;
  session = useLiveSession();
  auction = useLiveAuction({ openItemsYouWon: () => undefined });
  return <RoundClock closesAt={auction.bidBar.closesAt} />;
}

/**
 * The app's session over the Live screen, joined to a show that is playing. With `blockedNames`, inside
 * `LiveSellingProvider` given them, as App.tsx passes the Settings panel's list (0.15.0).
 */
async function watchTheShow(blockedNames?: readonly string[]) {
  mockRoom.record = SHOW;
  const sessionOverTheScreen = (
    <ShopifyLiveSessionProvider>
      <LiveScreen />
    </ShopifyLiveSessionProvider>
  );
  const rendered = await render(
    blockedNames ? (
      <LiveSellingProvider config={{ apiUrl: "https://live-selling.test", companyId: "test", storage: memoryStorage() }} blockedNames={blockedNames}>
        {sessionOverTheScreen}
      </LiveSellingProvider>
    ) : (
      sessionOverTheScreen
    ),
  );
  await settle();
  await roomSays({ type: "roomState", connected: true });
  await roomSays({ type: "publisher", publishing: true });
  await settle();
  return rendered;
}

beforeEach(() => {
  screenDrawn = 0;
  clockDrawn = 0;
  session = null;
  auction = null;
});

describe("the app's live session never ticks (sdk-apptile-live-selling 0.9.0)", () => {
  test("a show playing: a second goes by and the screen isn't drawn (the session holds no show clock)", async () => {
    await watchTheShow();
    expect(session?.status).toBe("playing");
    expect(session).not.toHaveProperty("elapsedMs");
    expect(session?.stream?.startedAtMs).toBe(SHOW.startedAtMs);
    const drawnBefore = screenDrawn;
    await timePasses(1_100);
    expect(screenDrawn).toBe(drawnBefore);
  });

  test("a round open: the countdown ticks in the clock, never the screen; a bid draws the screen once; a late bid moves when it closes", async () => {
    await watchTheShow();
    const heardAt = Date.now();
    await roomSays({ type: "biddingStarted", endsAtMs: heardAt + 60_000, serverNowMs: heardAt, storeProductId: "1", moderatorId: "mod-1" });
    expect(auction?.bidBar.visible).toBe(true);
    // When it closes, on the phone's clock: the host's deadline less the offset (here the clocks agree).
    const closesAt = auction?.bidBar.closesAt as number;
    expect(Math.abs(closesAt - (heardAt + 60_000))).toBeLessThan(50);
    expect(session?.auction).not.toHaveProperty("timeLeftMs");

    // A second and a bit of the round: the old session changed 6 times (every 200 ms), and drew the screen each time.
    const screenBefore = screenDrawn;
    const clockBefore = clockDrawn;
    await timePasses(1_200);
    expect(screenDrawn).toBe(screenBefore);
    expect(clockDrawn).toBeGreaterThan(clockBefore);
    expect(clockDrawn - clockBefore).toBeLessThanOrEqual(2);
    expect(auction?.bidBar.closesAt).toBe(closesAt);

    // A bid moves the round: the screen is drawn again, once, and the deadline stands.
    await roomSays({ type: "bidInfo", highestBid: 45, nextBid: 50, endsAtMs: null, serverNowMs: Date.now(), leader: { userId: "88", userName: "Ada" }, moderatorId: null });
    expect(screenDrawn).toBe(screenBefore + 1);
    expect(auction?.bidBar.highestBid).toBe(45);
    expect(auction?.bidBar.closesAt).toBe(closesAt);

    // A late bid pushes the deadline 30 s out: a new closing moment.
    const lateAt = Date.now();
    await roomSays({ type: "bidInfo", highestBid: 50, nextBid: 55, endsAtMs: heardAt + 90_000, serverNowMs: lateAt, leader: { userId: "89", userName: "Bo" }, moderatorId: null });
    expect(Math.abs((auction?.bidBar.closesAt as number) - (heardAt + 90_000))).toBeLessThan(50);
    expect(auction?.bidBar.extended).toBe(true);
  });

  test("the host goes quiet past the deadline: the SDK closes the round a second later, on its own timer", async () => {
    await watchTheShow();
    const heardAt = Date.now();
    await roomSays({ type: "biddingStarted", endsAtMs: heardAt + 200, serverNowMs: heardAt, storeProductId: "1", moderatorId: "mod-1" });
    expect(auction?.bidBar.visible).toBe(true);
    // Past the deadline, inside the grace: still open (a slow last-instant bid can land).
    await timePasses(700);
    expect(auction?.bidBar.visible).toBe(true);
    // Past the deadline and the grace (1 s): closed, with no word from the host.
    await timePasses(700);
    expect(auction?.bidBar.visible).toBe(false);
    expect(auction?.bidBar.closesAt).toBeNull();
  });

  // 0.15.0: the names nobody watching may go by are a list the PM can change (Settings › Live Room), which
  // App.tsx gives `LiveSellingProvider`; `ShopifyLiveSessionProvider` hands them to the session.
  test("the provider's blocked names reach the session: an account named as one isn't named in the room, nor can the name be typed", async () => {
    // Nothing published: Host and Moderator, and the bidder's own name stands.
    const unpublished = await watchTheShow(blockedNamesFrom(undefined));
    expect(session?.viewerName).toBe("Jess");
    await unpublished.unmount();
    // A list that names them.
    await watchTheShow(blockedNamesFrom(["Host", { name: " Jess " }]));
    expect(session?.viewerName).toBeNull();
    await act(async () => expect(await session?.actions.chooseViewerName("Jess")).toBeNull());
  });
});
