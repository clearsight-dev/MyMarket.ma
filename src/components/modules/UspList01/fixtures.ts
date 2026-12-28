import type { UspList01Props } from "./index";

const POINTS = [
  { imageUrl: "https://cdn.example.com/usp-1.png", title: "VIRTUÁLIS LAKBERENDEZÉS", description: "Nézd meg a bútorokat a saját otthonodban vásárlás előtt" },
  { imageUrl: "https://cdn.example.com/usp-2.png", title: "SPÓROLJ A SZÁLLÍTÁSON", description: "Egyre több helyen veheted át rendelésed kényelmesen", collectionHandle: "szallitas" },
];

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  leziter: { items: POINTS } satisfies UspList01Props,
  withHeading: { title: "Miért mi?", items: POINTS } satisfies UspList01Props,
  noItems: { items: [] } satisfies UspList01Props,
  badItems: { items: [null, 7, { imageUrl: "http://insecure.png" }, { title: "  " }] as unknown as UspList01Props["items"] },
};
