# Offers design QA

Compared the supplied Offers reference with the portal rendered at 1280 x 1010 using two mocked live offers. The reference includes screenshot-viewer framing and a populated create form. The portal capture uses its default blank form and existing navigation shell.

The preview shows three summary tiles, two offer cards with green badges and switches, muted card footers, and the create panel beside the cards. After the first preview, corrected the date and metrics separators and cleaned up the discount badge. The second preview confirmed the visual corrections. At 390 px, the cards stack without horizontal page overflow.

Verified the Edit menu, time chooser, and pause switch in Edge against mocked API responses. The portal displays the selected offer's actual metrics and shows a code when available. The sample values and redemption-frequency labels in the reference are illustrative.

final result: passed
