(function () {
  "use strict";

  const questions = [
    q("Revenue concentration by merchant", "sql", "Stripe-style", "Medium", "Find the top three merchants by successful payment volume in the last 30 days. Return merchant_name, total_volume_cents, and successful_payment_count.", "payments(id, merchant_id, amount_cents, status, created_at)\nmerchants(id, merchant_name, country)", "merchant_name | total_volume_cents | successful_payment_count", "SELECT m.merchant_name,\n       SUM(p.amount_cents) AS total_volume_cents,\n       COUNT(*) AS successful_payment_count\nFROM payments p\nJOIN merchants m ON m.id = p.merchant_id\nWHERE p.status = 'succeeded'\n  AND p.created_at >= CURRENT_DATE - INTERVAL '30 days'\nGROUP BY m.merchant_name\nORDER BY total_volume_cents DESC\nLIMIT 3;", ["select", "join", "status", "30", "group by", "order by", "limit"], "Filter to succeeded payments and the last 30 days before grouping."),
    q("Weekly retention dip", "sql", "Airbnb-style", "Hard", "Identify host activation cohorts whose week-four booking retention dropped below 22%. Return cohort_week, hosts_started, retained_week_four, and retention_rate.", "hosts(id, activated_at)\nbookings(id, host_id, booked_at, status)", "cohort_week | hosts_started | retained_week_four | retention_rate", "WITH cohorts AS (\n  SELECT id AS host_id, DATE_TRUNC('week', activated_at) AS cohort_week\n  FROM hosts\n), retained AS (\n  SELECT DISTINCT c.host_id, c.cohort_week\n  FROM cohorts c\n  JOIN bookings b ON b.host_id = c.host_id\n   AND b.status = 'confirmed'\n   AND b.booked_at >= c.cohort_week + INTERVAL '4 weeks'\n   AND b.booked_at < c.cohort_week + INTERVAL '5 weeks'\n)\nSELECT c.cohort_week,\n       COUNT(*) AS hosts_started,\n       COUNT(r.host_id) AS retained_week_four,\n       COUNT(r.host_id)::decimal / COUNT(*) AS retention_rate\nFROM cohorts c\nLEFT JOIN retained r USING (host_id, cohort_week)\nGROUP BY 1\nHAVING COUNT(r.host_id)::decimal / COUNT(*) < 0.22;", ["with", "date_trunc", "left join", "week", "count", "having", "0.22"], "Compute activated hosts by cohort, then left join bookings in the week-four window."),
    q("Feed ranking guardrail", "product", "Meta-style", "Medium", "A feed ranking change improves click-through rate but session quality falls. Choose two guardrail metrics and explain when you would stop the launch.", "No SQL required. Use product metric reasoning.", "metric | why_it_matters | stop_condition", "Guardrail 1: meaningful interactions per session\nGuardrail 2: hide/report rate per impression\nStop condition: ship only if CTR rises without a statistically significant decline in meaningful interactions or an increase in negative feedback.", ["guardrail", "quality", "stop", "metric", "tradeoff"], "Pair an engagement quality metric with a long-term health metric."),
    q("Marketplace take-rate pressure", "strategy", "Uber-style", "Medium", "A local services marketplace sees supply growth but falling contribution margin. Diagnose likely causes and propose the first experiment.", "Inputs: supply growth, demand growth, incentive spend, cancellation rate, gross margin.", "hypothesis | evidence_needed | first_experiment", "Primary hypothesis: incentives are growing faster than matched demand in low-density zones.\nEvidence needed: margin by market, cancellation rate, utilization, promo redemption, repeat rate.\nFirst experiment: reduce broad incentives and test targeted bonuses only where fill-rate is constrained.", ["hypothesis", "margin", "incentive", "experiment", "evidence"], "Separate pricing pressure from incentive leakage before proposing growth work."),
    q("Late-arriving attribution", "sql", "Amplitude-style", "Hard", "Recompute daily campaign conversions when events can arrive up to 72 hours late. Return event_date, campaign_id, conversions, and corrected_at.", "events(user_id, campaign_id, event_name, event_at, ingested_at)", "event_date | campaign_id | conversions | corrected_at", "SELECT DATE(event_at) AS event_date,\n       campaign_id,\n       COUNT(*) AS conversions,\n       MAX(ingested_at) AS corrected_at\nFROM events\nWHERE event_name = 'conversion'\n  AND ingested_at >= NOW() - INTERVAL '72 hours'\nGROUP BY 1, 2;", ["event_at", "ingested_at", "72", "conversion", "group by", "max"], "Use ingested_at to find rows needing correction while grouping by the actual event date."),
    q("Refund abuse signal", "sql", "Shopify-style", "Easy", "Find customers with at least three refunds in the last 60 days and a refund rate above 35%.", "orders(id, customer_id, created_at)\nrefunds(id, order_id, refunded_at)", "customer_id | order_count | refund_count | refund_rate", "SELECT o.customer_id,\n       COUNT(DISTINCT o.id) AS order_count,\n       COUNT(DISTINCT r.id) AS refund_count,\n       COUNT(DISTINCT r.id)::decimal / COUNT(DISTINCT o.id) AS refund_rate\nFROM orders o\nLEFT JOIN refunds r ON r.order_id = o.id\nWHERE o.created_at >= CURRENT_DATE - INTERVAL '60 days'\nGROUP BY o.customer_id\nHAVING COUNT(DISTINCT r.id) >= 3\n   AND COUNT(DISTINCT r.id)::decimal / COUNT(DISTINCT o.id) > 0.35;", ["left join", "60", "having", "refund", "count", "0.35"], "Use a left join so the denominator includes non-refunded orders."),
    q("Trial activation metric", "product", "Notion-style", "Easy", "Define an activation metric for a collaborative notes app and explain why it predicts retained teams.", "No SQL required. Focus on metric definition.", "activation_event | measurement_window | retention_link", "Activation event: two teammates edit or comment in the same workspace within seven days.\nMeasurement window: first week after workspace creation.\nWhy: it captures collaborative value, not account creation.", ["activation", "collaboration", "window", "retention"], "A useful activation metric should require collaboration, not only account creation."),
    q("Warehouse cost spike", "strategy", "Snowflake-style", "Hard", "A customer doubled warehouse spend with flat query volume. Build the diagnosis tree and customer-facing recommendation.", "Inputs: warehouse size, runtime, concurrency, cache hit rate, failed query rate.", "diagnosis_branch | validation_query | recommendation", "Likely branches: larger warehouses, longer runtime, lower cache hit rate, retries, or concurrency scaling.\nValidation: compare credits per query, runtime p95, warehouse size changes, and failed query rate.\nRecommendation: right-size warehouses and isolate expensive workloads before renegotiating capacity.", ["runtime", "cache", "warehouse", "credits", "recommendation"], "Query volume can stay flat while runtime, size, retries, or concurrency rise."),
    q("DAU quality split", "sql", "LinkedIn-style", "Medium", "Split daily active users into creators, engagers, and passive viewers. Users can belong only to their highest-intent bucket.", "events(user_id, event_name, event_at)\nEvent names: post_created, comment_created, reaction_added, page_view", "activity_date | bucket | users", "WITH ranked AS (\n  SELECT DATE(event_at) AS activity_date,\n         user_id,\n         MAX(CASE event_name WHEN 'post_created' THEN 3 WHEN 'comment_created' THEN 2 WHEN 'reaction_added' THEN 2 ELSE 1 END) AS intent_rank\n  FROM events\n  GROUP BY 1, 2\n)\nSELECT activity_date,\n       CASE intent_rank WHEN 3 THEN 'creator' WHEN 2 THEN 'engager' ELSE 'viewer' END AS bucket,\n       COUNT(*) AS users\nFROM ranked\nGROUP BY 1, 2;", ["case", "max", "group by", "user_id", "bucket"], "Assign a rank to each event type, then keep each user's max rank per day."),
    q("Mentor marketplace quality", "product", "Cohorlo-style", "Medium", "Design a quality score for mentors that cannot be easily gamed by only hosting easy sessions.", "Inputs: rating, completion rate, repeat booking, session difficulty, written feedback.", "score_component | weight | anti_gaming_reason", "Component 1: difficulty-adjusted candidate improvement.\nComponent 2: repeat booking and completion rate.\nComponent 3: Bayesian-shrunk written feedback quality.\nAnti-gaming: small samples and easy sessions contribute less until proven.", ["difficulty", "bayesian", "repeat", "completion", "quality"], "Weight outcomes by session difficulty and shrink small sample sizes."),
    q("Duplicate account detection", "sql", "Robinhood-style", "Medium", "Find likely duplicate accounts that share a device and opened within 24 hours of each other.", "accounts(id, user_id, created_at)\naccount_devices(account_id, device_id, first_seen_at)", "device_id | account_a | account_b | hours_apart", "", ["self join", "device_id", "24", "created_at", "account"], "Self join accounts on device_id and keep one ordering to avoid duplicate pairs."),
    q("Experiment readout", "product", "Netflix-style", "Hard", "A personalization experiment increases starts but decreases completed watches. Decide whether to launch and what you would inspect next.", "Inputs: starts/user, completion rate, watch minutes, retention, segment effects.", "decision | evidence | next_analysis", "", ["launch", "segment", "completion", "retention", "tradeoff"], "Do not launch from one top-line metric. Resolve whether low-quality starts harm retention."),
    q("Driver idle time", "sql", "DoorDash-style", "Hard", "Calculate average idle minutes between completed deliveries by driver per day, excluding gaps longer than 6 hours.", "deliveries(id, driver_id, assigned_at, completed_at, status)", "delivery_date | driver_id | avg_idle_minutes", "", ["lag", "completed_at", "driver_id", "6", "avg"], "Use LAG over each driver ordered by completion time, then filter unrealistic gaps."),
    q("B2B churn save offer", "strategy", "Salesforce-style", "Medium", "Enterprise churn is rising among small teams. Pick the first retention offer and explain how to avoid discount addiction.", "Inputs: seat utilization, support tickets, renewal date, plan, usage trend.", "offer | target_segment | guardrail", "", ["segment", "usage", "discount", "renewal", "guardrail"], "Target usage blockers before price, and reserve discounts for high-intent accounts."),
    q("Search zero-result rate", "sql", "Etsy-style", "Easy", "Find the daily percentage of searches that returned zero results.", "searches(id, user_id, query, searched_at, result_count)", "search_date | searches | zero_result_searches | zero_result_rate", "", ["date", "count", "case", "result_count", "group by"], "Count all searches and sum the ones where result_count is zero."),
    q("Cold-start recommendations", "product", "Pinterest-style", "Medium", "Design an onboarding signal strategy for new users before recommendation history exists.", "Inputs: selected topics, skips, saves, dwell time, follows.", "signal | collection_moment | confidence_decay", "", ["onboarding", "signal", "cold", "recommendation", "confidence"], "Mix explicit topic choices with early behavioral feedback, then decay weak signals quickly."),
    q("Payment retry uplift", "sql", "Adyen-style", "Medium", "Measure the recovery rate for failed payments retried within 48 hours.", "payments(id, customer_id, invoice_id, status, attempted_at)", "failure_date | failed_invoices | recovered_invoices | recovery_rate", "", ["failed", "succeeded", "48", "join", "invoice"], "Start from failed invoice attempts, then check if a later success exists within 48 hours."),
    q("Pricing page conversion", "product", "Figma-style", "Easy", "A new pricing page increases clicks to checkout but paid conversion is flat. Explain the metric interpretation and next test.", "Inputs: page views, checkout clicks, trial starts, paid conversions, plan mix.", "interpretation | risk | next_test", "", ["funnel", "conversion", "quality", "test"], "The new page may move curiosity, not purchase intent. Look deeper in the funnel."),
    q("Inventory stockout loss", "sql", "Amazon-style", "Hard", "Estimate lost gross merchandise value from stockouts by SKU using the prior 14-day sales run rate.", "inventory_snapshots(sku, snapshot_at, on_hand)\norder_items(order_id, sku, quantity, unit_price, ordered_at)", "sku | stockout_days | estimated_lost_gmv", "", ["14", "stockout", "avg", "sku", "sum"], "Build a baseline daily GMV before the stockout and multiply by stockout days."),
    q("Campus launch sequencing", "strategy", "Uber Eats-style", "Medium", "Choose the next three campuses for launch given mixed demand, supply, and ambassador capacity.", "Inputs: waitlist, restaurant supply, ambassador count, density, competitor presence.", "rank | campus | reason | launch_risk", "", ["rank", "density", "supply", "demand", "risk"], "High waitlist only matters if supply and launch operations can support it."),
    q("Feature adoption cohorts", "sql", "Slack-style", "Medium", "Measure weekly adoption of a new channel summary feature by workspace cohort.", "workspaces(id, created_at)\nfeature_events(workspace_id, event_name, event_at)", "cohort_week | active_workspaces | adopted_workspaces | adoption_rate", "", ["cohort", "date_trunc", "distinct", "adoption", "left join"], "Define the denominator clearly before counting workspaces that used the feature."),
    q("LLM answer trust", "product", "OpenAI-style", "Hard", "Design metrics for an AI interview assistant where users value correctness more than speed.", "Inputs: accepted answers, reported issues, latency, expert review score, repeat use.", "metric | measurement | launch_threshold", "", ["correctness", "latency", "expert", "threshold", "trust"], "Put expert-reviewed correctness and harmful error rate above engagement."),
    q("No-show reduction", "strategy", "Calendly-style", "Easy", "Peer practice rooms have a high no-show rate. Propose the first operational fix and the metric to watch.", "Inputs: booking lead time, reminders, cancellation reason, session value, timezone.", "fix | metric | downside", "", ["reminder", "no-show", "lead time", "metric"], "The lowest-cost fix is usually commitment design plus timely reminders."),
    q("Content moderation queue", "sql", "Reddit-style", "Hard", "Calculate moderator backlog age by community and severity for unresolved reports.", "reports(id, community_id, post_id, severity, created_at, resolved_at)", "community_id | severity | open_reports | p90_age_hours", "", ["where", "resolved_at", "percentile", "severity", "created_at"], "Only unresolved reports belong in the backlog; summarize both count and age."),
    q("Creator payout anomaly", "sql", "Patreon-style", "Medium", "Find creators whose payout this month is more than 50% above their trailing three-month average.", "payouts(creator_id, payout_month, amount_cents)", "creator_id | current_payout | trailing_avg | pct_change", "", ["avg", "3", "month", "50", "creator"], "Separate current month from the trailing baseline before calculating change."),
    q("Interview room matching", "product", "Cohorlo-style", "Medium", "Design the matching rule for live practice rooms when users can be interviewee, interviewer, or observer.", "Inputs: target role, company, difficulty, seat preference, wait time, rating.", "rule | priority | fallback", "", ["interviewer", "observer", "matching", "fallback", "company"], "A room needs at least two people and one interviewer; observers should not block launch."),
    q("Fraud velocity check", "sql", "Cash App-style", "Easy", "Flag users with more than five transfer attempts in any rolling 10-minute window.", "transfers(id, user_id, created_at, amount_cents, status)", "user_id | window_start | attempts", "", ["count", "10", "window", "user_id", "created_at"], "A self join or window frame can count attempts near each transfer timestamp."),
    q("Mentor supply liquidity", "strategy", "Cohorlo-style", "Hard", "Cohorlo has candidate demand for Meta analytics interviews but limited verified mentors. Decide how to create liquidity without weakening quality.", "Inputs: candidate waitlist, mentor verification, group rooms, async review, price.", "move | quality_control | metric", "", ["mentor", "quality", "liquidity", "group", "metric"], "Group rooms and async review can stretch mentor time while preserving verification."),
    q("Signup source quality", "sql", "Dropbox-style", "Medium", "Compare signup sources by week-one activation and paid conversion.", "users(id, source, created_at)\nevents(user_id, event_name, event_at)\nsubscriptions(user_id, started_at)", "source | signups | activated_w1 | paid_w1 | activation_rate | paid_rate", "", ["source", "week", "left join", "activation", "subscription"], "Use the same week-one window for both activation and paid conversion."),
    q("Enterprise expansion signal", "product", "Asana-style", "Medium", "Choose the best product signal for when sales should reach out to expand an account.", "Inputs: active seats, invited users, admin actions, project count, integrations.", "signal | why | false_positive_risk", "", ["expansion", "admin", "seat", "integration", "risk"], "Expansion signals should imply organizational pull, not just one power user."),
    q("Marketplace search ranking", "strategy", "Instacart-style", "Hard", "A search ranking change raises conversion but hurts small suppliers. Decide how to evaluate and tune it.", "Inputs: conversion, supplier diversity, margin, reorder rate, availability.", "decision | fairness_metric | tuning_plan", "", ["supplier", "conversion", "diversity", "ranking", "tradeoff"], "Protect marketplace health with supplier concentration and repeat-purchase guardrails."),
    q("Session attendance funnel", "sql", "Cohorlo-style", "Easy", "Calculate the funnel from scheduled practice rooms to attended rooms and completed feedback.", "rooms(id, scheduled_at, started_at, completed_at)\nroom_participants(room_id, user_id, joined_at, role)\nfeedback(room_id, user_id, submitted_at)", "scheduled_rooms | attended_rooms | feedback_rooms | attendance_rate | feedback_rate", "", ["scheduled", "joined", "feedback", "count", "rate"], "Room attendance should be based on participants joining, not only a started_at timestamp."),
    q("Trust and safety escalation", "product", "Discord-style", "Medium", "Define when live practice room behavior should be escalated to human review.", "Inputs: user reports, transcript flags, repeat offenses, severity, session rating.", "trigger | evidence | action", "", ["severity", "report", "review", "repeat", "action"], "Escalation thresholds should combine severity and confidence."),
  ];

  const generatedTopics = [
    ["Cart conversion by referrer", "sql", "Shopify-style", "Easy", "Calculate checkout conversion by traffic referrer for the last seven days.", "sessions(id, user_id, referrer, started_at)\ncheckouts(id, user_id, created_at, status)", "referrer | sessions | completed_checkouts | conversion_rate", "SELECT s.referrer,\n       COUNT(DISTINCT s.id) AS sessions,\n       COUNT(DISTINCT c.id) AS completed_checkouts,\n       COUNT(DISTINCT c.id)::decimal / COUNT(DISTINCT s.id) AS conversion_rate\nFROM sessions s\nLEFT JOIN checkouts c ON c.user_id = s.user_id\n AND c.status = 'completed'\n AND c.created_at >= s.started_at\nWHERE s.started_at >= CURRENT_DATE - INTERVAL '7 days'\nGROUP BY s.referrer;", ["referrer", "left join", "completed", "7", "conversion"], "Keep all sessions in the denominator and join completed checkouts after the session starts."],
    ["Creator trial activation", "product", "Canva-style", "Easy", "Choose the activation event for first-time creators and explain the retention link.", "Inputs: template selected, first export, teammate invited, brand kit created.", "activation_event | window | why_retention_linked", "Activation should require a user to create and export a design within the first week, with team invite or brand kit creation as stronger secondary signals. It predicts retention because it captures completed value, not browsing intent.", ["activation", "export", "window", "retention", "signal"], "Pick a behavior that proves the product helped someone finish real work."],
    ["Regional price test", "strategy", "Uber-style", "Hard", "A price increase lifts revenue in dense cities but hurts new-user growth. Decide the rollout plan.", "Inputs: revenue, trips, first rides, repeat rate, competitor price, support complaints.", "decision | segment | guardrail", "Roll out only in mature, high-liquidity zones where repeat rate and cancellation rate stay healthy. Hold or reverse in new markets until acquisition and first-ride completion recover.", ["segment", "rollout", "guardrail", "repeat", "revenue"], "Segment by market maturity instead of averaging across all cities."],
    ["Notification fatigue", "product", "Duolingo-style", "Medium", "Design the metric package for reducing push notifications without hurting learning progress.", "Inputs: notification sends, opens, lessons completed, opt-outs, streaks.", "metric | target | guardrail", "Primary metric: lessons completed per active learner. Guardrails: opt-out rate, streak retention, and notification open quality. Reduce sends where learning stays flat and opt-outs decline.", ["notification", "lesson", "opt-out", "guardrail", "retention"], "Balance engagement quality with user fatigue."],
    ["Subscription grace recovery", "sql", "Netflix-style", "Medium", "Measure how many users recover within a seven-day billing grace period after a failed charge.", "billing_events(user_id, invoice_id, status, event_at)", "failure_date | failed_users | recovered_users | recovery_rate", "WITH failures AS (\n  SELECT user_id, invoice_id, event_at AS failed_at\n  FROM billing_events\n  WHERE status = 'failed'\n), recovered AS (\n  SELECT DISTINCT f.user_id, f.invoice_id\n  FROM failures f\n  JOIN billing_events b ON b.invoice_id = f.invoice_id\n   AND b.status = 'paid'\n   AND b.event_at > f.failed_at\n   AND b.event_at <= f.failed_at + INTERVAL '7 days'\n)\nSELECT DATE(failed_at) AS failure_date,\n       COUNT(DISTINCT user_id) AS failed_users,\n       COUNT(DISTINCT r.user_id) AS recovered_users,\n       COUNT(DISTINCT r.user_id)::decimal / COUNT(DISTINCT f.user_id) AS recovery_rate\nFROM failures f\nLEFT JOIN recovered r USING (user_id, invoice_id)\nGROUP BY 1;", ["failed", "paid", "7", "left join", "recovery"], "Start with failed invoices, then look for a later paid event inside the grace window."],
    ["Candidate feedback quality", "product", "Cohorlo-style", "Medium", "Define a feedback quality rubric for peer interviewers.", "Inputs: specificity, evidence, actionability, timeliness, candidate rating.", "rubric_item | measurement | reason", "Score feedback on specificity, evidence from the answer, actionability, and timeliness. Weight written examples higher than star ratings so peers cannot pass with vague encouragement.", ["specificity", "evidence", "actionable", "rating", "quality"], "Good peer feedback cites the answer and gives the candidate something to change."],
    ["Small supplier churn", "strategy", "Etsy-style", "Medium", "Small suppliers are leaving after a ranking update. Diagnose and propose a fix.", "Inputs: impressions, conversion, search position, fee rate, repeat buyers.", "hypothesis | evidence | fix", "The ranking change may be concentrating impressions among top sellers. Compare supplier impression share, conversion, and repeat purchase impact, then add diversity constraints or exploration slots.", ["supplier", "ranking", "impression", "diversity", "fix"], "Marketplace health includes supply diversity, not only buyer conversion."],
    ["Daily mentor utilization", "sql", "Cohorlo-style", "Easy", "Calculate daily mentor utilization from available hours and booked session hours.", "mentor_availability(mentor_id, available_date, hours)\nsessions(id, mentor_id, started_at, duration_minutes, status)", "available_date | mentor_id | available_hours | booked_hours | utilization_rate", "SELECT a.available_date,\n       a.mentor_id,\n       a.hours AS available_hours,\n       COALESCE(SUM(s.duration_minutes), 0) / 60.0 AS booked_hours,\n       COALESCE(SUM(s.duration_minutes), 0) / 60.0 / a.hours AS utilization_rate\nFROM mentor_availability a\nLEFT JOIN sessions s ON s.mentor_id = a.mentor_id\n AND DATE(s.started_at) = a.available_date\n AND s.status = 'completed'\nGROUP BY a.available_date, a.mentor_id, a.hours;", ["left join", "duration", "completed", "utilization", "date"], "Use available hours as the denominator and count completed booked minutes."],
    ["Workspace invite loop", "product", "Slack-style", "Easy", "Pick the best invite-loop metric for new workspaces.", "Inputs: invites sent, invites accepted, messages sent, channels created.", "metric | window | risk", "Use invited teammates who accept and send a first message within seven days. This is stronger than raw invites because it proves the workspace became collaborative.", ["invite", "accept", "message", "window", "collaboration"], "Avoid metrics that reward spammy invites without active teammates."],
    ["Fraud loss threshold", "strategy", "Stripe-style", "Hard", "Fraud blocks reduce losses but also reject good customers. Set a decision rule.", "Inputs: fraud loss, false positives, approval rate, chargeback rate, customer LTV.", "rule | tradeoff | review_path", "Tune the rule by expected value: block when expected fraud loss exceeds lost customer value from false positives. Send high-LTV or uncertain cases to step-up verification.", ["fraud", "false positive", "ltv", "verification", "loss"], "A binary block is not the only action; step-up review can preserve good customers."],
  ];

  for (let cycle = 0; cycle < 9; cycle += 1) {
    generatedTopics.forEach((item, offset) => {
      const [title, type, style, difficulty, prompt, schema, output, sample, checks, hint] = item;
      questions.push(q(`${title} ${cycle + 1}.${offset + 1}`, type, style, difficulty, prompt, schema, output, sample, checks, hint));
    });
  }

  const liveRooms = [
    room("Behavioral Round", "data", "Data", 8, "AI opens with a role-specific behavioral scenario. Answer aloud with a structured story, then use messenger for notes and follow-ups.", "Prepare a STAR answer for a data role: describe a time you changed a stakeholder's mind with evidence.", ["Behavioral", "8 min", "voice first"], { status: "live", participants: "3 speaking", observers: 7, spots: "Observer open" }),
    room("Experimentation Design", "data", "Data", 12, "AI generates an experiment brief once the voice room starts. The interviewee proposes setup, metrics, risks, and readout.", "Design an experiment for a product change where activation improves but retention may be at risk.", ["Experimentation", "12 min", "AI prompt"], { status: "waiting", countdown: "04:18", participants: "2 queued", spots: "2 spots left" }),
    room("Metrics Deep Dive", "data", "Data", 10, "AI creates a metric diagnosis prompt for the selected role. The room talks through assumptions before the answer clock ends.", "Diagnose why weekly active users increased while high-intent actions declined.", ["Metrics", "10 min", "voice"], { status: "waiting", countdown: "09:42", participants: "1 queued", spots: "3 spots left" }),
    room("Product Sense", "product", "Product", 10, "AI generates a product scenario and starts a short voice window for framing users, problems, and tradeoffs.", "Improve onboarding for a collaboration product without hurting invited-teammate quality.", ["Product", "10 min", "voice first"], { status: "live", participants: "4 speaking", observers: 12, spots: "Observer open" }),
    room("Experimentation Design", "product", "Product", 12, "AI supplies a launch decision prompt and the room captures clarifying questions in messenger.", "Evaluate a ranking experiment that improves conversion but worsens creator diversity.", ["Experimentation", "12 min", "messenger"], { status: "waiting", countdown: "02:55", participants: "3 queued", spots: "1 spot left" }),
    room("Behavioral Round", "product", "Product", 8, "AI asks a leadership prompt tailored to product roles, then peers rotate interviewer and observer duties.", "Tell me about a time you killed a feature idea despite strong internal excitement.", ["Behavioral", "8 min", "rotation"], { status: "waiting", countdown: "06:10", participants: "2 queued", spots: "2 spots left" }),
    room("Business Case", "strategy", "Strategy / BizOps", 15, "AI generates a business case after entry. The room uses voice for the answer and messenger for assumptions.", "A marketplace has rising supply and flat demand. Decide the first growth or pricing move.", ["Case", "15 min", "voice"], { status: "live", participants: "3 speaking", observers: 5, spots: "Observer open" }),
    room("Market Sizing", "strategy", "Strategy / BizOps", 12, "AI creates a scoped sizing prompt with a fixed answer window and shared scratch notes.", "Estimate the annual US market for paid peer interview practice.", ["Sizing", "12 min", "timed"], { status: "waiting", countdown: "11:30", participants: "1 queued", spots: "3 spots left" }),
    room("Behavioral Round", "strategy", "Strategy / BizOps", 8, "AI prompts for communication and influence examples relevant to business roles.", "Describe a time you made a recommendation with incomplete data.", ["Behavioral", "8 min", "voice"], { status: "waiting", countdown: "13:05", participants: "2 queued", spots: "2 spots left" }),
    room("System Design", "software", "Software", 18, "AI generates a design prompt when the room starts. Voice carries the walkthrough while messenger holds diagrams and links.", "Design a real-time matching lobby for voice-based interview rooms.", ["System", "18 min", "messenger"], { status: "waiting", countdown: "07:24", participants: "2 queued", spots: "2 spots left" }),
    room("Pair Coding", "software", "Software", 15, "AI gives a collaborative coding scenario, then candidates solve aloud and share snippets in messenger.", "Implement a scheduler that assigns candidates to rooms by role, seat, and wait time.", ["Coding", "15 min", "voice"], { status: "live", participants: "2 pairing", observers: 9, spots: "Observer open" }),
    room("Behavioral Round", "software", "Software", 8, "AI asks a software teamwork prompt and rotates feedback after the answer window closes.", "Tell me about a time you handled a production incident with unclear ownership.", ["Behavioral", "8 min", "rotation"], { status: "waiting", countdown: "15:00", participants: "1 queued", spots: "3 spots left" }),
  ];

  const schedulePairs = [
    pair("Mira Chen", "Verified analytics mentor", "data", "paid", "$64", "Today 6:30 PM", "Experiment design + metrics readout", "C 612", "Paid"),
    pair("Devon Price", "Peer practice match", "product", "free", "Free", "Today 8:10 PM", "Product sense rotation", "C 338", "Free"),
    pair("Samira Patel", "Ex-consulting case coach", "strategy", "premium", "$125", "Tomorrow 12:40 PM", "Business case drill", "C 704", "Paid"),
    pair("Owen Brooks", "Staff engineer interviewer", "software", "paid", "$88", "Tomorrow 5:20 PM", "Pair coding + system design", "C 581", "Paid"),
    pair("Lina Torres", "Peer SQL interviewer", "data", "free", "Free", "Fri 7:45 PM", "Behavioral + SQL warmup", "C 319", "Free"),
    pair("Priya Raman", "Senior PM mentor", "product", "premium", "$110", "Sat 10:30 AM", "Launch decision practice", "C 690", "Paid"),
  ];

  const difficultySeconds = { Easy: 8 * 60, Medium: 12 * 60, Hard: 18 * 60 };
  const initialPracticeListLimit = 10;
  let practiceListLimit = initialPracticeListLimit;
  let activeFilter = "all";
  let activeDifficultyFilter = "all";
  let activeQuestion = 0;
  let roomQuestion = 0;
  let roomTopic = "all";
  let roomDifficulty = "";
  let lobbyRoleFilter = "all";
  let selectedSeat = "interviewee";
  let soloRemaining = difficultySeconds[questions[0].difficulty];
  let roomRemaining = 15 * 60;
  let totalPoints = 0;
  const solvedQuestions = new Set();

  const listEl = document.getElementById("question-list");
  const answerEditor = document.getElementById("answer-editor");
  const feedbackEl = document.getElementById("question-feedback");
  const answerCard = document.getElementById("question-answer");
  const answerText = document.getElementById("question-answer-text");

  function q(title, type, style, difficulty, prompt, schema, output, starter, checks, hint) {
    return { title, type, style, difficulty, prompt, schema, output, starter, checks, hint };
  }

  function room(title, type, role, minutes, prompt, generatedQuestion, tags, lobby = {}) {
    return { title, type, role, minutes, prompt, generatedQuestion, tags, ...lobby };
  }

  function pair(name, role, industry, priceRange, price, time, focus, score, kind) {
    return { name, role, industry, priceRange, price, time, focus, score, kind };
  }

  function byId(id) {
    return document.getElementById(id);
  }

  function renderQuestionList() {
    if (!listEl) return;
    const matching = getPracticeQuestions();
    const visible = matching.slice(0, practiceListLimit);

    listEl.innerHTML = visible.map(({ question, index }) => `
      <button class="question-item ${index === activeQuestion ? "active" : ""}" data-question="${index}">
        <strong>${escapeHtml(question.title)}</strong>
        <span>${escapeHtml(question.style)} · ${escapeHtml(question.type)} · ${escapeHtml(question.difficulty)}</span>
      </button>
    `).join("");
    byId("question-count").textContent = `${visible.length} of ${matching.length} shown`;
    const moreButton = byId("show-more-questions");
    if (moreButton) {
      moreButton.hidden = visible.length >= matching.length;
      moreButton.textContent = `Show ${Math.min(20, matching.length - visible.length)} more questions`;
    }
  }

  function getPracticeQuestions() {
    return questions
      .map((question, index) => ({ question, index }))
      .filter(({ question }) => activeFilter === "all" || question.type === activeFilter)
      .filter(({ question }) => activeDifficultyFilter === "all" || question.difficulty === activeDifficultyFilter);
  }

  function renderQuestion(index) {
    if (!answerEditor || !feedbackEl || !byId("question-title")) return;
    activeQuestion = index;
    const question = questions[index];
    byId("question-style").textContent = question.style;
    byId("question-difficulty").textContent = question.difficulty;
    byId("question-title").textContent = question.title;
    byId("question-prompt").textContent = question.prompt;
    byId("question-schema").textContent = question.schema;
    byId("question-output").textContent = question.output;
    byId("point-total").textContent = `${totalPoints} pts`;
    answerEditor.value = question.type === "sql" ? "-- Write your answer here. The sample answer appears after you check.\n" : "";
    soloRemaining = difficultySeconds[question.difficulty];
    feedbackEl.hidden = true;
    if (answerCard) answerCard.hidden = true;
    if (answerText) answerText.textContent = "";
    renderSoloTimer();
    renderQuestionList();
  }

  document.querySelectorAll("[data-filter]").forEach((button) => {
    button.addEventListener("click", () => {
      activeFilter = button.dataset.filter;
      practiceListLimit = initialPracticeListLimit;
      document.querySelectorAll("[data-filter]").forEach((chip) => chip.classList.remove("chip-active"));
      button.classList.add("chip-active");
      const firstVisible = getPracticeQuestions()[0];
      renderQuestion(firstVisible ? firstVisible.index : 0);
    });
  });

  document.querySelectorAll("[data-difficulty-filter]").forEach((button) => {
    button.addEventListener("click", () => {
      activeDifficultyFilter = button.dataset.difficultyFilter;
      practiceListLimit = initialPracticeListLimit;
      document.querySelectorAll("[data-difficulty-filter]").forEach((chip) => chip.classList.remove("chip-active"));
      button.classList.add("chip-active");
      const firstVisible = getPracticeQuestions()[0];
      renderQuestion(firstVisible ? firstVisible.index : 0);
    });
  });

  byId("show-more-questions")?.addEventListener("click", () => {
    practiceListLimit += 20;
    renderQuestionList();
  });

  if (listEl) {
    listEl.addEventListener("click", (event) => {
      const button = event.target.closest("[data-question]");
      if (!button) return;
      renderQuestion(Number(button.dataset.question));
    });
  }

  byId("hint-btn")?.addEventListener("click", () => {
    const question = questions[activeQuestion];
    feedbackEl.hidden = false;
    feedbackEl.innerHTML = `<strong>Hint</strong><br>${escapeHtml(question.hint)}`;
  });

  byId("check-answer-btn")?.addEventListener("click", () => {
    const question = questions[activeQuestion];
    const result = scoreAnswer(answerEditor.value, question);
    const alreadySolved = solvedQuestions.has(activeQuestion);
    const earned = result.correct && !alreadySolved ? (soloRemaining > 0 ? 100 : 30) : 0;
    if (earned) {
      totalPoints += earned;
      solvedQuestions.add(activeQuestion);
    }
    byId("point-total").textContent = `${totalPoints} pts`;
    feedbackEl.hidden = false;
    feedbackEl.innerHTML = `<strong>${result.label}</strong><br>${result.detail}<br><span class="score-line">${alreadySolved ? "Already scored for this prompt." : `Earned ${earned} points ${earned === 30 ? "after the timer" : earned === 100 ? "inside the timer" : "on this attempt"}.`}</span>`;
    if (answerCard && answerText) {
      answerText.textContent = question.starter || buildFallbackAnswer(question);
      answerCard.hidden = false;
    }
  });

  function buildFallbackAnswer(question) {
    if (question.type === "sql") {
      return `SELECT ...\n-- Include ${question.checks.slice(0, 4).join(", ")}\n-- Return: ${question.output}`;
    }
    return `A strong answer should cover: ${question.checks.slice(0, 5).join(", ")}.\nUse the requested shape: ${question.output}.`;
  }

  function scoreAnswer(answer, question) {
    const normalized = answer.toLowerCase();
    if (question.type === "sql") {
      const baseChecks = [/\bselect\b/, /\bfrom\b/];
      const basePassed = baseChecks.every((check) => check.test(normalized));
      const keywordPassed = question.checks.filter((check) => normalized.includes(check.toLowerCase())).length;
      if (basePassed && keywordPassed >= Math.min(4, question.checks.length)) {
        return { correct: true, label: "Correct enough for the practice rubric", detail: "The answer includes the core tables, transformations, and output logic expected for this prompt." };
      }
      return { correct: false, label: "Not correct yet", detail: "Add the missing query structure and key conditions. The rubric checks for the main concepts, not exact formatting." };
    }
    const keywordPassed = question.checks.filter((check) => normalized.includes(check.toLowerCase())).length;
    const words = normalized.trim().split(/\s+/).filter(Boolean).length;
    if (words >= 22 && keywordPassed >= 3) {
      return { correct: true, label: "Correct enough for peer review", detail: "The answer names the decision, supporting evidence, and tradeoff a live interviewer can challenge." };
    }
    return { correct: false, label: "Too thin for credit", detail: "Give a concrete decision, metric or diagnosis, and the risk you would watch." };
  }

  function updateDesignerPreview() {
    if (!byId("designer-form")) return;
    byId("preview-title").textContent = byId("design-title").value;
    byId("preview-prompt").textContent = byId("design-prompt").value;
    byId("preview-schema").textContent = byId("design-schema").value;
    const rubric = Array.from(document.querySelectorAll("[data-rubric]:checked")).map((input) => input.dataset.rubric);
    byId("preview-rubric").innerHTML = rubric.map((item) => `<span>${escapeHtml(item)}</span>`).join("");
  }

  byId("designer-form")?.addEventListener("submit", (event) => {
    event.preventDefault();
    updateDesignerPreview();
    flash("Preview updated");
  });
  document.querySelectorAll("#designer-form input, #designer-form textarea").forEach((field) => {
    field.addEventListener("input", updateDesignerPreview);
  });

  function renderRoomQuestion() {
    if (!byId("room-question-title")) return;
    const filtered = getRoomQuestions();
    const question = filtered[roomQuestion % filtered.length];
    byId("room-question-title").textContent = question.title;
    byId("room-question-prompt").textContent = `${question.prompt} Example generated question: ${question.generatedQuestion}`;
    byId("room-question-meta").textContent = `${question.role} role · ${question.minutes}:00 answer window · voice room`;
    byId("room-notes").value = `Voice notes:\nRole: ${question.role}\nRoom: ${question.title}\nGenerated question: ${question.generatedQuestion}\nMessenger: share clarifying assumptions, links, and follow-ups here.\n`;
    roomRemaining = question.minutes * 60;
    renderRoomTimer();
    renderRoomQuestionList();
    addChat("Cohorlo", `Generated a ${question.title} question for ${question.role}. Answer window: ${question.minutes}:00.`);
  }

  function getRoomQuestions() {
    const roleMatches = liveRooms
      .filter((question) => roomTopic === "all" || question.type === roomTopic)
      .sort(sortRoomQuestions);
    const formatMatches = roleMatches
      .filter((question) => !roomDifficulty || question.title === roomDifficulty);
    return (formatMatches.length ? formatMatches : roleMatches)
      .sort(sortRoomQuestions);
  }

  function sortRoomQuestions(a, b) {
    const roleCompare = a.role.localeCompare(b.role);
    if (roleCompare) return roleCompare;
    return a.title.localeCompare(b.title);
  }

  function renderRoomQuestionList() {
    const list = document.getElementById("room-question-list");
    if (!list) return;
    const filtered = getRoomQuestions();
    list.innerHTML = filtered.map((question, listIndex) => `
      <button class="room-question-chip ${listIndex === roomQuestion % filtered.length ? "active" : ""}" data-room-question="${listIndex}">
        <strong>${escapeHtml(question.title)}</strong>
        <span>${escapeHtml(question.role)} room · starts when 2+ join</span>
        <span class="tile-meta">${question.tags.slice(0, 2).map((tag) => `<i>${escapeHtml(tag)}</i>`).join("")}<i>${question.minutes}:00</i></span>
        <span class="tile-seats">${listIndex % 3 === 0 ? "1 / 4 seats" : listIndex % 3 === 1 ? "3 / 4 seats" : "2 / 3 seats"}</span>
      </button>
    `).join("");
  }

  function renderLobbyRooms() {
    const liveList = byId("live-room-list");
    const waitingList = byId("waiting-room-list");
    if (!liveList || !waitingList) return;

    const visibleRooms = liveRooms.filter((question) => lobbyRoleFilter === "all" || question.type === lobbyRoleFilter);
    const live = visibleRooms.filter((question) => question.status === "live").slice(0, 3);
    const waiting = visibleRooms.filter((question) => question.status !== "live").slice(0, 4);
    const liveCount = byId("live-room-count");
    const waitingCount = byId("waiting-room-count");
    if (liveCount) liveCount.innerHTML = `<span class="live-dot"></span> ${live.length} ${live.length === 1 ? "room" : "rooms"}`;
    if (waitingCount) waitingCount.textContent = `${waiting.length} opening soon`;
    liveList.innerHTML = live.map((question) => renderLobbyRoomTile(question)).join("");
    waitingList.innerHTML = waiting.map((question) => renderLobbyRoomTile(question)).join("");
  }

  function renderLobbyRoomTile(question) {
    const isLive = question.status === "live";
    const status = isLive ? "Live now" : "Waiting";
    const primaryMetric = isLive ? "Observer" : question.countdown;
    const spotFraction = getRoomSpotFraction(question);
    const action = isLive ? "Observe room" : "Reserve spot";

    return `
      <button class="lobby-room-tile ${isLive ? "is-live" : "is-waiting"} room-type-${escapeHtml(question.type)}" type="button">
        <span class="tile-topline">
          <span class="tile-status">${isLive ? '<span class="live-dot"></span>' : ""}${escapeHtml(status)}</span>
          <span class="tile-role">${escapeHtml(getShortRole(question.role))}</span>
        </span>
        <h3>${escapeHtml(question.title)}</h3>
        <span class="tile-purpose">${escapeHtml(question.tags[0])}</span>
        <span class="tile-room-meta">
          <span>${isLive ? "Mode" : "Starts"} <strong>${escapeHtml(primaryMetric)}</strong></span>
          <span>Spots <strong>${escapeHtml(spotFraction)}</strong></span>
          <span>Window <strong>${question.minutes}:00</strong></span>
        </span>
        <span class="tile-footer">
          <span class="tile-role">${escapeHtml(question.tags[1])}</span>
          <span class="tile-action">${escapeHtml(action)}</span>
        </span>
      </button>
    `;
  }

  function getShortRole(role) {
    return role.replace("Strategy / BizOps", "Strategy");
  }

  function getRoomSpotFraction(question) {
    const active = Number.parseInt(question.participants, 10) || 1;
    if (question.status === "live") {
      return `${active}/5`;
    }
    const available = Number.parseInt(question.spots, 10) || 1;
    return `${active}/${active + available}`;
  }

  function renderSchedulePairs() {
    const list = byId("schedule-pair-list");
    if (!list) return;
    const priceFilter = byId("schedule-price-filter")?.value || "all";
    const industryFilter = byId("schedule-industry-filter")?.value || "all";
    const filtered = schedulePairs
      .filter((pair) => priceFilter === "all" || pair.priceRange === priceFilter)
      .filter((pair) => industryFilter === "all" || pair.industry === industryFilter);

    if (!filtered.length) {
      list.innerHTML = `
        <div class="schedule-empty">
          <strong>No recommended pairs yet</strong>
          <span>Try widening price or industry to find a mock session.</span>
        </div>
      `;
      return;
    }

    list.innerHTML = filtered.map((pair) => `
      <article class="schedule-pair-card">
        <div class="pair-card-top">
          <span class="pair-kind ${pair.kind === "Free" ? "is-free" : ""}">${escapeHtml(pair.kind)}</span>
          <span class="pair-price">${escapeHtml(pair.price)}</span>
        </div>
        <h3>${escapeHtml(pair.name)}</h3>
        <p>${escapeHtml(pair.role)}</p>
        <div class="pair-detail-grid">
          <span>${escapeHtml(pair.time)}</span>
          <span>${escapeHtml(pair.score)}</span>
        </div>
        <strong>${escapeHtml(pair.focus)}</strong>
        <button class="btn btn-primary btn-sm" type="button">Schedule mock session</button>
      </article>
    `).join("");
  }

  [byId("schedule-price-filter"), byId("schedule-industry-filter")].forEach((filter) => {
    filter?.addEventListener("change", renderSchedulePairs);
  });

  byId("lobby-role-filter")?.addEventListener("change", (event) => {
    lobbyRoleFilter = event.target.value;
    renderLobbyRooms();
  });

  document.querySelectorAll("[data-seat]").forEach((button) => {
    button.addEventListener("click", () => {
      selectedSeat = button.dataset.seat;
      document.querySelectorAll("[data-seat]").forEach((seat) => seat.classList.remove("chip-active"));
      button.classList.add("chip-active");
      byId("your-role").textContent = `${selectedSeat[0].toUpperCase() + selectedSeat.slice(1)} · C 342`;
      updateRoomReadiness();
    });
  });

  byId("start-room-btn")?.addEventListener("click", () => {
    const filtered = getRoomQuestions();
    const question = filtered[roomQuestion % filtered.length];
    addChat("Room", `Voice room entered. AI question is live and the bottom messenger stays open for ${question.title}.`);
    roomRemaining = question.minutes * 60;
    renderRoomTimer();
  });

  byId("host-room-btn")?.addEventListener("click", () => {
    const filtered = getRoomQuestions();
    const question = filtered[roomQuestion % filtered.length];
    addChat("Cohorlo", `Room started from your C Score 342 host pass. Invite link is ready for ${question.role} · ${question.title}.`);
    roomRemaining = question.minutes * 60;
    renderRoomTimer();
  });

  byId("next-room-question-btn")?.addEventListener("click", () => {
    roomQuestion += 1;
    renderRoomQuestion();
  });

  document.querySelectorAll("[data-room-difficulty]").forEach((button) => {
    button.addEventListener("click", () => {
      const nextDifficulty = button.dataset.roomDifficulty;
      roomDifficulty = roomDifficulty === nextDifficulty ? "" : nextDifficulty;
      roomQuestion = 0;
      document.querySelectorAll("[data-room-difficulty]").forEach((chip) => chip.classList.remove("chip-active"));
      if (roomDifficulty) button.classList.add("chip-active");
      renderRoomQuestion();
    });
  });

  document.querySelectorAll("[data-room-topic]").forEach((button) => {
    button.addEventListener("click", () => {
      roomTopic = button.dataset.roomTopic;
      roomQuestion = 0;
      document.querySelectorAll("[data-room-topic]").forEach((chip) => chip.classList.remove("chip-active"));
      button.classList.add("chip-active");
      renderRoomQuestion();
    });
  });

  byId("room-question-list")?.addEventListener("click", (event) => {
    const button = event.target.closest("[data-room-question]");
    if (!button) return;
    roomQuestion = Number(button.dataset.roomQuestion);
    renderRoomQuestion();
  });

  document.querySelectorAll("[data-chat]").forEach((button) => {
    button.addEventListener("click", () => addChat("Interviewer", button.dataset.chat));
  });

  document.querySelectorAll("[data-invite]").forEach((button) => {
    button.addEventListener("click", () => addChat("Invite", button.dataset.invite));
  });

  function updateRoomReadiness() {
    const status = byId("room-readiness");
    if (!status) return;
    status.textContent = selectedSeat === "interviewer"
      ? "Ready: 3 people waiting, interviewer seat filled."
      : "Host gate cleared at C Score 342. Waiting for 2+ people and one interviewer.";
  }

  function addChat(name, text) {
    const log = byId("chat-log");
    if (!log) return;
    const message = document.createElement("div");
    message.className = "chat-message";
    message.innerHTML = `<strong>${escapeHtml(name)}</strong>${escapeHtml(text)}`;
    log.appendChild(message);
    log.scrollTop = log.scrollHeight;
  }

  function renderSoloTimer() {
    if (byId("solo-timer")) byId("solo-timer").textContent = formatTime(soloRemaining);
  }

  function renderRoomTimer() {
    if (byId("room-timer")) byId("room-timer").textContent = formatTime(roomRemaining);
  }

  function formatTime(seconds) {
    const minutes = String(Math.floor(seconds / 60)).padStart(2, "0");
    const rest = String(seconds % 60).padStart(2, "0");
    return `${minutes}:${rest}`;
  }

  setInterval(() => {
    if (soloRemaining > 0) {
      soloRemaining -= 1;
      renderSoloTimer();
    }
    if (roomRemaining > 0) {
      roomRemaining -= 1;
      renderRoomTimer();
    }
  }, 1000);

  const joinForm = document.getElementById("join-form");
  if (joinForm) {
    joinForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const meta = document.getElementById("join-meta");
      const submitButton = event.target.querySelector("button[type='submit']");
      const originalLabel = submitButton.textContent;

      meta.textContent = "Saving your Cohorlo invite request...";
      meta.style.color = "#3D3D5C";
      submitButton.disabled = true;
      submitButton.textContent = "Saving";

      try {
        const response = await fetch("/", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams(new FormData(event.target)).toString(),
        });
        if (!response.ok) throw new Error("Form submission failed");
        meta.textContent = "You are in. The first invite flow focuses on practice questions and rooms.";
        meta.style.color = "#2A8B5F";
        revealRoom();
        event.target.reset();
      } catch (error) {
        meta.textContent = "Something went wrong. Please try again in a moment.";
        meta.style.color = "#C8425C";
      } finally {
        submitButton.disabled = false;
        submitButton.textContent = originalLabel;
      }
    });
  }

  function revealRoom() {
    const room = document.getElementById("mock");
    if (!room) return;
    room.classList.remove("room-locked");
    room.removeAttribute("aria-hidden");
    const roomLink = document.querySelector(".footer-links a[href='#mock']");
    if (roomLink) roomLink.textContent = "Room unlocked";
  }

  function flash(message) {
    const note = document.createElement("div");
    note.textContent = message;
    Object.assign(note.style, {
      position: "fixed",
      bottom: "20px",
      left: "50%",
      transform: "translateX(-50%)",
      background: "#1A1A2E",
      color: "#FFF7E6",
      padding: "10px 16px",
      borderRadius: "999px",
      fontSize: "13px",
      boxShadow: "0 8px 24px rgba(0,0,0,0.2)",
      zIndex: 200,
      opacity: 0,
      transition: "opacity 0.2s ease",
    });
    document.body.appendChild(note);
    requestAnimationFrame(() => {
      note.style.opacity = 1;
    });
    setTimeout(() => {
      note.style.opacity = 0;
      setTimeout(() => note.remove(), 250);
    }, 1800);
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  renderQuestion(0);
  updateDesignerPreview();
  renderRoomQuestion();
  renderLobbyRooms();
  renderSchedulePairs();
  updateRoomReadiness();
  renderRoomTimer();
})();
