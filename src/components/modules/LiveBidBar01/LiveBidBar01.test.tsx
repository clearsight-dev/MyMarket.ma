import { afterEach, describe, expect, jest, test } from "@jest/globals";
import { act, fireEvent, screen, userEvent } from "@testing-library/react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, fakeKeyboard, hiddenFromScreenReaders, insideAnotherControl, keyboardRoomPadding, layOutKeyboardRoom, renderTile, sheetBackdrop, type HostElement } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import { typedAmount } from "./BidSheets";
import LiveBidBar01, { clockWords } from "./index";
import { Platform } from "react-native";

const slide = (amount = "$50.00") => screen.getByRole("button", { name: `Slide to bid ${amount}` });
const custom = (amount = "$50.00") => screen.getByRole("button", { name: `Enter a custom bid of ${amount} or more` });
/** A double tap on the slide with a screen reader: its "activate" action. */
const activate = (element: HostElement) => fireEvent(element, "accessibilityAction", { nativeEvent: { actionName: "activate" } });
const wait = (ms: number) => act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)));

describe("LiveBidBar01", () => {
  test("a round just open: the highest bid shows where bidding starts, in the bidding green, beside the clock; Custom beside the slide", async () => {
    await renderTile(<LiveBidBar01 {...fixtures.justOpened} closesAt={Date.now() + 61_950} />);
    expect(screen.getByText("Highest Bid:")).toHaveStyle({ color: "rgba(255,255,255,0.78)", fontSize: 13, fontWeight: "500" });
    expect(screen.getByText("$20.00")).toHaveStyle({ color: "#00FF26", fontSize: 15, fontWeight: "700" });
    // 01m : 02s, or a second less on a slow machine: the bar keeps the real clock.
    expect(screen.getByText(/^00h : 01m : 0[12]s$/)).toHaveStyle({ color: "#FFFFFF", fontSize: 13, fontWeight: "600" });
    expect(screen.getByText(/^00h : 01m : 0[12]s$/).parent).toHaveStyle({ backgroundColor: THEME.colors.onBackground.light, borderRadius: 4 });
    expect(screen.getByText("Bid $20.00")).toHaveStyle({ color: "#111111", fontSize: 15, fontWeight: "600" });
    expect(slide("$20.00")).toHaveStyle({ backgroundColor: "#00FF26", width: "70%", borderRadius: 9999 });
    expect(custom("$20.00")).toHaveStyle({ height: 44, borderRadius: 9999, backgroundColor: THEME.colors.onBackground.light });
    expect(screen.getByText("Custom")).toHaveStyle({ color: THEME.colors.background.light, fontSize: 15, fontWeight: "600" });
    // Three chevrons point the way.
    expect(screen.getAllByTestId("icon:chevron-forward")).toHaveLength(3);
  });

  test("a screen reader hears the bid and the clock in one line", async () => {
    await renderTile(<LiveBidBar01 {...fixtures.bidding} closesAt={Date.now() + 9_950} />);
    expect(screen.getByLabelText(/^Highest Bid: \$45\.00\. Next bid \$50\.00\. 00h : 00m : (10|09)s left$/)).toBeOnTheScreen();
  });

  test("the clock is the bar's own: it counts down to when bidding closes, a second at a time", async () => {
    await renderTile(<LiveBidBar01 {...fixtures.bidding} closesAt={Date.now() + 5_950} />);
    const first = Number(/(\d+)s$/.exec(String(screen.getByText(/^00h : 00m : \d\ds$/).props.children))?.[1]);
    expect(first).toBeGreaterThanOrEqual(4);
    await wait(1_000);
    expect(screen.getByText(`00h : 00m : 0${first - 1}s`)).toBeOnTheScreen();
    expect(clockWords(3_725_000)).toBe("01h : 02m : 05s");
    expect(clockWords(400)).toBe("00h : 00m : 01s");
    expect(clockWords(-50)).toBe("00h : 00m : 00s");
  });

  test("a double tap on the slide (a screen reader's) bids the next bid; a stray tap never does", async () => {
    const onBid = jest.fn();
    const user = userEvent.setup();
    await renderTile(<LiveBidBar01 {...fixtures.bidding} onBid={onBid} />);
    await user.press(slide());
    expect(onBid).not.toHaveBeenCalled();
    await activate(slide());
    expect(onBid).toHaveBeenCalledWith(50);
  });

  test("leading: the track turns green with 'You are in the lead' and the flame; no slide, and Custom is off", async () => {
    const onBid = jest.fn();
    await renderTile(<LiveBidBar01 {...fixtures.leading} onBid={onBid} />);
    expect(screen.getByText("You are in the lead")).toBeOnTheScreen();
    expect(screen.getByText("You are in the lead").parent?.parent).toHaveStyle({ backgroundColor: "#00FF26" });
    expect(screen.queryByText("Bid $55.00")).not.toBeOnTheScreen();
    expect(custom("$55.00")).toHaveProp("accessibilityState", { disabled: true });
  });

  test("past the host's ceiling: no slide and no Custom, the ceiling in words", async () => {
    await renderTile(<LiveBidBar01 {...fixtures.pastTheCeiling} />);
    expect(screen.getByText("Bidding capped at $100.00")).toBeOnTheScreen();
    expect(screen.queryByText("Bid $105.00")).not.toBeOnTheScreen();
    expect(screen.queryByText("Custom")).not.toBeOnTheScreen();
  });

  test("at the ceiling: the slide bids it (a bid of exactly the ceiling stands), and so can a custom bid of exactly it", async () => {
    const onBid = jest.fn();
    const user = userEvent.setup();
    await renderTile(<LiveBidBar01 {...fixtures.atTheCeiling} onBid={onBid} />);
    await activate(slide("$100.00"));
    expect(onBid).toHaveBeenCalledWith(100);
    await user.press(custom("$100.00"));
    await fireEvent.changeText(screen.getByLabelText("Place a Custom Bid"), "100");
    expect(screen.getByRole("button", { name: "Bid $100.00" })).not.toHaveProp("accessibilityState", { disabled: true });
  });

  test("a bidding war: the clock turns red with a '+', and the time a late bid added lands on it", async () => {
    await renderTile(<LiveBidBar01 {...fixtures.biddingWar} closesAt={Date.now() + 29_950} />);
    expect(screen.getByText(/^\+ 00h : 00m : (30|29)s$/)).toBeOnTheScreen();
    expect(screen.getByText(/^\+ 00h : 00m : (30|29)s$/).parent).toHaveStyle({ backgroundColor: "#FF5050" });
    expect(screen.getByText("+30s")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:timer-outline")).toBeOnTheScreen();
  });

  test("the clock has run out (the host hasn't closed the round yet): the bar dims and takes no bid", async () => {
    const onBid = jest.fn();
    await renderTile(<LiveBidBar01 {...fixtures.clockStopped} onBid={onBid} />);
    expect(screen.getByText("00h : 00m : 00s")).toBeOnTheScreen();
    await activate(slide("$85.00"));
    expect(onBid).not.toHaveBeenCalled();
    expect(slide("$85.00")).toHaveProp("accessibilityState", { disabled: true });
    expect(custom("$85.00").parent).toHaveStyle({ opacity: 0.5 });
  });

  test("a bid on its way: the bar takes no other for a moment, without dimming", async () => {
    const onBid = jest.fn();
    await renderTile(<LiveBidBar01 {...fixtures.bidOnItsWay} onBid={onBid} />);
    await activate(slide());
    expect(onBid).not.toHaveBeenCalled();
    expect(custom().parent).not.toHaveStyle({ opacity: 0.5 });
  });

  test("Custom opens the custom bid: the round's row, the field, the quick picks and the chance of winning", async () => {
    const onBid = jest.fn();
    const user = userEvent.setup();
    await renderTile(<LiveBidBar01 {...fixtures.justOpened} onBid={onBid} />);
    await user.press(custom("$20.00"));
    expect(screen.getByRole("header", { name: "Place a Custom Bid" })).toBeOnTheScreen();
    // The next bid, rounded up, plus 5, 20, 60 and 100.
    for (const pick of ["$25.00", "$40.00", "$80.00", "$120.00"]) expect(screen.getByRole("button", { name: `Bid ${pick}` })).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText("Place a Custom Bid"), "30");
    expect(screen.getByText("Good chance of winning")).toBeOnTheScreen();
    // The next bid itself, as the slide bids it (it was refused before 2026-10-08).
    await fireEvent.changeText(screen.getByLabelText("Place a Custom Bid"), "20");
    expect(screen.getByText("Medium chance of winning")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Bid $20.00" })).not.toHaveProp("accessibilityState", { disabled: true });
    await fireEvent.changeText(screen.getByLabelText("Place a Custom Bid"), "10");
    expect(screen.getByText("Oops! Your bid must be at least the next bid")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Bid $10.00" })).toHaveProp("accessibilityState", { disabled: true });
    await user.press(screen.getByRole("button", { name: "Bid $80.00" }));
    expect(screen.getByText("Very high chance of winning")).toBeOnTheScreen();
    // The chosen pick is the button; it goes to the screen once the sheet has gone.
    const bidButtons = screen.getAllByRole("button", { name: "Bid $80.00" });
    await user.press(bidButtons[bidButtons.length - 1]);
    await wait(600);
    expect(onBid).toHaveBeenCalledWith(80);
    expect(screen.queryByRole("header", { name: "Place a Custom Bid" })).not.toBeOnTheScreen();
  });

  test("an amount has at most two decimals, and quick picks over the ceiling aren't offered", async () => {
    expect(typedAmount("100.005")).toBe("100.00");
    expect(typedAmount("$1,2a3.4.5")).toBe("123.45");
    const user = userEvent.setup();
    await renderTile(<LiveBidBar01 {...fixtures.bidding} bidCap={100} />);
    await user.press(custom());
    expect(screen.getByRole("button", { name: "Bid $55.00" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Bid $70.00" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Bid $110.00" })).not.toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Bid $150.00" })).not.toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText("Place a Custom Bid"), "120");
    expect(screen.getByText("Oops! You can't bid more than $100.00")).toBeOnTheScreen();
  });

  test("the bidding rules: the store's name in them, bold where marked, Agree goes on; the ✕ and the backdrop close them without agreeing", async () => {
    const onAcceptTerms = jest.fn();
    const onCloseStep = jest.fn();
    const user = userEvent.setup();
    await renderTile(<LiveBidBar01 {...fixtures.rulesToAccept} onAcceptTerms={onAcceptTerms} onCloseStep={onCloseStep} />);
    expect(screen.getByRole("header", { name: "Terms of Service (Bidding Rules)" })).toHaveStyle({ color: THEME.colors.primary.light, fontSize: 19 });
    expect(screen.getByText(/By participating in any Example Store Auction Event/)).toBeOnTheScreen();
    expect(screen.getByText("final sale")).toHaveStyle({ fontWeight: "700" });
    await user.press(screen.getByRole("button", { name: "Agree and Continue" }));
    expect(onAcceptTerms).toHaveBeenCalledTimes(1);
    await user.press(screen.getByRole("button", { name: "Close without accepting" }));
    expect(onCloseStep).toHaveBeenCalledTimes(1);
    await user.press(sheetBackdrop("bid-sheet-backdrop"));
    expect(onCloseStep).toHaveBeenCalledTimes(2);
    expect(onAcceptTerms).toHaveBeenCalledTimes(1);
  });

  test("a sheet with a button that closes it has the only one: its backdrop is no button to a screen reader, and a tap on it still closes the sheet", async () => {
    const onCloseStep = jest.fn();
    const user = userEvent.setup();
    // Unpaid wins: Continue watching.
    await renderTile(<LiveBidBar01 {...fixtures.unpaidWins} onCloseStep={onCloseStep} />);
    expect(screen.getAllByRole("button", { name: "Continue watching", includeHiddenElements: true })).toHaveLength(1);
    expect(hiddenFromScreenReaders(sheetBackdrop("bid-sheet-backdrop"))).toBe(true);
    await user.press(sheetBackdrop("bid-sheet-backdrop"));
    expect(onCloseStep).toHaveBeenCalledTimes(1);
    // The variant to bid on: its ✕.
    await renderTile(<LiveBidBar01 {...fixtures.variantToChoose} onCloseStep={onCloseStep} />);
    expect(screen.getAllByRole("button", { name: "Close", includeHiddenElements: true })).toHaveLength(1);
    expect(hiddenFromScreenReaders(sheetBackdrop("bid-sheet-backdrop"))).toBe(true);
    await user.press(sheetBackdrop("bid-sheet-backdrop"));
    expect(onCloseStep).toHaveBeenCalledTimes(2);
    // The custom bid: Skip.
    await renderTile(<LiveBidBar01 {...fixtures.justOpened} />);
    await user.press(custom("$20.00"));
    expect(screen.queryAllByRole("button", { name: "Close", includeHiddenElements: true })).toHaveLength(0);
    expect(hiddenFromScreenReaders(sheetBackdrop("bid-sheet-backdrop"))).toBe(true);
    await user.press(sheetBackdrop("bid-sheet-backdrop"));
    expect(screen.queryByRole("header", { name: "Place a Custom Bid" })).not.toBeOnTheScreen();
  });

  // 2026-10-20 (Head of Engineering): the rules had only their backdrop to close them, which VoiceOver skips.
  test("the rules' ✕ is the only close a screen reader finds, as the poll and giveaway sheets' is: the backdrop is no button to it, and both close them without agreeing", async () => {
    const onAcceptTerms = jest.fn();
    const onCloseStep = jest.fn();
    const user = userEvent.setup();
    await renderTile(<LiveBidBar01 {...fixtures.rulesToAccept} onAcceptTerms={onAcceptTerms} onCloseStep={onCloseStep} />);
    expect(screen.getAllByRole("button", { name: /close/i, includeHiddenElements: true })).toHaveLength(1);
    const close = screen.getByRole("button", { name: "Close without accepting" });
    expect(insideAnotherControl(close)).toBe(false);
    expect(close).toHaveStyle({ width: 32, height: 32, borderRadius: 16, backgroundColor: "#F1F1F1" });
    expect(screen.getByTestId("icon:close")).toHaveProp("size", 18);
    expect(screen.getByTestId("icon:close")).toHaveProp("color", "#707070");
    expect(hiddenFromScreenReaders(sheetBackdrop("bid-sheet-backdrop"))).toBe(true);
    await user.press(close);
    await user.press(sheetBackdrop("bid-sheet-backdrop"));
    expect(onCloseStep).toHaveBeenCalledTimes(2);
    expect(onAcceptTerms).not.toHaveBeenCalled();
  });

  test("unpaid wins from another show: Checkout now opens Items You Won, Continue watching closes it", async () => {
    const onSeeWins = jest.fn();
    const onCloseStep = jest.fn();
    const user = userEvent.setup();
    await renderTile(<LiveBidBar01 {...fixtures.unpaidWins} onSeeWins={onSeeWins} onCloseStep={onCloseStep} />);
    expect(screen.getByText("Oops! It looks like you've forgotten to check out items from the previous auction")).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Checkout now" }));
    expect(onSeeWins).toHaveBeenCalledTimes(1);
    const continueButtons = screen.getAllByRole("button", { name: "Continue watching" });
    await user.press(continueButtons[continueButtons.length - 1]);
    expect(onCloseStep).toHaveBeenCalledTimes(1);
  });

  test("the account check: blocked, checking and couldn't check each say so in the unpaid-wins sheet's look, with Continue watching alone, which drops the bid", async () => {
    const onSeeWins = jest.fn();
    const onCloseStep = jest.fn();
    const user = userEvent.setup();
    const cases = [
      [fixtures.blockedBidder, "Bidding is not available on this account due to a violation of the Auction Terms & Service Agreement.", "icon:ban-outline"],
      [fixtures.checkingAccount, "Checking your account…", "icon:time-outline"],
      [fixtures.accountNotChecked, "We couldn't check your account just now. Please try your bid again.", "icon:alert-circle-outline"],
    ] as const;
    for (const [fixture, words, icon] of cases) {
      await renderTile(<LiveBidBar01 {...fixture} onSeeWins={onSeeWins} onCloseStep={onCloseStep} />);
      expect(screen.getByText(words)).toBeOnTheScreen();
      expect(screen.getByTestId(icon)).toBeOnTheScreen();
      expect(screen.queryByRole("button", { name: "Checkout now" })).not.toBeOnTheScreen();
      const continueButtons = screen.getAllByRole("button", { name: "Continue watching" });
      await user.press(continueButtons[continueButtons.length - 1]);
    }
    expect(onCloseStep).toHaveBeenCalledTimes(3);
    expect(onSeeWins).not.toHaveBeenCalled();
  });

  test("the account check's words are the PM's when set", async () => {
    await renderTile(<LiveBidBar01 {...fixtures.blockedBidder} blockedMessage="Bidding is paused on this account." />);
    expect(screen.getByText("Bidding is paused on this account.")).toBeOnTheScreen();
  });

  test("the variant to bid on: the lot's sizes, a sold-out one can't be confirmed, Confirm and bid names the size", async () => {
    const onChooseVariant = jest.fn();
    const user = userEvent.setup();
    await renderTile(<LiveBidBar01 {...fixtures.variantToChoose} onChooseVariant={onChooseVariant} />);
    expect(screen.getByRole("header", { name: "Choose an option to bid on" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Size Small" })).toHaveProp("accessibilityState", { selected: true });
    // The chosen size in the brand's colour, as the sheet's buttons (ENG-974, 2026-10-23: it was black).
    expect(screen.getByRole("button", { name: "Size Small" })).toHaveStyle({ backgroundColor: THEME.colors.primary.light, borderColor: THEME.colors.primary.light });
    expect(screen.getByText("Small")).toHaveStyle({ color: THEME.colors.onPrimary.light });
    await user.press(screen.getByRole("button", { name: "Size Large" }));
    expect(screen.getByText("That combination is unavailable")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Confirm and bid" })).toHaveProp("accessibilityState", { disabled: true });
    await user.press(screen.getByRole("button", { name: "Size Small" }));
    await user.press(screen.getByRole("button", { name: "Confirm and bid" }));
    expect(onChooseVariant).toHaveBeenCalledWith("gid://shopify/ProductVariant/tote-small");
  });

  test("a variant step with no lot to choose from drops the bid", async () => {
    const onCloseStep = jest.fn();
    await renderTile(<LiveBidBar01 {...fixtures.variantToChoose} lotProduct={null} onCloseStep={onCloseStep} />);
    expect(onCloseStep).toHaveBeenCalled();
  });

  test("a bid the screen didn't send is said over the bar, as an alert", async () => {
    await renderTile(<LiveBidBar01 {...fixtures.refused} />);
    const words = screen.getByText("Oops! Someone just outbid you — your bid must beat $65.00");
    expect(words.parent).toHaveProp("accessibilityRole", "alert");
    await renderTile(<LiveBidBar01 {...fixtures.refused} refusal={{ id: 2, reason: "overCap", amount: 100 }} />);
    expect(screen.getByText("Oops! You can't bid more than $100.00")).toBeOnTheScreen();
  });

  test("a bid that didn't go through says so over the bar, as an alert, until the screen takes it back", async () => {
    const { rerender } = await renderTile(<LiveBidBar01 {...fixtures.notSent} />);
    const words = screen.getByText("Your bid didn't go through — try again");
    expect(words.parent).toHaveProp("accessibilityRole", "alert");
    // The slide is free to bid again.
    expect(screen.getByText("Bid $50.00")).toBeOnTheScreen();
    // The next bid, or the next round: the screen takes it back and it goes at once.
    await rerender(<LiveBidBar01 {...fixtures.notSent} refusal={null} />);
    expect(screen.queryByText("Your bid didn't go through — try again")).toBeNull();
    // The PM's own words.
    await renderTile(<LiveBidBar01 {...fixtures.notSent} notSentLabel="That bid didn't reach the host" />);
    expect(screen.getByText("That bid didn't reach the host")).toBeOnTheScreen();
  });

  test("a bid that didn't go through, with its words cleared or badly published: the default", async () => {
    await renderTile(<LiveBidBar01 {...fixtures.wordsCleared} refusal={fixtures.notSent.refusal} />);
    expect(screen.getByText("Your bid didn't go through — try again")).toBeOnTheScreen();
    await renderTile(<LiveBidBar01 {...fixtures.badLiveLayerValues} refusal={fixtures.notSent.refusal} />);
    expect(screen.getByText("Your bid didn't go through — try again")).toBeOnTheScreen();
  });

  test("before the first bid, the PM can say so instead of the starting bid", async () => {
    await renderTile(<LiveBidBar01 {...fixtures.yetToBid} />);
    expect(screen.getByText("Yet to bid")).toBeOnTheScreen();
  });

  test("no round open: nothing", async () => {
    await renderTile(<LiveBidBar01 {...fixtures.hidden} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("takes its words from the Live Layer", async () => {
    await renderTile(<LiveBidBar01 {...fixtures.relabelled} closesAt={Date.now() + 9_950} />);
    expect(screen.getByText("Top bid:")).toBeOnTheScreen();
    expect(screen.getByText("Other")).toBeOnTheScreen();
    expect(screen.getByText("Offer $50.00")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Offer more than $50.00" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Slide to offer $50.00" })).toBeOnTheScreen();
    expect(screen.getByLabelText(/^Top bid \$45\.00, 00h : 00m : (10|09)s to go$/)).toBeOnTheScreen();
    await renderTile(<LiveBidBar01 {...fixtures.relabelled} step="terms" />);
    expect(screen.getByRole("button", { name: "Not now" })).toBeOnTheScreen();
  });

  test("every cleared word falls back to its default, so every control keeps a name", async () => {
    const user = userEvent.setup();
    await renderTile(<LiveBidBar01 {...fixtures.wordsCleared} />);
    expect(screen.getByText("Highest Bid:")).toBeOnTheScreen();
    expect(screen.getByText("Bid $50.00")).toBeOnTheScreen();
    expect(custom()).toBeOnTheScreen();
    await user.press(custom());
    expect(screen.getByRole("header", { name: "Place a Custom Bid" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Skip" })).toBeOnTheScreen();
    await renderTile(<LiveBidBar01 {...fixtures.wordsCleared} step="terms" />);
    expect(screen.getByRole("button", { name: "Agree and Continue" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Close without accepting" })).toBeOnTheScreen();
    expect(screen.getByText(/binding commitment/)).toBeOnTheScreen();
  });

  test("restyled from the Live Layer", async () => {
    await renderTile(<LiveBidBar01 {...fixtures.restyled} />);
    expect(screen.getByText("$45.00")).toHaveStyle({ color: "#FFC107" });
    expect(slide()).toHaveStyle({ backgroundColor: "#FFC107" });
    expect(custom()).toHaveStyle({ backgroundColor: "#00000099" });
    expect(screen.getByText("Custom")).toHaveStyle({ color: "#FFF8E1" });
    expect(drawnByTile()[0]).toHaveStyle({ paddingLeft: 4, paddingRight: 12, marginBottom: 6 });
  });

  test("by default the Custom button and the track have no outline: a see-through border over their own fill (§6.2 rule 17)", async () => {
    await renderTile(<LiveBidBar01 {...fixtures.bidding} closesAt={Date.now() + 60_000} />);
    expect(custom()).toHaveStyle({ borderWidth: 1, borderColor: "transparent", backgroundColor: THEME.colors.onBackground.light });
    expect(slide().parent?.parent).toHaveStyle({ borderWidth: 1, borderColor: "transparent", backgroundColor: THEME.colors.onBackground.light });
  });

  test("the PM's outline round a see-through Custom button and track; cleared, no outline over the background", async () => {
    await renderTile(<LiveBidBar01 {...fixtures.outlined} />);
    expect(custom()).toHaveStyle({ borderWidth: 1, borderColor: THEME.colors.accent.light, backgroundColor: "transparent" });
    expect(slide().parent?.parent).toHaveStyle({ borderWidth: 1, borderColor: THEME.colors.accent.light, backgroundColor: "transparent" });
    await renderTile(<LiveBidBar01 {...fixtures.outlineCleared} />);
    expect(custom()).toHaveStyle({ borderColor: "transparent", backgroundColor: "#00000099" });
    expect(slide().parent?.parent).toHaveStyle({ borderColor: "transparent", backgroundColor: "#00000099" });
  });

  test("the clock's digits take the PM's colour, on the clock's chip and in a bidding war (§6.2 rule 17)", async () => {
    await renderTile(<LiveBidBar01 {...fixtures.justOpened} {...fixtures.ownTextColors} closesAt={Date.now() + 61_950} />);
    expect(screen.getByText(/^00h : 01m : 0[12]s$/)).toHaveStyle({ color: "#101010" });
    await renderTile(<LiveBidBar01 {...fixtures.biddingWar} {...fixtures.ownTextColors} closesAt={Date.now() + 29_950} />);
    expect(screen.getByText(/^\+ 00h : 00m : (30|29)s$/)).toHaveStyle({ color: "#101010" });
    // The clock's alone: the words over the video keep their white.
    expect(screen.getByText("+30s")).toHaveStyle({ color: "#FFFFFF" });
  });

  test("by default the clock's digits keep today's white in a bidding war too", async () => {
    await renderTile(<LiveBidBar01 {...fixtures.biddingWar} closesAt={Date.now() + 29_950} />);
    expect(screen.getByText(/^\+ 00h : 00m : (30|29)s$/)).toHaveStyle({ color: "#FFFFFF" });
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, blanks, a number, a name cut short", async () => {
    const user = userEvent.setup();
    await renderTile(<LiveBidBar01 {...fixtures.badColours} />);
    expect(screen.getByText("$45.00")).toHaveStyle({ color: "#00FF26" });
    expect(slide()).toHaveStyle({ backgroundColor: "#00FF26" });
    expect(screen.getByText("Bid $50.00")).toHaveStyle({ color: "#111111" });
    expect(custom()).toHaveStyle({ borderColor: "transparent", backgroundColor: THEME.colors.onBackground.light });
    expect(screen.getByText("Custom")).toHaveStyle({ color: THEME.colors.background.light });
    expect(screen.getByText(/^00h : 0[01]m : \d\ds$/).parent).toHaveStyle({ backgroundColor: THEME.colors.onBackground.light });
    expect(screen.getByText(/^00h : 0[01]m : \d\ds$/)).toHaveStyle({ color: "#FFFFFF" });
    await user.press(custom());
    await user.press(screen.getByRole("button", { name: "Bid $55.00" }));
    // The chosen pick and the sheet's bid button.
    for (const button of screen.getAllByRole("button", { name: "Bid $55.00" })) expect(button).toHaveStyle({ backgroundColor: THEME.colors.primary.light });
    for (const words of screen.getAllByText(/\$55\.00/)) expect(words).toHaveStyle({ color: THEME.colors.onPrimary.light });
    await renderTile(<LiveBidBar01 {...fixtures.badBiddingWarColour} closesAt={Date.now() + 29_950} />);
    expect(screen.getByText(/^\+ 00h : 00m : (30|29)s$/).parent).toHaveStyle({ backgroundColor: "#FF5050" });
  });

  test("a bad publish still draws the bar", async () => {
    await renderTile(<LiveBidBar01 {...fixtures.badLiveLayerValues} />);
    expect(screen.getByText("Bid $50.00")).toBeOnTheScreen();
    expect(screen.getByText("Custom")).toBeOnTheScreen();
    expect(slide()).toHaveStyle({ backgroundColor: "#00FF26" });
    expect(custom()).toHaveStyle({ borderColor: "transparent", backgroundColor: THEME.colors.onBackground.light });
    expect(drawnByTile()[0]).toHaveStyle({ paddingLeft: 12, marginBottom: 6 });
  });
});

describe("LiveBidBar01, its custom bid over the keyboard (ENG-942)", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("on Android, the sheet's bottom padding follows the keyboard and is back to 0 once it closes", async () => {
    jest.replaceProperty(Platform, "OS", "android");
    const keyboard = fakeKeyboard();
    const user = userEvent.setup();
    await renderTile(<LiveBidBar01 {...fixtures.justOpened} />);
    await user.press(custom("$20.00"));
    await layOutKeyboardRoom();
    expect(keyboardRoomPadding()).toBe(0);
    await keyboard.up(300);
    // React Native's height leaves out the navigation bar under the keyboard: the safe area's 34 goes back on.
    expect(keyboardRoomPadding()).toBe(300 + 34);
    // Android says it went with the visible area's height, which left KeyboardAvoidingView a gap: none now.
    await keyboard.down();
    expect(keyboardRoomPadding()).toBe(0);
  });

  test("on iOS, KeyboardAvoidingView lifts it by what the keyboard covers, as before", async () => {
    const keyboard = fakeKeyboard();
    const user = userEvent.setup();
    await renderTile(<LiveBidBar01 {...fixtures.justOpened} />);
    await user.press(custom("$20.00"));
    await layOutKeyboardRoom();
    await keyboard.up(336);
    expect(keyboardRoomPadding()).toBe(336);
    await keyboard.down();
    expect(keyboardRoomPadding()).toBe(0);
  });
});
