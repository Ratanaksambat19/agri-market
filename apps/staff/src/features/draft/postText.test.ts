import { expect, it } from "vitest";
import { readPost } from "./postText";

it("splits bold and plain text, and keeps the line breaks", () => {
  expect(readPost("<b>បន្លែចម្រុះ</b>\nពីកំពង់ធំ\n\nត្រកួន: 3,000 ៛/គីឡូ<br>បិទម៉ោង <b>15:00</b>")).toEqual([
    { text: "បន្លែចម្រុះ", bold: true },
    { text: "\nពីកំពង់ធំ\n\nត្រកួន: 3,000 ៛/គីឡូ", bold: false },
    { text: "\n", bold: false },
    { text: "បិទម៉ោង ", bold: false },
    { text: "15:00", bold: true },
  ]);
});

it("shows letters that HTML writes in another way", () => {
  expect(readPost("Tom &amp; Jerry&#39;s &lt;b&gt; &quot;1&#x20;kg&quot; &amp;lt; &unknown; & &#9999999;")).toEqual([
    { text: "Tom & Jerry's <b> \"1 kg\" &lt; &unknown; & &#9999999;", bold: false },
  ]);
});

it("shows any other tag as text", () => {
  expect(readPost('<img src=x onerror="alert(1)">')).toEqual([{ text: '<img src=x onerror="alert(1)">', bold: false }]);
  expect(readPost("")).toEqual([]);
});
