import { useIsFocused, useNavigation, useRoute, type NavigationProp, type ParamListBase, type RouteProp } from "@react-navigation/native";
import {
  IDLE_GIVEAWAY,
  MAX_VIEWER_NAME,
  isBlockedViewerName,
  useGiveawayEntry,
  useGiveawayPrize,
  useLiveSession,
  useLiveShow,
} from "@tiledev/sdk-apptile-live-selling";
import { formatMoney, useCart, useCustomer, useSignIn, type Product } from "@tiledev/sdk-shopify";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { LiveGiveawayPrize } from "@/components/modules";
import { useAccountName } from "@/core/hooks/useAccountName";
import { useBlockedNames } from "@/core/hooks/useBlockedNames";
import { captureWarning } from "@/core/utils/log";

type LiveRoute = RouteProp<{ Live: { streamId?: string } | undefined }, "Live">;

/**
 * The Live screen's giveaways and polls (phase 5 of the "Live player plan": Freckled Poppy's behaviour,
 * old Amore's look; docs/ARCHITECTURE.md "Live giveaways and polls today"), so the screen stays plain
 * tiles. Reads the app's live session for the show the route names, as `useLiveShop` does.
 *
 * - **Only while the show is on air** (playing, or waiting for its host) and the session holds this
 *   show's record (`useLiveShow`; never a rehearsal the shopper can't see, the SDK's `hiddenShows`).
 *   Once the show has ended, all three tiles go.
 * - **The SDK does the work** (sdk-apptile-live-selling 0.9.0): the giveaway and poll, from the room and
 *   from the show's record for a shopper who arrives late; the entry count; whether this shopper has
 *   entered (`giveaway.registered`); the entry itself (`actions.enterGiveaway`); the draw's roster, waited
 *   for and kept (`giveaway.result.entrantNamesReady`, ENG-705); one vote a poll, kept on the phone
 *   (`actions.voteInPoll`), the tally hidden until this phone votes; a giveaway this phone watched end
 *   never coming back from an out-of-date record, and a poll the record says has closed never raised;
 *   and since "SDK move 8" the entry's flow (`useGiveawayEntry`), "YOU WON!" (`giveaway.result.isYou`)
 *   and the prize's catalogue read (`useGiveawayPrize`). Nothing here repeats it.
 * - **The giveaway** (`LiveGiveawayButton01`): the pill while a giveaway is open and not drawn yet. Its
 *   sheet shows the prize from the catalogue (Freckled Poppy's: the host picks it from the whole store,
 *   not from this show's lots), its variant's photo and price, and the record's own name and variant;
 *   until the catalogue answers, the record's variant photo and price (`variantImageUrl`, `variantPrice`).
 *   - **Entering needs sign-in** (Freckled Poppy's rule). Signed out, Enter closes the sheet and starts
 *     the app's sign-in; back here signed in, the sheet opens again if the giveaway is still open and
 *     not drawn (Freckled Poppy's ENG-583 fix), and the shopper taps Enter themselves. Back without
 *     signing in (the Sign In page closed, or the system's sheet dismissed), nothing reopens. The SDK's
 *     `useGiveawayEntry` does this; "back here" is this screen focused with no system sheet up.
 *   - **The entry carries the room's name for the shopper** (`session.viewerName`: their account's
 *     name, never an email). While their account loads, Enter waits; if the room has none, the sheet
 *     asks ("Entering As:", old Amore's) and the entry goes once the SDK holds the name.
 *   - **An account with no first name is asked for one, and it goes on the account** (ENG-686, decided
 *     2026-10-19 by the Head of Engineering: option A, the comment box's way, `useAccountName`).
 *     "Entering As:" asks for a first and a last name (the last optional), starting from what the
 *     account has; Enter puts them on the account (sdk-shopify's `updateProfile`) and then enters under
 *     that name. So a shopper is asked once, by a giveaway or a comment, whichever comes first. A name
 *     that didn't go on the account says so in the sheet and enters nothing; Enter can be tried again.
 *     A name the show's team goes by (Host, Moderator, Settings › Live Room; `useBlockedNames`) is
 *     refused as it is typed, with the reason (decided 2026-10-19, Head of Engineering); the SDK
 *     refuses it too.
 *   - An entry the host didn't confirm (`enterGiveaway` answers `{ entered: false }`) says so in the
 *     sheet, and Enter can be tried again.
 *   - The host's draw closes the sheet (Freckled Poppy's).
 * - **The draw** (`LiveGiveawayDraw01`): handed over once the roster is ready; "YOU WON!" for the
 *   shopper who won (the SDK's `giveaway.result.isYou`: by customer id when the record names the
 *   winner, else among those who entered by name, the gateway naming the winner only by name). A draw
 *   already on the session when this screen opens happened while the shopper was elsewhere: it is let
 *   go rather than played late.
 * - **Where the prize goes is the server's, by the kind of show** (corrected 2026-10-19, ENG-928; this
 *   said Items You Won for every show). On an auction show the server writes the win to the customer's
 *   `auction.winner` metafield only, and Items You Won shows it. On a live show (not an auction) it adds
 *   the prize line, with its `GIVEAWAY-…` discount code, to the cart id the shopper entered with
 *   (`cartId`, below) and writes no metafield: Items You Won never sees it, and if that cart has been
 *   replaced since (a new cart after an order, a dead cart replaced at launch, Cart Assist's swap) the
 *   prize is lost. Open: a claims call that puts the shopper's prizes in the cart they have now
 *   (ENG-928, planned).
 * - **The poll** (`LivePollButton01`): the chip while a poll is open; its sheet closes when the poll
 *   ends or the host opens another (Freckled Poppy's). Voting needs no sign-in.
 */
export function useLiveGiveawaysAndPolls() {
  const streamId = useRoute<LiveRoute>().params?.streamId ?? "";
  const isFocused = useIsFocused();
  // The SDK's session: it changes only on the room's events, never on a clock ("Live auctions today").
  const session = useLiveSession<Product>();
  const { voteInPoll } = session.actions;
  const { loggedIn, restoring, customer } = useCustomer();
  const { accountLoading, nameToComplete, saveNameToAccount } = useAccountName();
  const cartId = useCart().cart?.id ?? null;
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const signIn = useSignIn({ onOpenSignInPage: (method) => nav.navigate("SignIn", { method }) });

  // ─── Which show ────────────────────────────────────────────────────────────────────────────────
  // The session's record once it is this show's: right after the pin it can still hold the last show's.
  const { show, onAir, capabilities } = useLiveShow(streamId);
  const showing = onAir && !!show;
  const giveaway = session.giveaway ?? IDLE_GIVEAWAY;

  // ─── The giveaway: the SDK's entry flow ────────────────────────────────────────────────────────
  const entry = useGiveawayEntry({
    session,
    canEnter: showing && capabilities.canEnterGiveaway,
    isLoggedIn: !!loggedIn,
    startSignIn: signIn.start,
    // Back here: this screen focused (the Sign In page closed), and no system sign-in sheet up.
    screenOnShow: isFocused && !signIn.signingIn,
    // The shopper's ordinary cart, which the gateway ties the entry to (Freckled Poppy's). On a live
    // show the server puts a won prize in this cart, even if the app has moved to another by the draw
    // ("Where the prize goes", above).
    cartId,
  });
  const openGiveaway = entry.open;

  /** The prize from the catalogue: the description, and the given-away variant's photo and price. */
  const { product: prizeProduct, variant: prizeVariant, readError: prizeReadError } = useGiveawayPrize<Product>(openGiveaway);
  useEffect(() => {
    if (prizeReadError) captureWarning(prizeReadError, { at: "live.giveawayPrize", storeProductId: openGiveaway?.storeProductId ?? null });
    // Reported once per failed read, for the prize it was for.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prizeReadError]);

  // The record's own price, should the catalogue not answer, priced in the show's currency.
  const showCurrency = session.activeProduct?.currencyCode ?? session.products?.[0]?.currencyCode ?? null;
  const prize = useMemo<LiveGiveawayPrize | null>(() => {
    if (!openGiveaway) return null;
    const recordPrice = openGiveaway.variantPrice && showCurrency ? formatMoney({ amount: openGiveaway.variantPrice, currencyCode: showCurrency }) : null;
    const variantPrice = prizeVariant?.price && prizeProduct?.currencyCode ? formatMoney({ amount: prizeVariant.price, currencyCode: prizeProduct.currencyCode }) : null;
    return {
      productName: openGiveaway.productName || prizeProduct?.title || "",
      variantTitle: openGiveaway.variantTitle ?? prizeVariant?.title ?? null,
      retailPrice: prizeVariant ? variantPrice : recordPrice,
      // The catalogue's variant photo, else its product photo; until it answers, the record's variant photo.
      imageUrl: prizeVariant?.imageUrl ?? prizeProduct?.imageUrl ?? openGiveaway.variantImageUrl ?? openGiveaway.thumbnailUrl ?? null,
      description: prizeProduct?.raw?.description?.trim() || null,
    };
  }, [openGiveaway, prizeProduct, prizeVariant, showCurrency]);

  // ─── Who the shopper is to the giveaway ────────────────────────────────────────────────────────
  const named = !!session.viewerName?.trim();
  const signInToEnter = !loggedIn && !restoring;
  // A stored sign-in still being read, or a signed-in shopper's account (and so their name) still on its way.
  const waitingForName = accountLoading;
  // No first name on the account: asked, and saved to it. Else the room's own ask, kept on the phone.
  const askForName = !!nameToComplete || (!!loggedIn && !named && !!customer);

  // "Entering As:" for the account: the name goes on the account, then the entry goes under it.
  const [savingAccountName, setSavingAccountName] = useState(false);
  const [accountNameNotSaved, setAccountNameNotSaved] = useState(false);
  const enterUnder = entry.enter;
  const enterWithAccountName = useCallback(
    async (firstName: string, lastName: string) => {
      setSavingAccountName(true);
      setAccountNameNotSaved(false);
      try {
        const savedName = await saveNameToAccount(firstName, lastName);
        if (savedName) enterUnder(savedName);
        else setAccountNameNotSaved(true);
      } finally {
        setSavingAccountName(false);
      }
    },
    [saveNameToAccount, enterUnder],
  );
  // A failure belongs to the sheet it happened in.
  useEffect(() => {
    if (!entry.sheetOpen) setAccountNameNotSaved(false);
  }, [entry.sheetOpen]);
  const blockedNames = useBlockedNames();
  const isNameAllowed = useCallback((name: string) => !isBlockedViewerName(name, blockedNames), [blockedNames]);

  // ─── The poll ──────────────────────────────────────────────────────────────────────────────────
  const poll = showing ? (session.poll ?? null) : null;
  const pollId = session.poll?.pollUuid ?? null;
  const [pollSheetOpen, setPollSheetOpen] = useState(false);
  // Closed whenever the poll changes, ended or replaced by the host's next: an empty sheet, or a
  // question the shopper never chose to answer, would be in front of them.
  useEffect(() => {
    setPollSheetOpen(false);
  }, [pollId]);
  const votedAlready = !!session.poll?.votedOptionId;
  const vote = useCallback(
    (optionId: string) => {
      // One vote a poll (the SDK keeps it on the phone and ignores another); the sheet's choices are off once voted.
      if (!votedAlready) void voteInPoll(optionId);
    },
    [votedAlready, voteInPoll],
  );

  return {
    giveawayButton: {
      visible: !!openGiveaway,
      prize,
      entryCount: giveaway.entryCount,
      entered: giveaway.registered,
      entering: entry.entering || savingAccountName,
      signInToEnter,
      waitingForName,
      askForName,
      accountName: nameToComplete,
      nameSaveFailed: accountNameNotSaved,
      isNameAllowed,
      nameMaxLength: MAX_VIEWER_NAME,
      entryFailed: entry.entryFailed,
      sheetVisible: entry.sheetOpen,
      onOpenSheet: entry.openSheet,
      onCloseSheet: entry.closeSheet,
      onEnter: entry.enter,
      onEnterWithAccountName: (firstName: string, lastName: string) => void enterWithAccountName(firstName, lastName),
      onSignInToEnter: entry.signInToEnter,
    },
    giveawayDraw: {
      visible: showing,
      draw: entry.draw,
      isWinner: entry.youWon,
      onDone: entry.drawDone,
    },
    pollButton: {
      visible: !!poll,
      poll,
      // The show's poster stands in for a brand mark beside the question (old Amore's).
      logoUrl: show?.thumbnailUrl ?? null,
      sheetVisible: pollSheetOpen && !!poll,
      onOpenSheet: () => setPollSheetOpen(true),
      onCloseSheet: () => setPollSheetOpen(false),
      onVote: vote,
    },
  };
}
