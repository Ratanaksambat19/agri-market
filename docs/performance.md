# Speed of both apps

Measured on 31 December 2026 by a computer that copies a phone: Chrome, 390 px wide, a processor 4 times slower, nothing saved from an earlier visit. The server was on the same computer, so a real server adds its own time. **A test on a real mid-range Android phone still has to be done.**

## First screen

The target is under 3 seconds on 4G. "Text" is the first text, "Data" is when the sales or deliveries show. Grey boxes show before both.

| Screen | Text, 4G | Data, 4G | Text, slow 4G | Data, slow 4G |
|---|--:|--:|--:|--:|
| Buyer, open sales | 1.0 s | 1.6 s | 3.2 s | 3.7 s |
| Buyer, sign in | 0.9 s | 1.0 s | 2.9 s | 3.1 s |
| Staff, sales | 1.0 s | 1.5 s | 3.1 s | 3.7 s |
| Staff, delivery | not measured | 1.0 s | 3.2 s | 3.6 s |

- 4G is 9 Mbit/s with a delay of 60 ms. Slow 4G is 1.6 Mbit/s with 150 ms.
- **On 4G both apps reach the target. On slow 4G they are up to 0.7 s over it.**
- A first visit loads about 400 to 550 KB. About 200 to 260 KB of that is code. The rest is fonts and pictures. The next visit takes most of it from the phone.

If slow 4G must be faster, start with the fonts, then the code that the first screen does not need.

## Scrolling 100 rows

| List | Middle | Slowest frame |
|---|--:|--:|
| Pickup list | 16.7 ms | 16.8 ms |
| Orders by buyer | 16.7 ms | 16.8 ms |

16.7 ms is 60 pictures a second, so no frame was late.

## The camera library

It is a file of its own of 42 KB, and it loads when the scanner opens. A test in `apps/staff/e2e/scan.spec.ts` keeps it that way.
