# The Friday Merge editorial guide

Readers should finish Friday’s email able to explain one major development to a colleague and make a better decision about several others. Write for someone who missed the daily news and still wants the technical details.

## Build the issue

1. **Collect leads.** The desk’s research draft selects up to five recent links from distinct domains. Trace every lead to the original release, paper, engineering post or policy. Check the event date as well as the page date. Keep the live feed and Open Dev Society updates separate from this letter.
2. **Pick the lead.** Choose a consequential change with enough evidence to explain how it works. Open with a specific result or question. Follow it through an example, a mechanism, a tradeoff and a decision. Say who measured each number, against what baseline, under what conditions and what it leaves out.
3. **Cover the week.** Include several distinct developments across infrastructure, open source, developer tools and AI. For each, show a reader what changed in practice. Report phased availability and experimental features accurately. Cut any item that adds only a headline.
4. **Give readers something they can check.** Run the example, inspect the output and verify the source link. Label hypothetical numbers as examples. Provide the essential information in prose so an email client with images disabled still works.
5. **Edit the package.** Use a short subject built around the lead, a date, a short introduction, descriptive source links and one useful visual. A typical issue can support 1,200–1,800 words. Let the evidence determine length. Keep sponsored material labeled and independent. Leave unsold slots empty.
6. **Check on Thursday and again before sending.** Open every source, check for corrections, inspect the issue at phone width, read the plain-text proof, confirm the subject and test the web link. Replace all editorial notes before scheduling. Review corrections in the web archive and disclose material changes to readers.

## Layout and reader responses

Start with the date, publication masthead, headline, summary and share links. Follow the partner credit with the welcome, title creative and a short jobs list. Verify each posting on the employer’s site before sending. Put the chart beside the numbers it explains. Close with a multiple-choice question, takeaways, the primary source and a feedback prompt. The first issue links to the archive in place of a previous edition.

The quiz explains the answer without collecting responses. Email feedback links open the web edition for confirmation. A submit stores one vote per issue and browser cookie. The latest choice replaces the earlier one. Run the publication schema migration before deploying. Review responses with `SELECT issue, vote, count(*) FROM press.desk_feedback GROUP BY issue, vote` (omit `press.` on SQLite).

## Show placements to a sponsor

Open an issue with `?sponsors=all` to show both formats. Use `?sponsors=title`, `?sponsors=featured` or `?sponsors=exclusive` to show a single plan. The title partner gets a partner credit below the share links and an illustrated message after the welcome. The featured message follows the complete lead story. Exclusive gives one partner both spaces with different copy. Each example links to the matching campaign brief.

The development server shows both examples on issue 001 by default. Select **View reader edition** or use `?sponsors=off` to see the actual issue. Production readers see only assigned campaigns by default. The example names and messages are illustrative. The preview command creates a separate pair of `-sponsors` proofs. Share these for layout review only. The sender rejects sample issues. For issue 001, enter approved copy in the launch edition before generating the final proofs. Later desk editions use approved bookings at scheduling time.
