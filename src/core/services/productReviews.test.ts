import { describe, expect, test } from "@jest/globals";
import { reviewsFrom } from "./productReviews";

// A review as Judge.me's widget feed writes it, cut down.
const HTML = `<div class='jdgm-rev-widg__reviews'><div class='jdgm-rev jdgm-divider-top' data-verified-buyer='true' data-review-id='abc'> <span class='jdgm-rev__rating' data-score='4'></span> <time class='jdgm-rev__timestamp' datetime='2026-12-10T15:15:50Z'></time> <span class='jdgm-rev__author'>H.B.</span> <strong class='jdgm-rev__title'>Tr&egrave;s bon &amp; frais</strong> <div class='jdgm-rev__body'><p>Un</p><p>l&#39;autre</p></div> <div class='jdgm-rev__pics'> <a class='jdgm-rev__pic-link jdgm--loading' href='https://x.example/a.jpg' data-mfp-src='https://x.example/a.jpg?quality=80&amp;width=1024'> <img class='jdgm-rev__pic-img' data-src='https://x.example/a.jpg?quality=80&amp;width=160'> </a> </div> <div class='jdgm-rev__reply-content' data-x="y"><p>Merci</p></div></div></div>`;

describe("reviewsFrom", () => {
  test("reads a review's words, stars, day, photo and the store's reply", () => {
    expect(reviewsFrom(HTML)).toEqual([
      {
        id: "abc", rating: 4, date: "2026-12-10T15:15:50Z", author: "H.B.", verified: true, title: "Tr&egrave;s bon & frais", body: "Un\nl'autre", reply: "Merci",
        photos: [{ full: "https://x.example/a.jpg?quality=80&width=1024", thumb: "https://x.example/a.jpg?quality=80&width=320" }],
      },
    ]);
  });
  test("anything else is no reviews", () => expect(reviewsFrom("<div>No reviews</div>")).toEqual([]));
});
