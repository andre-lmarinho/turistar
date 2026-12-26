import { expect, it } from "vitest";

import { parseListings } from "./guideListings";

it("reads the places to see, do and eat, and skips the rest of the guide", () => {
  const guide = `
Rome is '''big'''. {{pagebanner|Rome.jpg}}
* {{see
| name=Christ the Redeemer | alt= | url=https://example.test/
| lat=-22.95 | long=-43.21 | wikidata=Q506938
| content=The {{m|710}} peak, a [[Rio de Janeiro/Zona Sul|view]] of the bay.
}}
* {{Eat|name=[[Trastevere|Da ''Enzo'' &amp; Figli]]|lat=0|long=12.47}}
* {{do | name=Free walking tour | lat= | long= }}
* {{sleep | name=Grand Hotel | lat=41.9 | long=12.4 }}
* {{see | name= | lat=41.9 | long=12.4 }}
<!-- {{see | name=Closed museum | lat=41.9 | long=12.4 }} -->`;

  expect(parseListings(guide)).toEqual([
    {
      group: "see",
      name: "Christ the Redeemer",
      latitude: -22.95,
      longitude: -43.21,
      wikidataId: "Q506938",
    },
    { group: "eat", name: "Da Enzo & Figli", latitude: 0, longitude: 12.47 },
    { group: "do", name: "Free walking tour" },
  ]);
});

it("reads a page full of comments that never end", () => {
  const start = performance.now();
  expect(parseListings(`{{see | name=Tower }}${"<!--".repeat(400_000)}`)).toHaveLength(1);
  expect(performance.now() - start).toBeLessThan(2000);
});

it.each([
  ["Café <sup>new</sup> Colombo<br/>", "Café new Colombo"],
  ["Tower <scr''ipt src=x", "Tower"],
  ["<<b>script>alert(1)", "script>alert(1)"],
])("opens no tag in the name %j", (name, expected) => {
  expect(parseListings(`{{see | name=${name} }}`)).toMatchObject([{ name: expected }]);
});

it("treats a position that is not a number as no position", () => {
  expect(parseListings("{{see | name=Tower | lat=NA | long=NA }}")).toEqual([
    { group: "see", name: "Tower" },
  ]);
});
