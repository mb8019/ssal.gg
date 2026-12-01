import type { ProjectHistoryContent } from "./projectHistory.types";

/**
 * 개발 연혁 영어판. 한국어 원문(projectHistory.ko.ts)을 옮긴 것이다.
 *
 * 원문이 바뀌면 이 파일도 같이 고친다. 날짜(when)와 단계 번호는 원문과 같은 값을 써야 한다.
 * 태그는 원문에서도 영어로 적힌 개발 용어라 그대로 두었다. 본문은 화면의 다른 영어와 같이 미국식 철자로 쓴다.
 */
export const projectHistoryEn: ProjectHistoryContent = {
  latest: {
    heading: "Latest update",
    description: "The most recent entries. Select a title to read the details.",
  },
  overview: {
    eyebrow: "How the project grew",
    title: "SSAL.gg development timeline",
    description: "A dated record of the project's growth from a search MVP in March to automatic collection, news-quality evaluation, issue maps and multilingual screens. Later entries also cover search, memory and screen-refresh improvements, distinguishing development from deployment.",
    summary: [
      { label: "Core idea", value: "Keep attention and reliability separate" },
      { label: "Where it stands", value: "A 24-hour collection and scoring pipeline" },
      { label: "Current focus", value: "Reliable search, bounded memory and continuous views" },
    ],
  },
  phases: {
    title: "The big picture",
    description: "The project began as a search MVP and grew, step by step, into a system that evaluates news quality and analyzes how issues relate.",
    stepsLabel: "Summary of the phases",
    steps: [
      { number: "01", title: "Deciding what to measure", text: "A score that started from exposure, author, and view count was split into attention and reliability." },
      { number: "02", title: "Collecting automatically", text: "Live news and community sources were collected every 10 minutes to keep a top 10 up to date." },
      { number: "03", title: "Evaluating quality", text: "New criteria were added, such as bias, logic, sufficiency of evidence, and source independence." },
      { number: "04", title: "Relations and learning", text: "Similar issues were grouped, and follow-up reports and correction signals were used to recalibrate earlier scores." },
    ],
  },
  timeline: {
    heading: "Development log by date",
    expandAll: "Expand all",
    collapseAll: "Collapse all",
  },
  entries: [
    {
      when: "",
      whenLabel: "The first idea",
      title: "A tool that turns a news link into an information-value score",
      body: ["It started simply: enter one article link, and signals such as search exposure, author and publisher credibility, and view count were added up into a final score."],
      tags: ["input: article link", "output: score", "attention apart from reliability"],
    },
    {
      when: "2026-03-23",
      title: "The SSAL.gg MVP and the groundwork for live collection",
      body: ["The first SSAL.gg MVP was built, with a search page, a base dataset, a glossary, saved feedback, a search service, and basic Flask screens. HoYoLAB live ingestion and ranking improvements landed the same day, giving live data collection its first shape."],
      tags: ["Initial SSAL.gg MVP", "search service", "live ingestion"],
    },
    {
      when: "2026-08-11",
      title: "A code-only UI handoff for outside fixes",
      body: [
        "Internal data and operational files were left out, and the code was organized so someone else could pick up the front-end and UI work. The separate working folder from that time still exists as ",
        { code: "SSAL.gg" },
        ".",
      ],
      tags: ["code-only handoff", "frontend sharing", "private data excluded"],
    },
    {
      when: "2026-08-19",
      title: "The evaluation backend synced without runtime data",
      body: ["The news evaluator, the labeling database schema, article body extraction, Q calibration, the claim graph, the temporal graph, the trend monitor, and the live screens all arrived at once. The core of today's backend came together here in one big step."],
      tags: ["news evaluator", "labeling schema", "trend monitor"],
    },
    {
      when: "2026-08-20",
      title: "The News Labeling screen connected to the API",
      body: ["The News Labeling page was built, connecting the flow that takes collected article snapshots through review and labeling into the training pipeline. Docker and page publishing were set up at the same time."],
      tags: ["News Labeling", "API wiring", "Docker setup"],
    },
    {
      when: "2026-08-21",
      title: "A smoother labeling experience and a cleaner front end",
      body: ["The labeling layout, the snapshot workflow, saving the color theme, page metadata, and navigation were all cleaned up. This brought the project close to the point where others could be asked for UI changes through GitHub."],
      tags: ["frontend refactor", "snapshot workflow", "theme persistence"],
    },
    {
      when: "2026-09-03",
      title: "The scoring engine restructured so it can learn",
      body: ["Korean headline similarity, issue token normalization, Q calibration, outside correction and fact-check signals, and an offline evaluation harness turned score calculation into a model that can be experimented with."],
      tags: ["Q calibration", "fact-check outcomes", "offline scoring tests"],
    },
    {
      when: "2026-09-04",
      title: "Safer operation and a stronger validation gate",
      body: ["An outcome quarantine was added so correction signals can't be learned the wrong way, along with file locking and corruption handling for saved JSON state. A temporal scoring gate now checks that scores haven't broken down before a deploy."],
      tags: ["outcome quarantine", "state durability", "deployment gate"],
    },
    {
      when: "2026-09-05",
      title: "The groundwork for the issue map and storylines",
      body: ["Issues around the top 10 started being connected in a relation graph. Relations were split into people, organizations, topics, and context, and issue identity was stabilized so the same event doesn't turn into a different node when its keywords change."],
      tags: ["issue relation map", "storylines", "identity drift guard"],
    },
    {
      when: "2026-09-06",
      title: "A smarter, lighter relation map",
      body: ["Relation-type filters, an event-context dimension, an exploration bonus, and action values per evidence requirement were added. At the same time, streaming reads and freeing memory replaced holding large JSON documents in memory all at once."],
      tags: ["event context", "requirement Q values", "streaming reads"],
    },
    {
      when: "2026-09-07",
      title: "Separating data retention from user feedback",
      body: ["Older collected items now move to an archive instead of being deleted, and a feature was added for giving feedback only on whether a relation is right. The NAS-sync design was dropped in favor of a durable archive on the local machine and the server."],
      tags: ["item archive", "relation-only feedback", "bounded active window"],
    },
    {
      when: "2026-09-08",
      title: "Keyword learning and a revisit policy",
      body: ["A shadow observation store lets the system observe candidate keywords on its own, and revisit priorities were adjusted so the budget goes to articles it can actually learn from. When an evaluation result isn't sufficient, an abstention marker now says so in the UI."],
      tags: ["adaptive keyword shadow", "revisit priority", "abstention display"],
    },
    {
      when: "2026-09-09",
      title: "Separating the attention and reliability signals again",
      body: ["Popularity scores bunch together less than before, and a single actor can no longer pull together one giant storyline as easily. The ranking calculation now uses a fixed reference time, and issue identity changes only after the evidence for grouping has been gathered."],
      tags: ["popularity variance", "storyline split", "evidence-based reliability"],
    },
    {
      when: "2026-09-10",
      title: "Built to hold up running around the clock",
      body: ["Rankings are now guaranteed to refresh right after each collection, and fetching the body text of recent articles takes priority. The relation archive no longer keeps rewriting observations that mean the same thing, which slows disk growth and cuts SQLite write amplification."],
      tags: ["ranking refresh", "recent-first body fetch", "archive write reduction"],
    },
    {
      when: "2026-09-12",
      title: "Timing collection, and shipping the screens in one step",
      body: ["Each collection cycle is now timed stage by stage, and a passing failure at one source no longer stops the whole run. Attention is bucketed on the scale it was measured on. The new React screens gained server status, an abstention display, the issue archive with relation checks, and one-command deploy and rollback."],
      tags: ["collection stage tracing", "one-command deploy", "abstention on screen"],
    },
    {
      when: "2026-09-13",
      title: "Screens that read in three languages",
      body: ["The screens now read in Korean, English and Japanese, and assessments not yet checked against real outcomes hide both their labels and their numbers. The backend began reading publisher bodies directly and following issues whose keys change."],
      tags: ["ko · en · ja", "hidden unverified scores", "direct publisher bodies"],
    },
    {
      when: "2026-09-15",
      title: "Faster revisits and correction notices",
      body: ["Correction notices are matched through an inverted index, and the revisit and commit stages are timed as separate phases. Exploration results that have not changed are no longer merged again, and revisit history is written in batches. The frontend halved its test time and fixed four problems a code review found."],
      tags: ["correction notice index", "timed phases", "batched history writes"],
    },
    {
      when: "2026-09-16",
      title: "Keeping exploration records, and fewer false people",
      body: ["Expired exploration records are archived instead of deleted, and picked up again when an issue returns. Verb forms, common nouns and places are taken for people far less often, and the ranking cache records why it was rebuilt."],
      tags: ["exploration archive", "entity false positives", "cache rebuild reasons"],
    },
    {
      when: "2026-09-17",
      title: "Reading bodies better, and drawing the issue map",
      body: ["Body extraction moved to a new extractor, and bodies from outlets such as MBN are now read. File downloads and oversized bodies are turned away before parsing, and a host that timed out on every attempt is no longer waited on. The frontend began drawing the issue map as dots and lines."],
      tags: ["body extraction", "oversized body guard", "issue map picture"],
    },
    {
      when: "2026-09-18",
      title: "Keeping issue membership reversible",
      body: ["An append-only ledger now records, in shadow mode, which articles belonged to which issue so that membership can be reversed. Portal and publisher copies of one article are linked, and verb and adjective fragments stay out of the relation map's context. State documents are written with a faster encoder."],
      tags: ["membership ledger (shadow)", "portal copy linking", "faster state writes"],
    },
    {
      when: "2026-09-20",
      title: "Sharper exploration queries",
      body: ["Deep exploration queries drop outlet names, particles and filler, and must carry at least two words that name the event. The ranking pool widened to thirty minutes of arrivals, and a shadow lane compares articles with enriched bodies separately."],
      tags: ["query filter", "30-minute ranking pool", "enriched shadow lane"],
    },
    {
      when: "2026-09-21",
      title: "Matching correction notices, and pooling labels",
      body: ["A correction notice now finds its original article through the headline its body quotes, and a Naver article is recognized by a single URL form. A Dawid-Skene engine pools several raters' judgments into provisional labels for problem articles. The frontend fixed three search bugs and the heading order screen readers follow."],
      tags: ["quoted-headline matching", "Dawid-Skene labels", "accessibility"],
    },
    {
      when: "2026-09-22",
      title: "Problem-article ratings, and a board like live search terms",
      body: ["A page lets people rate whether a sampled article is a problem article (evaluator 6), and a model from another family (Gemini) was added as a second judge. Evaluation history is streamed instead of loaded whole. The frontend turned Live Trends into a board like live search terms and made collected news findable from search."],
      tags: ["problem-article ratings", "second model judge", "live trends board"],
    },
    {
      when: "2026-09-23",
      title: "An integrated review, and the map by date",
      body: ["Archive, judge identity and search trend validation were hardened, and the scattered branches were brought together for one review. The frontend added a time strip to the issue map and let past issues be pulled from the archive by date."],
      tags: ["integrated review", "map time strip", "archive by day"],
    },
    {
      when: "2026-09-24",
      title: "Screens that are easy to scan",
      body: ["The Issue Timeline, Trend Monitor, News Evaluator and dashboard were reworked into one- or two-line rows with details that open on a click, cutting page length nearly in half. Headlines carrying outlet-name tails or broken symbols are tidied once, as they arrive."],
      tags: ["scannable screens", "readable titles", "code review"],
    },
    {
      when: "2026-09-26",
      title: "The map by day, assessments in your language, and color",
      body: ["The issue map can now be split by day as well, with past days pulled up right under the map. The grades and sentences the evaluator sent in English now read in the chosen language, and the all-grey screens gained a color for each screen and for each state. Opening the site now lands on a home page with a search box and the issues rising now, instead of the dashboard."],
      tags: ["daily map split", "localized evaluator", "color theme", "home page"],
    },
    {
      when: "2026-09-27",
      title: "A calendar for past days, and words to search from home",
      body: ["Past days on the issue map are now picked from a calendar that turns by year and month, with a way to it next to the by-hour and by-day buttons above the map. Under the home search box, words from the rising issues now search with one tap."],
      tags: ["past days calendar", "rising words"],
    },
    {
      when: "2026-09-28",
      title: "Timeline search, the news labeling steps, and a faster first load",
      body: [
        "A search box now sits beside Show more at the bottom of the issue timeline, so an issue can be found by its title instead of paging through twenty at a time. It searches within the chosen direction too, and says where to look for older issues when nothing matches.",
        "The three news labeling screens now open with their order, Labeling then Training then Management, and what each is for; screens that are still empty say what to do first instead of showing rows of zeros.",
        "The 2 MB font a first visit downloaded is now split so only the characters on screen are fetched (328 KB on the home page), and each screen's first data starts loading together with its code, so the home ranking shows about 0.3 seconds sooner.",
      ],
      tags: ["timeline search", "labeling steps", "faster first load"],
    },
    {
      when: "2026-10-10",
      title: "A user side and an admin side",
      body: [
        "The site now has a user side that needs no sign-in and an admin side that does. The user side has only the screens that are read: home, search, live trends, the issue map, the issue timeline and the news evaluator. Server status, labelling and link checks stay on the admin side.",
        "The news evaluator is limited to five uses a day for users. Once the server settings change, users come in without signing in.",
        "The issue map can now be seen a week or a month at a time. Pick now, a week or a month at the top and step through them; the server draws that period from its archived records. It can take up to two minutes, and the screen says plainly that issues which stayed around longest come first, not the biggest ones.",
      ],
      tags: ["user app", "admin app", "weekly and monthly map"],
    },
    {
      when: "2026-10-11",
      title: "A hands-on sweep, and what it turned up",
      body: [
        "Every user and admin screen was opened at desktop and phone widths and in English, and each was fed a server that fails, never answers, or answers with something unexpected.",
        "When the server failed, screens in every language showed the code's own English sentences. They now say what happened in the chosen language. The retry button on a screen that broke now drops the answer it had and asks the server again.",
        "The news evaluator's five-a-day limit no longer leaks through a tab opened earlier or a browser that refuses to store anything.",
        "Opening the score breakdown in the news evaluator no longer breaks the screen; the server had started putting values other than numbers into it. Small text links and fold toggles now have a larger tap area on phones.",
      ],
      tags: ["hands-on sweep", "readable errors", "retry that re-asks"],
    },
    {
      when: "2026-10-12",
      title: "The map of any past day",
      body: [
        "The issue map can now show the map of any past day. Until now there was the map of now and the maps of a week or a month, and a past day could only be read as a list. Pick now, day, week or month at the top, or pick a date to go straight to that day. The server draws it from its archived records each time one is picked.",
        "The server cuts its days in universal time, so in Korea a day runs from 9 in the morning to 9 the next morning. The screen says which hours the map really covers.",
        "The chosen date stays in the address. A reload keeps the map on screen, and sending the address opens the same day's map.",
        "An article that came in by two routes is now shown once.",
        "The way in for administrators is now clear. Press 'Admin sign-in' at the foot of any screen, or add /admin to the address: a sign-in screen appears, and once the server confirms the name and password the dashboard that only administrators see opens. The sign-in lasts until the next deploy, after which it is asked for again. The admin side has every screen the user side has.",
        "The issue timeline, live trends and issue map no longer stop when the server leaves a value out or sends one they have not seen before. Stepping quickly through dates now asks the server only for the day you stop on. When the connection drops, a line at the top says so.",
      ],
      tags: ["daily map", "pick a date", "one copy per article", "admin sign-in"],
    },
    {
      when: "2026-10-14",
      title: "The issue map, grouped",
      body: [
        "The issue map can now be seen grouped. A single day holds more than 6,000 issues, too many to draw, so the map groups them the way a map looks from far away: by person, organisation or topic, then by storyline, then issue by issue, all within 60 points. A group that takes up more of the whole is opened up further, and on a wider period the older days fold first.",
        "Each group is a big circle holding a small dot for each of its issues, with its name and count written inside. A short guide above the picture says what circles, dots and lines are, and pointing at one says what it is. No link is dropped, and picking a group goes inside it.",
        "Past days, weeks and months open this way, and the earlier picture is one press away.",
      ],
      tags: ["grouped map", "60 points", "no link dropped"],
    },
    {
      when: "2026-10-17",
      title: "What the user side offers without signing in",
      body: [
        "Features the server has decided not to open to users yet are now left out of the user side. Search finds the collected news instead of the server's answer with its 👍/👎, and the news evaluator shows the scores of earlier evaluations instead of evaluating a new link. Administrators keep both.",
        "The earlier evaluations appear as soon as the server opens them. If the server opens the other features later, one switch turns them back on.",
      ],
      tags: ["user side", "news-only search", "read-only evaluator"],
    },
    {
      when: "2026-10-18",
      title: "The news evaluator, hidden from users for now",
      body: [
        "The news evaluator is now hidden from the user side. The server has not opened the earlier evaluations yet, so a user who opened it saw only notes saying it was not open. It is gone from the menu and the home shortcuts, and an old link goes to the home page. Administrators still have it.",
        "When the server opens the earlier evaluations, it comes back as a screen for reading them.",
      ],
      tags: ["user side", "evaluator hidden", "hide what is not open"],
    },
    {
      when: "2026-11-03",
      title: "A tidier issue map",
      body: [
        "The grouped view is calmer. Issues gather inside the circle of the group they belong to, and lines appear only for the circle or dot being pointed at. Issues that fit nowhere, and what got no room, moved to buttons below the picture.",
        "The links view is tidier too. A big cluster gets a big box so its dots no longer pile up, and colour means one thing: dots are issues, and a line's colour says what links them (same person or same context). Issues linked only in pairs are listed below the picture by their two titles.",
        "The ranking keeps only what the screens read, so the browser holds 33KB instead of 4MB, and a past day's map no longer fetches the map of now it does not use.",
      ],
      tags: ["issues inside groups", "lines on pointing", "colours with meaning", "lighter ranking"],
    },
    {
      when: "2026-11-04",
      title: "Phone screens",
      body: [
        "Screens feel less cramped on a phone. The side padding of the page, the card and the boxes inside it no longer stack up into a narrow strip, and the buttons beside a card's title move below its description on a phone.",
        "The issue map is redrawn in a narrow frame on a phone, so its labels can be read. Opening a big group names only its most linked issues, so the names no longer pile on top of each other.",
      ],
      tags: ["phone screens", "less stacked padding", "narrow map frames"],
    },
    {
      when: "2026-11-05",
      title: "Names that no longer read as true or false",
      body: [
        "Names in the issue timeline such as \"Backed up\", \"Disputed\" and \"Branched off\" read as if they judged whether the news is true. They now say what the reporting did: Reported the same, Reported differently, New event spun off, Correction issued, Republished, Follow-ups.",
        "A line above the buttons always says they sort how the reporting connects, not whether it is true, and the green and red that looked like traffic lights are gone.",
      ],
      tags: ["no verdict wording", "what the reporting did", "neutral colours"],
    },
    {
      when: "2026-11-06",
      title: "Buttons no longer cover the phone screen, and links say why",
      body: [
        "The \"Report a bug\" and review-tools buttons that floated at the bottom right covered the text on phones. They are now plain links in the bottom line. The Issue Map also uses the server's new per-issue article links directly.",
        "Three names in the Issue Timeline now read as the team chose: Similar reports elsewhere, Sorted as a related event, and Correction wording found.",
        "Opening an issue shows, for each article, which earlier article it follows and why (another outlet, similar text, how many hours later). On the Issue Map, a picked issue says what it is linked to and by which words. For how scores change over time, a score history has been asked of the server.",
      ],
      tags: ["nothing covered on phones", "why articles connect", "the team's names"],
    },
    {
      when: "2026-11-07",
      title: "Text no longer looks broken on phones",
      body: [
        "On narrow screens Korean wrapped between any two syllables, splitting words in half. It now wraps only at spaces: 35 split words on one screen went to none.",
        "Phones showed two fonts mixed while the font pieces were still loading, so phones now use their own Korean font straight away, with nothing to download. Labels in the Issue Map pictures are larger on phones too.",
      ],
      tags: ["no words split in half", "the phone's own font", "larger picture labels"],
    },
    {
      when: "2026-11-07",
      title: "Lines in the picture say why they connect",
      body: [
        "Open a group in the Issue Map and pick an issue: each of its lines now carries a word the two issues share, such as a person's name. Words go only where they do not overlap, and the card below lists every reason.",
      ],
      tags: ["reasons on the lines", "no overlapping words"],
    },
    {
      when: "2026-11-07",
      title: "Shared screens return to a familiar design",
      body: [
        "The site's shared colors, cards, and buttons now use the earlier design, alongside the search and issue details added since then. ",
        "The project history can now be opened without signing in, and the contact, verification, and data management links at the bottom of the screen lead to their pages.",
      ],
      tags: ["shared design", "public project history", "links at the bottom"],
    },
    {
      when: "2026-11-07",
      title: "Storylines and attention trends over the past week and month",
      body: [
        "Changes in issue and storyline scores are now recorded and can be viewed on screen. The weekly and monthly lists show storylines observed over the past 7 and 30 days. ",
        "Follow-up reports from different dates are connected so the same storyline's attention can be followed day by day. A long selection box became a searchable list, where a storyline can be found by its name or related words.",
      ],
      tags: ["recorded score changes", "weekly and monthly search", "follow-ups across dates"],
    },
    {
      when: "2026-11-07",
      title: "Storyline colors, circular diagrams, and direct navigation from groups",
      body: [
        "The overview, expanded groups, and circular storyline diagrams now use the same color for the points and lines of each storyline. Shared people use solid lines, shared context uses dashed lines, and link confidence is shown in three line widths. ",
        "Circular diagrams number issues in the order they first appeared. Words shared across several links are listed once, alongside the reason for each link. ",
        "Issues in a group can now be collapsed or expanded by storyline. A separate storyline button opens the relevant list and moves to it, with a way to return to the map.",
      ],
      tags: ["matching point and line colors", "order in circular diagrams", "direct storyline navigation"],
    },
    {
      when: "2026-11-07",
      title: "Find storylines by recurring topic, category, and date",
      body: [
        "The weekly and monthly screens in Live Trends now let recurring topics be explored first. Groups by category and observation date provide more ways to browse storylines from the selected period. ",
        "Topics based on original article headlines and related words were also added. Selecting a topic opens its storylines and records by date.",
      ],
      tags: ["recurring topics", "browse by category and date", "article-based topics"],
    },
    {
      when: "2026-11-07",
      title: "Group reports of the same event and explain the map's counts",
      body: [
        "Within a storyline, issues that appear to cover the same event are shown as one point and one list row, alongside the headline of the representative issue with the highest attention. The other issue headlines and original articles can be expanded again. ",
        "The top of the map shows the number of loaded issues, links, and storylines, with an explanation of which part of the whole map those counts cover. Storylines with only one event in the loaded part come last, while attention order is preserved within each group.",
      ],
      tags: ["same event grouped on screen", "expand hidden original articles", "scope of map counts"],
    },
    {
      "when": "2026-11-08",
      "title": "Separate events and stages using original article bodies",
      "body": [
        "Storyline matching now checks the people and organizations, actions, targets, occurrence dates, and event stages found in stored original article bodies rather than relying on headlines alone. Different events are not merged simply because they mention the same person, and different statements, roles, and procedural stages remain distinct."
      ],
      "tags": [
        "original article evidence",
        "actors and targets",
        "distinct event stages"
      ]
    },
    {
      "when": "2026-11-08",
      "title": "Split and merge original storylines while preserving their records",
      "body": [
        "Originals containing multiple events are split first, while originals verified to cover the same event are linked to a canonical storyline. Original articles, existing URLs, and original score curves remain available. Scores whose event attribution cannot be established are not presented as a new event's own history. Both original and resulting storyline counts are shown so the results of splitting and merging can be inspected."
      ],
      "tags": [
        "split mixed events",
        "merge the same event",
        "preserve articles, links, and scores"
      ]
    },
    {
      "when": "2026-11-08",
      "title": "Sort weekly and monthly storylines and filter observation activity",
      "body": [
        "Topics and individual storylines from the past 7 or 30 days can now be shown in default order, by longest observed span, by most recent observation, or by number of observed days. Filters cover all records, observations within 24 hours of the aggregation time, and observations on multiple days. Conditions apply to the full list before pagination; search and loading more work with sorting and filters, while detail lookups remain independent."
      ],
      "tags": [
        "four sort orders",
        "24-hour and multi-day activity",
        "search and loading more"
      ]
    },
    {
      "when": "2026-11-08",
      "title": "Keep actual observation dates and distinguish gaps in older records",
      "body": [
        "Daily records now retain intermediate observation dates even when a storyline's content stays unchanged across several days. First and last observations and the number of actual observed days use Korean time; days without records are not filled in as continuous observations. Older periods that cannot be reconstructed remain unknown. Compatibility with older archives and unnecessary waits for a write lock during reads were also corrected."
      ],
      "tags": [
        "actual observation dates",
        "leave unobserved gaps intact",
        "older archive compatibility"
      ]
    },
    {
      "when": "2026-11-08",
      "title": "Deploy and verify sorting and filters on mobile-sized screens",
      "body": [
        "The sorting and filtering release passed 1,714 frontend tests, 275 backend tests, and 24 production API checks. Both frontend and backend were deployed while preserving existing production changes, then deployed files, actual responses, and normal collection were verified. At browser viewport widths of 360 and 390 pixels, 64 states across weekly and monthly, topic and individual views were checked. Sorting, filters, loading 50 more rows from 50 to 100, and combined search worked, with no overlapping controls, horizontal overflow, or console errors. These browser checks were kept distinct from testing on physical phones."
      ],
      "tags": [
        "frontend and backend deployment",
        "verified sorting and filters",
        "360px and 390px mobile views"
      ]
    },
    {
      when: "2026-11-09",
      title: "Tidier names and one tone of voice",
      body: [
        "Country names the server started sending in English now read in Korean like the other news words, lower-case acronyms in storyline names are capitalised, and people's names that arrived split in two are joined again. The few Korean screens that used a stiffer tone now match the rest.",
        "The review and data tools page, which listed admin tools to every visitor, was changed in code to appear on the admin side only. Project history stays open to everyone. The UI changes in this entry are developed and merged, but have not been deployed.",
      ],
      tags: ["country names in Korean", "joined personal names", "one tone of voice", "admin tools hidden", "deployment pending"],
    },
    {
      when: "2026-11-09",
      title: "Distinguish reference links based only on an institution or place",
      body: [
        "Developed and merged evidence typing so issues mentioning only the same institution or place do not become one storyline on that basis. Their association remains as a reference link, but it is excluded from storyline membership evidence. Institutions, places and people also receive distinct labels.",
        "Development and local checks are complete, but this change is not deployed. A connection alone does not establish that two issues are the same event or causally related.",
      ],
      tags: ["institutions, places and people", "retain reference links", "deployment pending"],
    },
    {
      when: "2026-11-09",
      title: "Clean predicate fragments and duplicate representations of amounts",
      body: [
        "Filtered inflected fragments detached from Korean sentences and deduplicated expressions representing exactly the same amount, such as 6,319 hundred-million won written in different forms. Optional noun and compound candidates use positions in the original text.",
        "Noun analysis defaults OFF, and unsupported terms are not added just to fill a keyword quota. Existing issue identifiers and V26 experiments remain unchanged. Development and merging are complete, but the change is not deployed; it is not evidence of improved model accuracy.",
      ],
      tags: ["filter predicate fragments", "deduplicate exact amounts", "deployment pending"],
    },
    {
      when: "2026-11-09",
      title: "Separate actual publishers from portal collection channels",
      body: [
        "Developed and merged publisher/channel presentation so Naver and Daum section feeds are not counted as separate news publishers. A publisher collected through several channels counts once, while unidentified publishers remain unknown.",
        "The interface explains that publisher count does not establish independent reporting, and syndication or dependence on shared press releases needs separate verification. Existing evaluation weights are unchanged. This change is not deployed.",
      ],
      tags: ["publishers and collection channels", "independent reporting remains unverified", "deployment pending"],
    },
    {
      when: "2026-11-09",
      title: "Develop indexed search across active and archived news",
      body: [
        "Developed and merged indexed search across active and archived news to replace searching only a recent 500-article sample. SQLite FTS5/BM25 search supports title, available body, publisher and Korean publication-day filters with pagination. Missing bodies and unknown dates are not invented.",
        "An absent or stale index is reported as requiring preparation rather than as zero results or a reason to parse the entire JSON corpus. The production index and public search route have not been prepared, so this feature is not deployed.",
      ],
      tags: ["active and archived news search", "filters and pagination", "deployment pending"],
    },
    {
      when: "2026-11-09",
      title: "Complete tests, merge pull requests and check rollout prerequisites",
      body: [
        "The backend ran 1,853 tests: 1,851 passed and 2 were skipped; all 1,738 frontend tests passed. Type checking, lint and build passed. Self-review fixed undated records passing end-only date filters, index-version checks, concurrent private-state import protection and proxy syntax compatibility before PRs #71 and #72 were merged. These checks are not an independent external review or real-article accuracy validation.",
        "Existing live code was preserved and tools were prepared to keep private review records out of Git. Read-only operational checks confirmed database access, FTS5, healthy collection and automatic correction OFF. Actual private-record preservation, index creation, live proxy changes and feature deployment have not run. Deployment remains pending.",
      ],
      tags: ["tests and self-review", "preserve existing code and private records", "deployment pending"],
    },
    {
      "when": "2026-11-09",
      "title": "Search and quality indicators released",
      "body": [
        "After the earlier pending entries, private review records were preserved and the active/archive article search index and public search route were enabled. Reference-only institution/place links, duplicate-keyword cleanup and publisher indicators were also released.",
        "A real automatic collection cycle, map, search and protected admin routes were checked after deployment. Automatic calibration remains OFF. Wider search coverage is not evidence of better evaluation accuracy."
      ],
      "tags": [
        "Released",
        "Map, search and collection checked"
      ]
    },
    {
      when: "2026-11-10",
      title: "Shareable map places, the event first, and why ratings wait",
      body: [
        "The Issue Map keeps the picked issue, the opened group and storyline, the view and the time slot in the address. A shared link or a trip to another screen opens the same place, and on phones the lists below the picture reach it too.",
        "A trending issue now opens with what happened (the first report) and what is new, each line linking to its article. Counts moved further down.",
        "A rating that is not confirmed yet now says why: body text short, too little to compare, judgment unsettled, or not verified yet. The home tagline now matches what is open.",
      ],
      tags: ["shareable map links", "event first", "why ratings wait"],
    },
    {
      "when": "2026-11-12",
      "title": "Article/topic score charts and rights notice",
      "body": [
        "Article and topic views can chart recorded daily score history. Missing days are not filled with invented scores, and a score change does not establish whether a report is true or false.",
        "Korean, English and Japanese views and the TeamUree site copyright notice were updated. Original article rights remain with their respective owners. These changes were delivered through PRs #81 and #82."
      ],
      "tags": [
        "Recorded score history",
        "Original article rights"
      ]
    },
    {
      "when": "2026-11-14",
      "title": "Support presets await a separate PR",
      "body": [
        "Another developer prepared a support form with issue presets and a free-text option, preserving entered text and adding translations and tests.",
        "At the time of this history update, PR #84 remains unmerged. Publishing this record does not release that UI; the existing email-based contact flow remains in place."
      ],
      "tags": [
        "Separate PR #84",
        "deployment pending"
      ]
    },
    {
      "when": "2026-11-15",
      "title": "Stalled server recovery and memory-work boundary",
      "body": [
        "The server process was alive but responses stalled under memory pressure. After recovery, a real automatic collection cycle completed in about 349 seconds; map/search responses and automatic calibration OFF were checked. This was not confirmed as an OOM-killer termination.",
        "Collector isolation, memory limits and lower-memory ranking reads were prepared locally, not switched into production. A bounded reader experiment is not a full collector memory qualification, so this release excludes those changes."
      ],
      "tags": [
        "Real collection after recovery",
        "Memory redesign not deployed"
      ]
    },
    {
      "when": "2026-11-15",
      "title": "Map reset and home timeout fixes await a separate PR",
      "body": [
        "Another developer fixed the map reopening the previous group after returning to the whole picture, and the home page waiting too long when the server does not respond.",
        "PR #84 includes map-state regression coverage and a shorter request timeout with retry UI. It remains unmerged and awaiting deployment when this entry is written, separate from the false-storyline-merge fix."
      ],
      "tags": [
        "Separate PR #84",
        "deployment pending"
      ]
    },
    {
      "when": "2026-11-16",
      "title": "Stop multi-story roundups from joining unrelated events",
      "body": [
        "A roundup covering unrelated events connected AI exam-device reports to an actor storyline. Recognized sectioned roundups now retain reference links without joining storyline membership. A minority actor can no longer name a large mixed group without sufficient distinct-node support.",
        "Replaying the same real map of 226 issues and 1,271 relations separated the nine actor issues from the AI-device side while retaining all relations. A mixed group of 178 issues still remains; this does not solve all clustering. Article scoring, V26 and automatic calibration OFF remain unchanged."
      ],
      "tags": [
        "Reference links retained",
        "Membership and naming separated",
        "Same-map replay"
      ]
    },
    {
      when: "2026-11-16",
      title: "Reducing repeated 503s in full-text and date-filtered search",
      body: [
        "Measurements isolated counting and sorting stages that exceeded the request budget. Search now sorts the needed results and uses existing indexes to count broad queries with date filters, without silently reducing the result count or search conditions.",
        "After deploying PRs #87–#89, real query combinations and responses during automatic collection were checked. The three-second request limit remains. This is bounded observation, not a guarantee for every term or concurrency level.",
      ],
      tags: ["Measured failure stages", "Result counts preserved", "Deployed"],
    },
    {
      when: "2026-11-17",
      title: "Lower transient memory use when reading exploration history",
      body: [
        "Collection now reads the large exploration history record by record instead of first expanding the whole file into a string. The content and order of 5,051 real records were compared for equivalence. Search, evaluation, and learning settings are unchanged.",
        "After deploying PR #90, three natural collection cycles and map/search responses were checked. This reduces a parsing peak; it does not isolate the collector or eliminate every memory-pressure risk. Automatic score adjustment remains OFF.",
      ],
      tags: ["Real-record parity", "Three collection cycles checked", "Automatic adjustment OFF"],
    },
    {
      when: "2026-11-17",
      title: "Keep the last successful view until a new result is ready",
      body: [
        "The live map and ranking now serve a completed result prepared after collection rather than rebuilding source state when the request cache expires. A new map and ranking are published together. If refresh fails, the last successful result stays visible with a delay notice.",
        "Before switching reads, shadow validation checked the saved 1,600-node map and 20 ranking groups against the existing map. Korean, English, and Japanese screens show source time and refresh state. This reduces request-time waiting and repeated computation; it does not solve every server-memory problem. V26 and automatic adjustment OFF are preserved.",
      ],
      tags: ["Last successful result retained", "Publish when complete", "Visible source timestamps"],
    },
    {
      when: "2026-11-18",
      title: "Less memory for ranking refreshes after collection",
      body: [
        "The ranking refresh now keeps only exploration records needed for the current ranking, instead of retaining the whole history in memory.",
        "In an isolated comparison on real data, rankings matched and peak memory fell from about 1.18 GiB to 0.56 GiB. Three automatic collection cycles were verified after rollout. These are not whole-server memory figures; automatic adjustment stayed OFF.",
      ],
      tags: ["Ranking refresh", "Three collection cycles"],
    },
    {
      when: "2026-11-18",
      title: "Return to the full map on mobile",
      body: [
        "Coming back to the map from Home still restores the last group. Choosing the full map afterwards no longer reopens that group.",
        "The return path was checked on the live site at widths of 320px and 390px. The rules for grouping issues did not change.",
      ],
      tags: ["Mobile map", "Close a group"],
    },
    {
      when: "2026-11-18",
      title: "Retry the home ranking and report a bug",
      body: [
        "If the home ranking fails to load, you can retry instead of waiting indefinitely.",
        "Choose a problem type in the bug report or write your own. Switching to another type and back preserves your draft.",
      ],
      tags: ["Home ranking", "Bug reports"],
    },
    {
      when: "2026-11-18",
      title: "Search keywords ranked by related article counts",
      body: [
        "For the previous day (UTC), we take up to 500 frequently observed issues and sum their related article counts by keyword. Select any of the top 10 keywords to search the news.",
        "These are neither search counts nor counts of articles published that day. If the ranking is unavailable, news search still works.",
      ],
      tags: ["Search keywords", "Related article counts"],
    },
    {
      when: "2026-11-24",
      title: "One chip per story in the search keywords",
      body: [
        "In the search keyword ranking, keywords whose related articles overlap by 60% or more are treated as one story and share a chip. The chip is named after the keyword whose articles are mostly that story, with one grouped keyword shown beside it.",
        "On the November 23 data, three keywords of one story that held places 3 to 5 became one chip, and four other stories entered the ranking. Picking a keyword with the keyboard now also moves focus to the news found. This is part of PR #92, unmerged and awaiting deployment when this entry is written.",
      ],
      tags: ["One chip per story", "deployment pending"],
    },
    {
      when: "2026-11-25",
      title: "Bound keyword grouping and fill missing ranking slots",
      body: [
        "To stop bridge keywords from chaining unrelated stories into one chip, a group now requires a representative that directly overlaps every member. The 60% overlap threshold is unchanged.",
        "The raw candidate list is no longer cut at 100 before grouping; up to ten slots are filled after deduplication. These are code changes checked with synthetic counterexamples and existing tests; deployment is separate. Existing map refresh notices and last-good views are preserved.",
      ],
      tags: ["Bounded grouping", "Ranking backfill", "deployment pending"],
    },
  ],
};
