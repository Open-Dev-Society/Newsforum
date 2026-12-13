import { count } from "drizzle-orm";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import * as schema from "./schema";

type OpenForumDb = BetterSQLite3Database<typeof schema>;

export function seedIfEmpty(db: OpenForumDb): void {
  const existing = db.select({ value: count() }).from(schema.stories).get();
  if (existing && existing.value > 0) {
    return;
  }

  const now = new Date();
  const ago = (minutes: number) =>
    new Date(now.getTime() - minutes * 60_000).toISOString();

  const seedStories = [
    {
      slug: "open-weight-reasoning-models-hit-laptop-speed",
      title: "Local Reasoning Models Just Crossed 80 Tokens/Sec on Consumer Laptops",
      summary:
        "Quantized 32B reasoning weights paired with speculative draft decoding are streaming multi-step chain-of-thought offline faster than cloud APIs did a year ago.",
      crispyTakeJson: JSON.stringify([
        "4-bit KV quantization cuts unified memory footprint by 58% with negligible coding benchmark loss.",
        "Draft-model speculative decoding doubles throughput on M-series and consumer RTX GPUs.",
        "Zero-latency IDE autocomplete and local background agents no longer require API keys.",
      ]),
      whyItMatters:
        "When multi-step reasoning runs free on-device, AI shifts from metered API SaaS into a zero-marginal-cost OS layer.",
      bullCase:
        "Enterprise security teams and IDE vendors immediately swap cloud autocomplete for local-first weights, compressing inference bills by 60–80%.",
      bearCase:
        "Long-context agentic refactors (100k+ tokens) still degrade fast under 4-bit quantization compared to frontier cloud clusters.",
      signalScore: 95,
      body: `Local AI just crossed a practical UX threshold. Using aggressive 4-bit KV-cache quantization paired with lightweight draft models, developers are now streaming multi-step reasoning outputs at over 80 tokens per second right on everyday laptops.\n\nFor engineering leaders, the shift changes unit economics overnight: privacy-sensitive workflows, offline coding copilots, and background desktop automations no longer need to ship every keystroke to a cloud endpoint.\n\nExpect major developer platforms to standardize on hybrid routing—instant local models handling 85% of edits, reserving frontier cloud compute strictly for cross-repository planning.`,
      category: "AI",
      sourceName: "Open Forum Brief",
      sourceUrl: "https://huggingface.co/models",
      domain: "huggingface.co",
      author: "Maya Lin",
      readMinutes: 2,
      coverVariant: "neural-orb",
      isFeatured: true,
      isBreaking: true,
      upvotes: 418,
      fireCount: 164,
      mindblownCount: 92,
      bullishCount: 184,
      skepticCount: 41,
      commentCount: 3,
      repoStatsJson: JSON.stringify({ stars: 18400, language: "CUDA / Metal" }),
      publishedAt: ago(18),
      createdAt: ago(18),
    },
    {
      slug: "ai-infrastructure-capex-wave-semiconductors",
      title: "AI Infrastructure Spend Surges Past $250B Annualized as Custom Chips Ramp",
      summary:
        "Hyperscalers are locking multi-year wafer, HBM memory, and 800G optical networking capacity ahead of street consensus estimates.",
      crispyTakeJson: JSON.stringify([
        "Quarterly filings show hyperscaler CapEx accelerating 14% above prior consensus expectations.",
        "Custom inference ASICs and 800G optical switches are taking rack share rapidly.",
        "Foundry utilization at sub-3nm nodes has returned above 95%.",
      ]),
      whyItMatters:
        "Hardware packaging, power delivery, and HBM memory bandwidth—not demand—remain the true speed limit of AI scale.",
      bullCase:
        "Enterprise inference workloads are doubling every two quarters, justifying sustained multi-year optical and custom-silicon buildouts.",
      bearCase:
        "If application-layer software ROI lags behind $250B/yr CapEx depreciation schedules, hyperscalers risk a sharp digestion quarter.",
      signalScore: 92,
      body: `Follow the hardware money: major cloud providers are locking in multi-year wafer and optical interconnect capacity well into 2027.\n\nInstead of buying only off-the-shelf GPUs, hyperscalers are splitting workloads—deploying custom silicon for predictable inference traffic while reserving flagship accelerators for frontier training runs.`,
      category: "Markets",
      sourceName: "Market Pulse",
      sourceUrl: "https://www.sec.gov/edgar/searchedgar/companysearch",
      domain: "sec.gov",
      author: "Devon Brooks",
      readMinutes: 2,
      coverVariant: "market-pulse",
      isFeatured: false,
      isBreaking: true,
      upvotes: 312,
      fireCount: 89,
      mindblownCount: 41,
      bullishCount: 204,
      skepticCount: 68,
      commentCount: 1,
      repoStatsJson: JSON.stringify({ hnScore: 312 }),
      publishedAt: ago(42),
      createdAt: ago(42),
    },
    {
      slug: "apple-nvidia-next-gen-chip-packaging-race",
      title: "Inside the Next-Gen Silicon Packaging Race: CoWoS, Glass Substrates & 2nm",
      summary:
        "Making transistors smaller isn't enough anymore—stitching high-density chiplets together cleanly is where the real speed gains live.",
      crispyTakeJson: JSON.stringify([
        "Advanced 2.5D/3D packaging now determines AI accelerator supply just as much as lithography.",
        "Glass-core substrates reduce warp on mega-sized multi-die server packages.",
        "Apple, NVIDIA, and AMD are competing for the same foundry packaging lines.",
      ]),
      whyItMatters:
        "Packaging bottlenecks explain why flagship compute parts sell out months before wafer fabs slow down.",
      bullCase:
        "Glass substrates + hybrid bonding open another 10x interconnect density jump even as optical lithography approaches physical limits.",
      bearCase:
        "Glass fragility and thermal cycling yields remain tricky in high-volume production until 2027.",
      signalScore: 89,
      body: `If you want to predict next year's hardware shortages, watch advanced packaging lines instead of raw transistor counts.\n\nChipmakers are moving to massive multi-chiplet modules connected over ultra-dense silicon interposers, pushing thermal design and glass substrates to center stage.`,
      category: "Tech",
      sourceName: "Silicon Watch",
      sourceUrl: "https://www.semi.org/",
      domain: "semi.org",
      author: "Kenji Sato",
      readMinutes: 3,
      coverVariant: "chip-prism",
      isFeatured: false,
      isBreaking: false,
      upvotes: 267,
      fireCount: 112,
      mindblownCount: 74,
      bullishCount: 132,
      skepticCount: 29,
      commentCount: 1,
      repoStatsJson: JSON.stringify({ hnScore: 267 }),
      publishedAt: ago(75),
      createdAt: ago(75),
    },
    {
      slug: "tiny-teams-shipping-10m-arr-products",
      title: "Why 5-Person Dev Teams Are Quietly Out-Shipping 200-Person Startups",
      summary:
        "Lean founders pairing AI-native workflows with single-binary backends are hitting profitability before touching institutional Series A rounds.",
      crispyTakeJson: JSON.stringify([
        "AI-assisted architecture + cohesive frameworks shrink MVP delivery from quarters to weekends.",
        "Zero-ops SQLite and single-node deployments keep cloud burn near zero past $1M+ ARR.",
        "VCs are pivoting toward revenue-per-engineer rather than headcount growth.",
      ]),
      whyItMatters:
        "Execution velocity and sharp design taste now outweigh large engineering org charts.",
      bullCase:
        "AI coding tools give tiny high-taste teams 10x leverage with zero coordination tax or bloated PM layers.",
      bearCase:
        "Low barrier to copying UI means distribution moats, data network effects, and enterprise trust matter even more.",
      signalScore: 91,
      body: `Across YC, indie founders, and developer platforms, a structural shift is underway: compact 3-to-6 engineer teams are reaching meaningful ARR without bloated infrastructure.\n\nInstead of spinning up 14 microservices and a platform org on day one, winning teams ship cohesive monoliths and obsess over craft and distribution.`,
      category: "Startups",
      sourceName: "Founder Wire",
      sourceUrl: "https://news.ycombinator.com/",
      domain: "news.ycombinator.com",
      author: "Elena Vance",
      readMinutes: 2,
      coverVariant: "startup-arc",
      isFeatured: false,
      isBreaking: false,
      upvotes: 294,
      fireCount: 141,
      mindblownCount: 53,
      bullishCount: 156,
      skepticCount: 34,
      commentCount: 1,
      repoStatsJson: JSON.stringify({ hnScore: 294 }),
      publishedAt: ago(110),
      createdAt: ago(110),
    },
    {
      slug: "browser-sqlite-wasm-instant-apps",
      title: "Browser Apps Feel Instant Again Thanks to Local SQLite + Sync Engines",
      summary:
        "Putting a real SQL query engine right inside the browser tab kills loading spinners and gives web apps native desktop snap.",
      crispyTakeJson: JSON.stringify([
        "OPFS file handles allow WebAssembly SQLite reads and writes in under 2 milliseconds.",
        "Optimistic mutations execute locally while background sync reconciles conflicts cleanly.",
        "End users immediately feel zero-flicker responsiveness on every click.",
      ]),
      whyItMatters:
        "Perceived speed compounds engagement: sub-16ms interfaces consistently beat cloud spinner dashboards.",
      bullCase:
        "Local-first sync engines turn brittle React CRUD apps into offline-resilient, desktop-grade workspaces.",
      bearCase:
        "Multi-device schema migrations, auth permissions, and conflict resolution add nontrivial backend complexity.",
      signalScore: 87,
      body: `Users don't care whether your state manager is clever—they notice instantly whether clicking a tab takes 16ms or 800ms.\n\nBy keeping a local queryable cache right inside the browser and syncing diffs asynchronously, modern web products finally match native desktop responsiveness.`,
      category: "Dev",
      sourceName: "GitHub / Dev",
      sourceUrl: "https://sqlite.org/wasm/doc/trunk/index.md",
      domain: "sqlite.org",
      author: "Tariq Mansoor",
      readMinutes: 2,
      coverVariant: "terminal-wave",
      isFeatured: false,
      isBreaking: false,
      upvotes: 229,
      fireCount: 77,
      mindblownCount: 68,
      bullishCount: 118,
      skepticCount: 24,
      commentCount: 0,
      repoStatsJson: JSON.stringify({ stars: 9420, language: "TypeScript / Rust" }),
      publishedAt: ago(165),
      createdAt: ago(165),
    },
    {
      slug: "solid-state-batteries-ev-wearables-breakthrough",
      title: "Solid-State Battery Pilots Hit 450 Wh/kg—What Changes for Laptops & EVs",
      summary:
        "Higher energy density and 12-minute charge curves are moving from academic papers onto automotive and device pilot lines.",
      crispyTakeJson: JSON.stringify([
        "450 Wh/kg cells deliver roughly 40% longer runtime within identical chassis weight.",
        "Ceramic solid electrolytes dramatically reduce thermal runaway risk.",
        "First commercial batches target premium AI wearables, drones, and flagship EVs.",
      ]),
      whyItMatters:
        "Battery density unlocks multi-day edge AI hardware and featherweight workstations.",
      bullCase:
        "Pilot lines validating >1,000 cycles prove solid-state cells can transition from lab demos into luxury electronics first.",
      bearCase:
        "Cost per kWh remains far above mature LFP packs for mass-market grid or budget EV adoption.",
      signalScore: 84,
      body: `Energy density has quietly lagged behind compute for decades. New pilot production runs for solid-state cells show meaningful gains in cycle life and fast-charge safety, setting up hardware breakthroughs across laptops, robotics, and mobility.`,
      category: "Science",
      sourceName: "Frontier Lab",
      sourceUrl: "https://www.nature.com/",
      domain: "nature.com",
      author: "Aria Patel",
      readMinutes: 2,
      coverVariant: "orbit-net",
      isFeatured: false,
      isBreaking: false,
      upvotes: 185,
      fireCount: 64,
      mindblownCount: 83,
      bullishCount: 91,
      skepticCount: 38,
      commentCount: 0,
      repoStatsJson: JSON.stringify({}),
      publishedAt: ago(220),
      createdAt: ago(220),
    },
    {
      slug: "voice-native-interfaces-replacing-forms",
      title: "Sub-300ms Voice AI Is Turning Clunky SaaS Forms Into Live Conversations",
      summary:
        "Native audio-in/audio-out streaming models drop response turn latency below human pause thresholds.",
      crispyTakeJson: JSON.stringify([
        "End-to-end speech transformers remove clumsy ASR-LLM-TTS pipeline delays.",
        "Interruptible duplex audio streams handle natural human mid-sentence corrections.",
        "Mobile support, logistics, and booking apps see highest conversion lift.",
      ]),
      whyItMatters:
        "Interfaces win when friction vanishes—speaking intent beats tapping seven nested dropdowns.",
      bullCase:
        "Real-time voice + canvas hybrids disrupt legacy call centers and complex mobile intake software.",
      bearCase:
        "High background noise, accents, and regulatory audit logging still favor explicit visual confirmation in finance/health.",
      signalScore: 82,
      body: `Earlier voice assistants failed because 2-second pauses broke the illusion of conversation. With native audio-in/audio-out models responding in ~250ms, voice is finally becoming a genuine UI upgrade for mobile and hands-free tools.`,
      category: "AI",
      sourceName: "Product Radar",
      sourceUrl: "https://github.com/trending",
      domain: "github.com",
      author: "Maya Lin",
      readMinutes: 2,
      coverVariant: "signal-radar",
      isFeatured: false,
      isBreaking: false,
      upvotes: 176,
      fireCount: 58,
      mindblownCount: 47,
      bullishCount: 88,
      skepticCount: 33,
      commentCount: 0,
      repoStatsJson: JSON.stringify({ stars: 6150, language: "Python" }),
      publishedAt: ago(280),
      createdAt: ago(280),
    },
    {
      slug: "crypto-stablecoin-rails-fintech-adoption",
      title: "Fintechs Are Quietly Using Stablecoin Rails Under the Hood for Instant B2B Payouts",
      summary:
        "Global payroll and treasury platforms are settling cross-border invoices in seconds instead of 3-day correspondent wire delays.",
      crispyTakeJson: JSON.stringify([
        "24/7 settlement removes weekend FX lockups and multi-hop banking fees.",
        "End users hold familiar fiat balances while programmable settlement stays invisible.",
        "Major payment processors are shipping compliant treasury APIs.",
      ]),
      whyItMatters:
        "Crypto infrastructure goes mainstream when it disappears into boring, reliable fintech plumbing.",
      bullCase:
        "Programmable B2B dollar rails capture trillions in cross-border working capital trapped in SWIFT settlement windows.",
      bearCase:
        "Banking off-ramp compliance rules and regional stablecoin licensing fragmentation remain acute.",
      signalScore: 85,
      body: `Cross-border B2B payments have long suffered from opaque FX spreads and multi-day clearing windows. Modern fintech platforms are wrapping instant digital dollar rails behind familiar bank-like UX so companies move money globally at internet speed.`,
      category: "Markets",
      sourceName: "Fintech Wire",
      sourceUrl: "https://www.bis.org/",
      domain: "bis.org",
      author: "Devon Brooks",
      readMinutes: 2,
      coverVariant: "quantum-mesh",
      isFeatured: false,
      isBreaking: false,
      upvotes: 162,
      fireCount: 49,
      mindblownCount: 28,
      bullishCount: 112,
      skepticCount: 44,
      commentCount: 0,
      repoStatsJson: JSON.stringify({}),
      publishedAt: ago(340),
      createdAt: ago(340),
    },
  ];

  const inserted = db
    .insert(schema.stories)
    .values(seedStories)
    .returning({ id: schema.stories.id, slug: schema.stories.slug })
    .all();

  const bySlug = new Map(inserted.map((s) => [s.slug, s.id]));

  db.insert(schema.marketSnapshots)
    .values([
      {
        symbol: "BTC",
        name: "Bitcoin",
        price: 96420.0,
        changePct: 2.84,
        kind: "crypto",
        sparklineJson: JSON.stringify([92100, 93200, 92850, 94100, 95300, 95900, 96420]),
        isLive: false,
        updatedAt: ago(5),
      },
      {
        symbol: "ETH",
        name: "Ethereum",
        price: 3685.4,
        changePct: 3.42,
        kind: "crypto",
        sparklineJson: JSON.stringify([3490, 3520, 3545, 3590, 3610, 3655, 3685.4]),
        isLive: false,
        updatedAt: ago(5),
      },
      {
        symbol: "SOL",
        name: "Solana",
        price: 228.15,
        changePct: 4.91,
        kind: "crypto",
        sparklineJson: JSON.stringify([211, 214, 218, 216, 221, 225, 228.15]),
        isLive: false,
        updatedAt: ago(5),
      },
      {
        symbol: "NVDA",
        name: "NVIDIA",
        price: 147.8,
        changePct: 2.15,
        kind: "tech",
        sparklineJson: JSON.stringify([141.2, 142.8, 144.1, 143.6, 145.9, 146.7, 147.8]),
        isLive: false,
        updatedAt: ago(10),
      },
      {
        symbol: "AAPL",
        name: "Apple",
        price: 234.6,
        changePct: 0.74,
        kind: "tech",
        sparklineJson: JSON.stringify([231.5, 232.1, 232.9, 233.2, 233.8, 234.1, 234.6]),
        isLive: false,
        updatedAt: ago(10),
      },
      {
        symbol: "MSFT",
        name: "Microsoft",
        price: 436.2,
        changePct: 1.18,
        kind: "tech",
        sparklineJson: JSON.stringify([428.0, 429.5, 431.2, 432.0, 434.1, 435.0, 436.2]),
        isLive: false,
        updatedAt: ago(10),
      },
    ])
    .run();

  db.insert(schema.polls)
    .values([
      {
        question: "What will dominate your daily engineering workflow 12 months from now?",
        category: "AI",
        optionsJson: JSON.stringify([
          { label: "Frontier cloud coding agents", votes: 142 },
          { label: "Fast local open-weight models", votes: 118 },
          { label: "Hybrid local + cloud routing", votes: 219 },
        ]),
        totalVotes: 479,
        createdAt: ago(120),
      },
      {
        question: "Which sector looks most undervalued in tech right now?",
        category: "Markets",
        optionsJson: JSON.stringify([
          { label: "Energy & grid infra for AI", votes: 186 },
          { label: "Local-first developer tools", votes: 94 },
          { label: "Robotics & edge silicon", votes: 151 },
        ]),
        totalVotes: 431,
        createdAt: ago(240),
      },
    ])
    .run();

  const leadId = bySlug.get("open-weight-reasoning-models-hit-laptop-speed")!;
  const mktId = bySlug.get("ai-infrastructure-capex-wave-semiconductors")!;
  const chipId = bySlug.get("apple-nvidia-next-gen-chip-packaging-race")!;
  const startupId = bySlug.get("tiny-teams-shipping-10m-arr-products")!;

  const c1 = db
    .insert(schema.comments)
    .values({
      storyId: leadId,
      parentId: null,
      authorName: "Rohan Verma",
      authorTag: "ML Systems",
      stance: "Builder",
      body: "Running 32B quantized weights locally on my laptop on flights completely changed my shipping cadence. Sub-20ms token start + zero cloud leak risk.",
      upvotes: 34,
      createdAt: ago(14),
    })
    .returning({ id: schema.comments.id })
    .get();

  db.insert(schema.comments)
    .values([
      {
        storyId: leadId,
        parentId: c1.id,
        authorName: "Maya Lin",
        authorTag: "Editor",
        stance: "Builder",
        body: "Same—paired with a 1.5B draft model, inline diffs feel instantaneous.",
        upvotes: 12,
        createdAt: ago(10),
      },
      {
        storyId: leadId,
        parentId: null,
        authorName: "Sora Takahashi",
        authorTag: "Infra Lead",
        stance: "Skeptic",
        body: "Battery thermal throttling and multi-file repo reasoning still fall short after 32k context. Great for edits, overrated for system architecture.",
        upvotes: 19,
        createdAt: ago(8),
      },
      {
        storyId: mktId,
        parentId: null,
        authorName: "Liam O'Connor",
        authorTag: "Semi Analyst",
        stance: "Analyst",
        body: "Watch transformer power gear and liquid cooling suppliers—lead times are already out to 2027.",
        upvotes: 24,
        createdAt: ago(30),
      },
      {
        storyId: chipId,
        parentId: null,
        authorName: "Neha Kulkarni",
        authorTag: "Hardware",
        stance: "Builder",
        body: "Glass substrates become mandatory once reticle limits force multi-tile mega packages.",
        upvotes: 15,
        createdAt: ago(60),
      },
      {
        storyId: startupId,
        parentId: null,
        authorName: "Alex Rivera",
        authorTag: "Founder",
        stance: "Builder",
        body: "2-person team here, hit $18k MRR on one Postgres node before hiring. Zero meeting tax beats headcount.",
        upvotes: 41,
        createdAt: ago(90),
      },
    ])
    .run();

  db.insert(schema.syncRuns)
    .values({
      source: "seed",
      insertedCount: seedStories.length,
      status: "ok",
      message: "Initial Open Forum intelligence feed ready.",
      createdAt: ago(5),
    })
    .run();
}
