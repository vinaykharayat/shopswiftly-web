// The prices drawn on the home page. All but the milk basket, which was read from the app in the same week, come from the blog post "Which grocery app is cheapest in Bengaluru?",
// whose table says how each was taken. Change them together. No Amazon prices here: its rules don't allow it.
const STORES = ["BigBasket", "Blinkit", "DMart", "Flipkart", "Instamart", "JioMart", "Zepto"];

/** `say` finishes the sentence "Same ___, ₹109 apart". */
export const items = [
  { tab: "Coconut oil", say: "coconut oil", name: "Parachute coconut oil, 1 litre", day: "29 December 2026", prices: { JioMart: 431, DMart: 435, BigBasket: 449, Flipkart: 540 } },
  { tab: "Sunflower oil", say: "sunflower oil", name: "Gold Winner sunflower oil, 5 litres", day: "1 January 2027", prices: { Blinkit: 852, Instamart: 871, BigBasket: 877, JioMart: 909 } },
  { tab: "Coffee", say: "coffee", name: "Bru instant coffee, 200 g", day: "21 December 2026", prices: { BigBasket: 373, Blinkit: 373, DMart: 373, Zepto: 373, Flipkart: 416 } },
  { tab: "Paneer", say: "paneer", name: "Milky Mist paneer, 200 g", day: "19 December 2026", prices: { DMart: 95, JioMart: 109, BigBasket: 114, Blinkit: 114, Zepto: 114 } },
  { tab: "Toor dal", say: "toor dal", name: "Tata Sampann toor dal, 1 kg", day: "26 December 2026", prices: { Blinkit: 183, Flipkart: 183, JioMart: 183, Zepto: 183, Instamart: 194 } },
  { tab: "Milk", say: "milk", name: "Heritage toned milk, 500 ml", day: "30 December 2026", prices: { Flipkart: 29, BigBasket: 30, Blinkit: 30, Instamart: 30 } },
].map((item) => {
  const all = Object.values(item.prices), low = Math.min(...all);
  return { ...item, low, gap: Math.max(...all) - low, missing: STORES.filter((s) => !(s in item.prices)) };
});

/** The widest gap. Every item is drawn on this one scale, so a short bar really is a small difference. */
export const SCALE = Math.max(...items.map((i) => i.gap));

/** All 14 items of the same post, by the distance between the lowest and the highest price. */
export const gaps = [
  [109, "Coconut oil", "1 litre"], [57, "Sunflower oil", "5 litres"], [43, "Instant coffee", "200 g"], [21, "Basmati rice", "1 kg"],
  [19, "Paneer", "200 g"], [19, "Washing liquid", "1 litre"], [11, "Toor dal", "1 kg"], [10, "Atta", "5 kg"],
  [8, "Dishwash gel", "750 ml"], [8, "Soap", "125 g"], [2, "Eggs", "10"], [2, "Curd", "400 g"], [1, "Milk", "500 ml"], [0, "Bread", "350 g"],
];

/** Four kinds of milk in Bengaluru, at the end of December 2026. null = the store had no match. */
export const basket = {
  stores: ["Blinkit", "Instamart", "Zepto", "Flipkart"],
  rows: [
    ["Heritage toned", "500 ml", [30, 30, null, 28]],
    ["Nandini Shubham", "500 ml", [null, 32, null, 30]],
    ["Akshayakalpa organic", "500 ml", [null, null, null, 46]],
    ["Amul Moti", "450 ml", [32, null, 32, 32]],
  ],
};
