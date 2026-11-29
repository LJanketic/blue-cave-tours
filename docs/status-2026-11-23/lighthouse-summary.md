| Page | Preset | Perf | A11y | BP | SEO | LCP s | FCP s | CLS | TBT ms | KB | img save KB | perf runs |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| book_blue-lagoon-morning_group | desktop | 100 | 100 | 100 | 66 | 0.5 | 0.5 | 0.000 | 0 | 85 | 0 | 100/100 |
| book_blue-lagoon-morning_group | mobile | 98 | 100 | 100 | 66 | 1.5 | 1.2 | 0.000 | 48 | 85 | 0 | 98/100 |
| contact | desktop | 100 | 100 | 100 | 100 | 0.4 | 0.3 | 0.000 | 0 | 33 | 0 | 100/100 |
| contact | mobile | 98 | 100 | 100 | 100 | 1.2 | 1.1 | 0.000 | 0 | 33 | 0 | 98/98 |
| destinations_blue-cave | desktop | 100 | 100 | 100 | 100 | 0.5 | 0.4 | 0.000 | 0 | 475 | 88 | 100/100 |
| destinations_blue-cave | mobile | 98 | 100 | 100 | 100 | 1.7 | 1.0 | 0.000 | 0 | 193 | 0 | 98/100 |
| faq | desktop | 100 | 100 | 100 | 100 | 0.4 | 0.4 | 0.000 | 0 | 73 | 0 | 100/100 |
| faq | mobile | 98 | 100 | 100 | 100 | 1.2 | 1.1 | 0.000 | 0 | 74 | 0 | 98/98 |
| home | desktop | 99 | 100 | 100 | 100 | 0.6 | 0.4 | 0.000 | 0 | 622 | 150 | 99/99 |
| home | mobile | 97 | 100 | 100 | 100 | 2.0 | 1.3 | 0.000 | 0 | 609 | 111 | 97/98 |
| tours | desktop | 99 | 100 | 100 | 100 | 0.7 | 0.5 | 0.000 | 0 | 374 | 134 | 99/100 |
| tours | mobile | 97 | 100 | 100 | 100 | 1.8 | 1.2 | 0.000 | 2 | 295 | 0 | 97/97 |
| tours_blue-cave-hvar-5-islands | desktop | 100 | 100 | 100 | 100 | 0.7 | 0.4 | 0.000 | 0 | 457 | 0 | 100/100 |
| tours_blue-cave-hvar-5-islands | mobile | 100 | 100 | 100 | 100 | 1.6 | 1.0 | 0.020 | 0 | 189 | 0 | 100/100 |
| tours_blue-lagoon-afternoon | desktop | 100 | 100 | 100 | 100 | 0.7 | 0.4 | 0.000 | 0 | 443 | 72 | 100/100 |
| tours_blue-lagoon-afternoon | mobile | 97 | 100 | 100 | 100 | 1.9 | 1.3 | 0.042 | 0 | 151 | 0 | 97/99 |
| tours_blue-lagoon-morning | desktop | 99 | 100 | 100 | 100 | 0.8 | 0.5 | 0.000 | 0 | 444 | 72 | 99/100 |
| tours_blue-lagoon-morning | mobile | 97 | 100 | 100 | 100 | 1.8 | 1.2 | 0.000 | 11 | 151 | 0 | 97/100 |
| tours_create-perfect-day-private | desktop | 100 | 100 | 100 | 100 | 0.6 | 0.4 | 0.000 | 0 | 309 | 0 | 100/100 |
| tours_create-perfect-day-private | mobile | 98 | 100 | 100 | 100 | 1.5 | 1.1 | 0.000 | 0 | 141 | 0 | 98 |
| tours_dubrovnik-one-way | desktop | 100 | 100 | 100 | 100 | 0.4 | 0.3 | 0.000 | 0 | 78 | 0 | 100/100 |
| tours_dubrovnik-one-way | mobile | 99 | 100 | 100 | 100 | 1.3 | 1.1 | 0.051 | 0 | 78 | 0 | 99/100 |
| tours_golden-horn-brac-hvar | desktop | 100 | 100 | 100 | 100 | 0.7 | 0.5 | 0.000 | 0 | 303 | 43 | 100/100 |
| tours_golden-horn-brac-hvar | mobile | 100 | 100 | 100 | 100 | 1.4 | 0.9 | 0.013 | 0 | 135 | 0 | 100/100 |
| tours_hvar-red-rocks-pakleni | desktop | 100 | 100 | 100 | 100 | 0.4 | 0.2 | 0.000 | 0 | 303 | 43 | 100/100 |
| tours_hvar-red-rocks-pakleni | mobile | 98 | 100 | 100 | 100 | 1.6 | 1.2 | 0.000 | 0 | 135 | 0 | 98/100 |

## failing audits desktop
- network-dependency-tree-insight x26: [('book_blue-lagoon-morning_group', ''), ('book_blue-lagoon-morning_group', ''), ('contact', '')]
- render-blocking-insight x26: [('book_blue-lagoon-morning_group', ''), ('book_blue-lagoon-morning_group', ''), ('contact', '')]
- image-delivery-insight x18: [('destinations_blue-cave', 'Est savings of 73\xa0KiB'), ('destinations_blue-cave', 'Est savings of 73\xa0KiB'), ('home', 'Est savings of 170\xa0KiB')]
- uses-responsive-images x13: [('destinations_blue-cave', 'Est savings of 88\xa0KiB'), ('destinations_blue-cave', 'Est savings of 88\xa0KiB'), ('home', 'Est savings of 150\xa0KiB')]
- lcp-discovery-insight x4: [('tours_blue-cave-hvar-5-islands', ''), ('tours_blue-cave-hvar-5-islands', ''), ('tours_blue-lagoon-morning', '')]
- is-crawlable x2: [('book_blue-lagoon-morning_group', ''), ('book_blue-lagoon-morning_group', '')]
- server-response-time x2: [('tours', 'Root document took 670\xa0ms'), ('tours_blue-lagoon-morning', 'Root document took 610\xa0ms')]
- document-latency-insight x2: [('tours', 'Est savings of 570\xa0ms'), ('tours_blue-lagoon-morning', 'Est savings of 510\xa0ms')]

## failing audits mobile
- network-dependency-tree-insight x25: [('book_blue-lagoon-morning_group', ''), ('book_blue-lagoon-morning_group', ''), ('contact', '')]
- render-blocking-insight x25: [('book_blue-lagoon-morning_group', 'Est savings of 100\xa0ms'), ('book_blue-lagoon-morning_group', 'Est savings of 130\xa0ms'), ('contact', 'Est savings of 90\xa0ms')]
- render-blocking-resources x23: [('book_blue-lagoon-morning_group', 'Est savings of 0\xa0ms'), ('book_blue-lagoon-morning_group', 'Est savings of 0\xa0ms'), ('contact', 'Est savings of 0\xa0ms')]
- image-delivery-insight x9: [('destinations_blue-cave', 'Est savings of 66\xa0KiB'), ('home', 'Est savings of 284\xa0KiB'), ('home', 'Est savings of 397\xa0KiB')]
- is-crawlable x2: [('book_blue-lagoon-morning_group', ''), ('book_blue-lagoon-morning_group', '')]
- uses-responsive-images x2: [('home', 'Est savings of 111\xa0KiB'), ('home', 'Est savings of 111\xa0KiB')]
- forced-reflow-insight x1: [('tours', '')]
