# The Friday Merge sponsorships

## Handling leads

Run `npm run newsletter -- sponsors` on the system with the publication database. It shows active subscriptions, the four latest issues with accepted sends, and the 25 newest inquiry IDs. Use `npm run newsletter -- sponsors 7` to read inquiry 7 privately. The form stores inquiries in the publication database. It does not send notifications, book inventory or collect payment. Check it regularly.

Provide the newsletter figures with a date and exclude test activity. SMTP acceptance does not establish delivery or readership. OpenStock's 15,000+ users describe the team's product audience. Never include them in newsletter reach.

For each interested sponsor, agree on Fridays, placement, price, reporting, copy and destination in writing. Record booked and paid amounts separately. Keep previously agreed prices. Use a distinct tagged URL for each placement and ask the partner for attributed trials or signups after seven days.

## Publishing approved copy

Add only approved placements to the relevant edition in `src/lib/editions.ts`. Set `titleSponsor` for the masthead credit and opening message, `sponsor` for the block after the lead, or both with the same company and distinct messages for Exclusive. Each object takes company, copy, label and url. Limit each message to 280 characters. Inspect both formats with `npm run newsletter -- preview <slug>` and check the web edition. Do not publish an inquiry automatically.
