/**
 * Practice projects built on the fictional datasets in public/datasets.
 *
 * To add a project: add an entry to PRACTICE_PROJECTS (it gets its own page at /projects/<id>).
 * To add a dataset: generate its CSV files into public/datasets/<id>/, add it to DATASETS and describe
 * every column in DATA_DICTIONARY, then run `npm run datasets:meta`. `npm run test:content` checks that
 * every column is described and every SQL starter runs.
 */
import META from "./dataset-meta.json";

export type DatasetInfo = { id: string; name: string; description: string; files: string[] };

export const DATASETS: DatasetInfo[] = [
  {
    id: "logistics",
    name: "Harbourline Freight (logistics)",
    description: "A freight company's customers, shipments, routes, payments and staff, January 2025 to August 2026.",
    files: ["customers", "shipments", "routes", "payments", "employees"],
  },
  {
    id: "sales",
    name: "Kolanut Distribution (sales)",
    description:
      "An FMCG distributor's order lines from January 2025 to June 2026, with its 90 customers (shops, supermarkets and wholesalers across six regions) and 16 products. Prices rose in January 2026.",
    files: ["orders", "customers", "products"],
  },
  {
    id: "cleaning",
    name: "Kolanut customer export (messy)",
    description: "Kolanut's customer list as exported from its old system: duplicates, stray spaces, mixed capitals, three date formats and money stored as text.",
    files: ["customer_list_raw"],
  },
  {
    id: "hr",
    name: "Kolanut Distribution (HR)",
    description: "The distributor's 80 staff, their June 2026 attendance, and leave records since January 2025.",
    files: ["employees", "attendance", "leave"],
  },
  {
    id: "retail",
    name: "Voltline Electronics (retail, raw)",
    description:
      "An eight-store electronics chain's raw till export from January 2025 to June 2026, as the tills produced it: a duplicated upload, mixed date formats, inconsistent store names and test transactions. With stores, products, dated cost prices, monthly targets and stock-out records. Used in the Data Analyst Capstone.",
    files: ["sales_raw", "stores", "products", "cost_prices", "targets", "stockouts"],
  },
  {
    id: "refunds",
    name: "Kasuwa refunds service (starter code and bug reports)",
    description: "A small Python refunds service (rules, SQLite access and a Flask API) with planted bugs, its tests, sample customers, orders and order items, six bug reports, and a pull request to review. Used in the Software Developer Capstone.",
    files: ["issues", "orders", "order_items", "customers"],
  },
  {
    id: "platform",
    name: "Kasuwa platform (sale readiness)",
    description: "An online shop's cloud inventory, per-minute metrics and sampled error logs from its 2025 sale-day outage, the Terraform plan for the readiness changes, six months of deployments, a load test, three months of alerts and a game day's results. Used in the Cloud & DevOps Engineer Capstone.",
    files: ["resources", "sale_metrics", "deployments", "loadtest", "alerts", "gameday"],
  },
  {
    id: "assistant",
    name: "Shieldline WhatsApp claims assistant (recorded LLM outputs and evaluations)",
    description: "600 customer messages in English and Pidgin with gold labels and the recorded outputs of three LLM configurations, the motor policy wording, 80 policy questions with retrieval results and graded answers, 120 red-team attacks against two guardrails, and four weeks of production metrics. Used in the AI Engineer Capstone.",
    files: ["messages", "policy", "questions", "redteam", "daily"],
  },
  {
    id: "deliveries",
    name: "Kasuwa online shop (orders and failed deliveries)",
    description: "Every order from an online shop's launch in January 2025 to June 2026, with pay-on-delivery failures, a randomised trial of confirmation calls from April 2026, a new city launched in April, and customer records with lifetime totals as of the export date. Used in the Data Scientist Capstone.",
    files: ["orders", "customers"],
  },
  {
    id: "claims",
    name: "Shieldline Insurance (motor claims, process log and business case)",
    description: "A motor insurer's claims from July 2025 to June 2026 with the claims system's event log, complaints, policy renewals, stakeholder interviews, the options for change with their costs, and acceptance test results for a Lagos pilot that started in April 2026. Used in the Business Analyst Capstone.",
    files: ["claims", "events", "complaints", "renewals", "interviews", "options", "uat"],
  },
  {
    id: "agile",
    name: "Kolanut kiosk app (agile delivery)",
    description:
      "A Scrum team's board for Kolanut's kiosk ordering app, exported after six two-week sprints (to 22 May 2026): every story, spike and bug with its points, sprint, status and dates, and the sprints with their goals and commitments.",
    files: ["backlog", "sprints"],
  },
  {
    id: "process",
    name: "Harbourline import clearance (event log)",
    description:
      "Every import clearance Harbourline handled at Lagos port from January to June 2026, with an event log of each activity's start and end time. Includes a pre-arrival document checklist piloted from 1 May. Used in Process Improvement with BPMN and Lean.",
    files: ["cases", "events"],
  },
  {
    id: "rentals",
    name: "Lagos and Abuja rental listings",
    description: "2,400 apartment and house listings in 14 areas of Lagos and Abuja, listed between July 2025 and June 2026, with their features and annual rent. Includes missing sizes and a few rents typed with an extra zero. Used in Machine Learning Fundamentals.",
    files: ["listings"],
  },
  {
    id: "loans",
    name: "Ladder Microfinance (loans)",
    description: "5,000 small-business loans disbursed in 2024 and 2025, with the borrower's business, revenue, loan terms, repayment history and whether the loan defaulted. Used in Machine Learning Fundamentals.",
    files: ["loans"],
  },
  {
    id: "wallet",
    name: "Paystream mobile wallet (customers and transactions)",
    description: "1,500 customers of a mobile wallet and their 65,825 transactions from January 2025 to June 2026. A competitor launched in March 2026. Used in Feature Engineering and Model Evaluation.",
    files: ["customers", "transactions"],
  },
  {
    id: "experiments",
    name: "Paystream experiments",
    description: "Four of a mobile wallet's experiments from 2026: a signup-flow A/B test (12,000 users), a homepage banner test (daily counts), a transfer-fee test (8,000 users) and a state-by-state rollout of cash-out agents (weekly active users). Used in Experimentation and A/B Testing.",
    files: ["onboarding", "banner_daily", "fee_test", "rollout"],
  },
  {
    id: "demand",
    name: "Kolanut Lagos depot (daily demand)",
    description: "Daily units sold for six products at Kolanut's Lagos depot from July 2022 to June 2026, with promotions and prices, and a holiday calendar showing depot closures. Prices rose in January 2026. Used in Time Series Forecasting.",
    files: ["daily_sales", "holidays"],
  },
  {
    id: "product",
    name: "Paystream product data (signups, feedback, interviews, backlog and a launch)",
    description: "Eight weeks of a mobile wallet's signups with onboarding steps and weekly activity, 1,500 pieces of user feedback, 24 coded interviews, the feature backlog with RICE inputs, and a feature launch with a randomised holdout. Used in Product Management Fundamentals.",
    files: ["users", "activity", "feedback", "interviews", "backlog", "rollout"],
  },
  {
    id: "project",
    name: "Kolanut Abuja depot launch (tasks, progress, risks and changes)",
    description: "A depot launch project: 23 tasks with three-point estimates, dependencies and daily costs, weekly progress and spending for the first ten weeks, the risk register and five pending change requests. Used in Project Management Fundamentals.",
    files: ["tasks", "weekly_status", "risks", "changes"],
  },
  {
    id: "lab",
    name: "Medlink laboratory opening (tasks, progress, risks, changes, stakeholders and options)",
    description: "A laboratory opening that is ten weeks in and behind: 23 tasks with three-point estimates, dependencies and daily costs, ten weeks of progress and spending, the risk register, six change requests, eight stakeholders with what each cares about, and six recovery options. Used in the Project Manager Capstone.",
    files: ["tasks", "weekly_status", "risks", "changes", "stakeholders", "options"],
  },
  {
    id: "invoicing",
    name: "Tallybook invoicing (customers, raw invoice export and lines)",
    description: "A SaaS company's customers, a raw invoice export with real-world problems (formatted amounts, two date formats, duplicates, out-of-range discounts, unknown customers) and invoice lines; the downloadable ZIP also has the original billing module, billing.py. Used in Software Engineering with Python.",
    files: ["customers", "invoices_raw", "invoice_lines"],
  },
  {
    id: "observability",
    name: "Tallybook telemetry (metrics, traces, SLIs and alerts)",
    description: "Per-minute metrics and database pool figures for a month-end day with an outage, sampled request traces, August's daily SLI totals, alert history and a toil list; the downloadable ZIP also has the structured application logs (JSON lines) around the incident. Used in Observability and Site Reliability.",
    files: ["metrics", "db_pool", "daily_sli", "spans", "alerts", "toil"],
  },
  {
    id: "cicd",
    name: "Tallybook delivery (deployments, pipeline runs and canaries)",
    description: "Six months of a SaaS company's deployments before and after a new pipeline, the pipeline's step timings, canary checks, and image builds; the downloadable ZIP also has the original Dockerfile, the old GitHub Actions workflow and vulnerability scans in Trivy's JSON layout (with fictional IDs). Used in CI/CD and Containers.",
    files: ["deployments", "pipeline_runs", "canary_checks", "images"],
  },
  {
    id: "cloud",
    name: "Tallybook cloud account (cost, scaling and reliability)",
    description: "A Lagos SaaS company's cloud estate: its resource inventory, daily billing from June to August 2026, hourly CPU and memory for every running server and hourly web traffic in August, its outages, and its user and service accounts. Prices are illustrative. Used in Cloud Fundamentals: Cost, Scaling and Reliability.",
    files: ["resources", "billing", "utilisation", "web_traffic", "outages", "access"],
  },
  {
    id: "llmops",
    name: "Paystream assistant in production (evaluation and safety)",
    description: "A 400-case regression suite with results for the live release and two candidates, 240 red-team attacks run with and without a guardrail, guardrail scores on 3,000 reviewed messages, four months of daily metrics, and the incident log. Used in LLM Evaluation and Safety in Production.",
    files: ["eval_cases", "eval_results", "redteam_attacks", "redteam_results", "guardrail_reviews", "daily_metrics", "incidents"],
  },
  {
    id: "oja-inbox",
    name: "Ọja Electronics customer inbox",
    description: "A month of customer messages to a Lagos gadget shop across WhatsApp, Instagram, phone and email: what customers asked, when, how fast the shop replied, how much staff time each took, and whether an agent could handle it. Used in AI Agents Foundations.",
    files: ["inbox"],
  },
  {
    id: "oja-agent",
    name: "Ọja Electronics agent tools and model calls",
    description: "The products, orders and help answers an agent's tools read, plus recorded model calls from 40 agent conversations with their tokens, speed and stop reasons. Used in Building AI Agents with Python.",
    files: ["products", "orders", "faqs", "model_calls"],
  },
  {
    id: "oja-whatsapp",
    name: "Ọja Electronics WhatsApp conversations",
    description: "1,200 WhatsApp conversations over two months, handled by two versions of a sales and support agent: language, intent, who handled it, why it was handed to a person, speed, satisfaction and sales. Used in WhatsApp and Voice Agents.",
    files: ["conversations"],
  },
  {
    id: "oja-capstone",
    name: "Ọja Electronics agent test set and recorded runs",
    description: "150 labelled customer messages in English, Pidgin, Yoruba, Igbo and Hausa with the action an agent should take, and recorded runs of two agent versions on every one. Used in the AI Agents Capstone.",
    files: ["test_cases", "runs"],
  },
  {
    id: "agents",
    name: "Paystream support agent (tools and recorded runs)",
    description: "The accounts and transfers a support agent's tools read, 150 support requests labelled with the right action, and step-by-step recordings of two agent versions handling every request. Used in AI Agents and Tool Use.",
    files: ["accounts", "transfers", "requests", "runs", "steps"],
  },
  {
    id: "genai",
    name: "Paystream support (help centre and AI evaluations)",
    description: "Paystream's 25 help articles, 83 customer questions linked to the article that answers them, 900 labelled support tickets with the categories a small and a large model gave them, and human and judge grades for two versions of a help assistant. Used in Generative AI Engineering.",
    files: ["articles", "questions", "tickets", "answer_evals"],
  },
  {
    id: "legal",
    name: "Ashgrove Chambers (legal)",
    description: "A Lagos law firm's clients, matters, court hearings and invoices from 2024 to August 2026.",
    files: ["clients", "matters", "hearings", "invoices"],
  },
];

/** What each file and column means. Every column in every CSV must be described here. */
export const DATA_DICTIONARY: Record<string, Record<string, { about: string; columns: Record<string, string> }>> = {
  logistics: {
    customers: {
      about: "Companies that ship with Harbourline, one row per customer.",
      columns: {
        customer_id: "Unique customer number. Links to shipments.customer_id.",
        company_name: "Customer's company name.",
        industry: "The customer's industry, such as Electronics or Construction.",
        city: "City of the customer's main office.",
        country: "Nigeria, Ghana or Benin.",
        signup_date: "Date the customer opened an account.",
        account_manager_id: "Harbourline employee who manages the account. Links to employees.employee_id. Blank if unassigned.",
      },
    },
    shipments: {
      about: "Every shipment booked from January 2025 to August 2026, one row per shipment.",
      columns: {
        shipment_id: "Unique shipment number. Links to payments.shipment_id.",
        customer_id: "Customer who booked it. Links to customers.customer_id.",
        route_id: "Route used. Links to routes.route_id.",
        booking_date: "Date the shipment was booked.",
        ship_date: "Date it left the origin. Blank if it hasn't shipped yet or was cancelled.",
        delivery_date: "Date it arrived. Blank if not delivered.",
        status: "Delivered, In transit, Booked or Cancelled.",
        containers: "Number of containers (or equivalent units).",
        weight_kg: "Total weight in kilograms.",
        freight_charge: "Amount charged to the customer, in naira.",
      },
    },
    routes: {
      about: "The lanes Harbourline operates, one row per route.",
      columns: {
        route_id: "Unique route number.",
        origin: "Where shipments start.",
        destination: "Where shipments end.",
        mode: "Sea, Air or Road.",
        target_transit_days: "Promised door-to-door time in days. A delivery that takes longer is late.",
      },
    },
    payments: {
      about: "Customer payments against shipments. A shipment can have more than one payment, or none yet.",
      columns: {
        payment_id: "Unique payment number.",
        shipment_id: "Shipment being paid for. Links to shipments.shipment_id.",
        payment_date: "Date the money was received.",
        amount: "Amount paid, in naira.",
        method: "Card, Bank transfer or Cheque.",
      },
    },
    employees: {
      about: "Harbourline's staff.",
      columns: {
        employee_id: "Unique employee number.",
        full_name: "Employee's name.",
        role: "Job title, such as Account Manager or Customs Specialist.",
        team: "Sales, Operations, Customs or Finance.",
        hire_date: "Date they joined.",
        manager_id: "Their manager's employee_id. Blank for the most senior staff.",
      },
    },
  },
  sales: {
    orders: {
      about: "Every order line from January 2025 to June 2026. One order line is one product on one order.",
      columns: {
        order_id: "Unique order line number.",
        order_date: "Date of the order.",
        customer_id: "Customer who ordered. Links to customers.customer_id.",
        product_id: "Product ordered. Links to products.product_id.",
        quantity: "Cartons ordered.",
        unit_price: "Price per carton in naira, before discount. Prices rose in January 2026.",
        discount_pct: "Discount given on the line: 0, 5 or 10 (per cent).",
      },
    },
    customers: {
      about: "The shops, supermarkets and wholesalers Kolanut sells to.",
      columns: {
        customer_id: "Unique customer number.",
        customer_name: "Business name.",
        channel: "Wholesale, Supermarket or Kiosk.",
        region: "One of six sales regions, such as Lagos or North West.",
        city: "City or town.",
        sales_rep: "Kolanut sales rep who looks after the customer.",
        joined_date: "Date they became a customer.",
        credit_limit: "Maximum they can owe at any time, in naira.",
      },
    },
    products: {
      about: "Kolanut's 16 products. Each is sold by the carton.",
      columns: {
        product_id: "Unique product number.",
        product_name: "Product and pack size, for example Malt drink 330ml (24).",
        category: "Beverages, Snacks, Household or Personal care.",
        list_price: "Current list price per carton, in naira.",
      },
    },
  },
  cleaning: {
    customer_list_raw: {
      about: "Kolanut's customer list exported from an old system, errors and all. The same business as the sales dataset, before anyone tidied it up.",
      columns: {
        "Customer Name": "Business name. Watch for extra spaces, different capitals and duplicates.",
        Region: "Sales region, written many ways: LAGOS, lagos, SW, South-West and so on.",
        City: "City or town, with inconsistent capitals and spacing.",
        Phone: "Phone number in several formats, with and without +234 and spaces.",
        "Date Joined": "Date they became a customer, in three formats: 2023-10-22, 22/10/2023 (day first) and 22-Oct-2023.",
        "Credit Limit": "Credit limit stored as text, sometimes with ₦, commas or .00. Some are blank.",
        Channel: "Wholesale, Supermarket or Kiosk.",
      },
    },
  },
  hr: {
    employees: {
      about: "Everyone who has worked at Kolanut, including people who have left.",
      columns: {
        employee_id: "Unique employee number.",
        full_name: "Employee's name.",
        department: "Finance, Operations, Customer Service, Human Resources, Sales or IT.",
        job_level: "Junior, Mid, Senior or Manager.",
        hire_date: "Date they joined.",
        exit_date: "Date they left. Blank if still employed.",
        monthly_salary: "Monthly salary in naira.",
        status: "Active or Resigned.",
      },
    },
    attendance: {
      about: "Daily attendance for June 2026, one row per employee per working day.",
      columns: {
        date: "Working day.",
        employee_id: "Links to employees.employee_id.",
        status: "Present, Late, Absent or On leave.",
        hours_worked: "Hours worked that day (0 when absent or on leave).",
      },
    },
    leave: {
      about: "Leave requests since January 2025.",
      columns: {
        leave_id: "Unique leave request number.",
        employee_id: "Links to employees.employee_id.",
        leave_type: "Annual, Sick or Compassionate.",
        start_date: "First day of leave.",
        end_date: "Last day of leave.",
        days: "Number of days requested.",
        approved: "Yes or No.",
      },
    },
  },
  legal: {
    clients: {
      about: "Ashgrove Chambers' clients.",
      columns: {
        client_id: "Unique client number.",
        client_name: "Client's name.",
        client_type: "Company or Individual.",
        onboarded_date: "Date they became a client.",
      },
    },
    matters: {
      about: "Legal matters (cases and pieces of work) the firm has handled.",
      columns: {
        matter_id: "Unique matter number.",
        client_id: "Links to clients.client_id.",
        matter_title: "Short description, such as Tenancy recovery.",
        practice_area: "Property, Corporate, Employment, Family, Intellectual property or Commercial litigation.",
        responsible_lawyer: "Lawyer in charge of the matter.",
        opened_date: "Date the matter was opened.",
        closed_date: "Date it was closed. Blank if still open or on hold.",
        status: "Open, Closed or On hold.",
      },
    },
    hearings: {
      about: "Court hearings for each matter.",
      columns: {
        hearing_id: "Unique hearing number.",
        matter_id: "Links to matters.matter_id.",
        hearing_date: "Date of the hearing.",
        court: "Court where it took place.",
        outcome: "Heard, Adjourned, Judgment delivered, Struck out, or Scheduled if it hasn't happened yet.",
      },
    },
    invoices: {
      about: "Invoices issued to clients.",
      columns: {
        invoice_id: "Unique invoice number.",
        matter_id: "Links to matters.matter_id.",
        issued_date: "Date the invoice was issued.",
        amount_ngn: "Invoice amount in naira.",
        status: "Paid, Outstanding or Overdue.",
        paid_date: "Date it was paid. Blank if unpaid.",
      },
    },
  },
  product: {
    users: {
      about: "One row per new user who signed up over eight weeks.",
      columns: {
        user_id: "User ID.",
        signup_week: "Week of signup, 1 to 8.",
        segment: "Market trader, Salary earner, Student or Small business.",
        channel: "How they signed up: Agent sign-up, Referral, Instagram ad or Play Store search.",
        phone_verified: "1 if they verified their phone number.",
        bvn_verified: "1 if they passed BVN verification.",
        first_deposit: "1 if they deposited money.",
        first_transfer: "1 if they made a first transfer.",
      },
    },
    activity: {
      about: "One row for each week a depositing user was active, counted from their signup.",
      columns: {
        user_id: "User.",
        week_since_signup: "Week after signup, 1 to 8.",
      },
    },
    feedback: {
      about: "User feedback from four sources, tagged by theme.",
      columns: {
        feedback_id: "Feedback ID.",
        date: "Date received.",
        source: "App review, Support ticket, Sales team or Survey.",
        segment: "The user's segment.",
        theme: "The problem the feedback is about.",
        text: "What the user said.",
        rating: "App store stars, for app reviews only.",
      },
    },
    interviews: {
      about: "Coded notes from 24 user interviews.",
      columns: {
        interview_id: "Interview ID.",
        segment: "The interviewee's segment.",
        job_to_be_done: "What they were trying to get done.",
        biggest_pain: "Their biggest problem, coded to a theme.",
        quote: "A representative quote.",
      },
    },
    backlog: {
      about: "Candidate features with RICE inputs.",
      columns: {
        item_id: "Backlog item ID.",
        feature: "The feature.",
        theme: "Feedback theme it addresses. Blank if none.",
        reach_per_quarter: "Users it would affect per quarter.",
        impact: "Impact per user: 3, 2, 1, 0.5 or 0.25.",
        confidence: "Confidence in the estimates: 1, 0.8 or 0.5.",
        effort_person_weeks: "Estimated effort in person-weeks.",
      },
    },
    rollout: {
      about: "The savings goals launch: existing users randomly given early access or held out.",
      columns: {
        user_id: "User ID.",
        segment: "The user's segment.",
        group: "early access or holdout.",
        adopted_savings_goals: "1 if they set up a savings goal (early access only).",
        active_week_8: "1 if they were active 8 weeks after the launch.",
        support_ticket: "1 if they raised a support ticket during the period.",
      },
    },
  },
  project: {
    tasks: {
      about: "One row per task in the plan. Durations are working days.",
      columns: {
        task_id: "Task ID.",
        name: "What the task delivers.",
        phase: "Work breakdown phase.",
        owner: "Team responsible.",
        optimistic_days: "Duration if everything goes well.",
        likely_days: "Most likely duration.",
        pessimistic_days: "Duration if things go wrong.",
        predecessors: "Tasks that must finish first, separated by semicolons.",
        daily_cost_ngn: "Cost per working day of the task, in naira.",
      },
    },
    weekly_status: {
      about: "Progress reported at the end of each week, for tasks that had started.",
      columns: {
        week: "Week number from the start on 1 June 2026.",
        task_id: "Task.",
        percent_complete: "Share of the task's work done.",
        actual_cost_ngn: "Spent on the task so far, in naira.",
      },
    },
    risks: {
      about: "The project's risk register.",
      columns: {
        risk_id: "Risk ID.",
        description: "What might happen.",
        probability: "Chance it happens, from 0 to 1.",
        impact_ngn: "Cost if it happens, in naira.",
        impact_days: "Working days of delay if it happens.",
        owner: "Who manages the risk.",
        response: "The planned response.",
      },
    },
    changes: {
      about: "Change requests raised in weeks 9 and 10.",
      columns: {
        change_id: "Change request ID.",
        requested_week: "Week it was raised.",
        description: "What's requested.",
        requested_by: "Who asked.",
        affects_task: "Task whose duration changes. Blank if none.",
        extra_days: "Working days added to that task (negative saves time).",
        extra_cost_ngn: "Extra cost in naira.",
        decision: "Decision so far.",
      },
    },
  },
  lab: {
    tasks: {
      about: "One row per task in the plan. Durations are working days.",
      columns: {
        task_id: "Task ID.",
        name: "What the task delivers.",
        phase: "Work breakdown phase.",
        owner: "Team responsible.",
        optimistic_days: "Duration if everything goes well.",
        likely_days: "Most likely duration.",
        pessimistic_days: "Duration if things go wrong.",
        predecessors: "Tasks that must finish first, separated by semicolons.",
        daily_cost_ngn: "Cost per working day of the task, in naira.",
      },
    },
    weekly_status: {
      about: "Progress reported at the end of each week, for tasks that had started.",
      columns: {
        week: "Week number from the start on 2 November 2026.",
        task_id: "Task.",
        percent_complete: "Share of the task's work done.",
        actual_cost_ngn: "Spent on the task so far, in naira.",
      },
    },
    risks: {
      about: "The project's risk register.",
      columns: {
        risk_id: "Risk ID.",
        description: "What might happen.",
        probability: "Chance it happens, from 0 to 1.",
        impact_ngn: "Cost if it happens, in naira.",
        impact_days: "Working days of delay if it happens.",
        owner: "Who manages the risk.",
        response: "The planned response.",
        status: "open or closed.",
      },
    },
    changes: {
      about: "Change requests raised in weeks 9 and 10.",
      columns: {
        change_id: "Change request ID.",
        requested_week: "Week it was raised.",
        description: "What's requested.",
        requested_by: "Who asked.",
        affects_task: "Task whose duration changes. Blank if none.",
        extra_days: "Working days added to that task (negative saves time).",
        extra_cost_ngn: "Extra cost in naira.",
        decision: "Decision so far.",
      },
    },
    stakeholders: {
      about: "The project's stakeholders and what each cares about.",
      columns: {
        stakeholder: "Who.",
        group: "Organisation or group.",
        influence: "High, Medium or Low.",
        interest: "High, Medium or Low.",
        concern: "What they care about most.",
        quote: "What they said.",
      },
    },
    options: {
      about: "Recovery options on the table, with the days each claims to save.",
      columns: {
        option_id: "Option ID.",
        option: "Short name.",
        description: "What it involves.",
        extra_cost_ngn: "Extra cost in naira.",
        days_saved: "Working days the proposer claims it saves (negative adds time).",
        notes: "Which task it applies to and what it puts at risk.",
      },
    },
  },
  invoicing: {
    customers: {
      about: "One row per business customer.",
      columns: {
        customer_id: "Customer ID.",
        business_name: "The customer's business name.",
        city: "City.",
        vat_exempt: "1 if the customer doesn't pay VAT.",
        payment_terms_days: "Days the customer has to pay.",
      },
    },
    invoices_raw: {
      about: "The raw invoice export, June to August 2026, as the old system produced it, problems included.",
      columns: {
        invoice_id: "Invoice ID. A few appear twice.",
        customer_id: "Customer ID. A few are missing or don't exist.",
        issue_date: "Date issued, usually YYYY-MM-DD but sometimes DD/MM/YYYY.",
        due_date: "Date payment is due.",
        discount_pct: "Discount in per cent. The limit is 20; a few exceed it.",
        amount_paid: "Amount paid in naira, usually a plain number but sometimes formatted like ₦12,500.00.",
      },
    },
    invoice_lines: {
      about: "One row per invoice line.",
      columns: {
        invoice_id: "Invoice the line belongs to.",
        line_no: "Line number within the invoice.",
        description: "What was sold.",
        quantity: "Quantity. A few are zero or negative.",
        unit_price: "Price per unit in naira, with two decimals.",
      },
    },
  },
  observability: {
    metrics: {
      about: "One row per service per minute on 31 August 2026.",
      columns: {
        minute: "Minute (UTC).",
        service: "web, api or db.",
        requests: "Requests that minute (queries, for db).",
        errors: "Requests that failed with a server error.",
        p50_ms: "Median latency, in milliseconds.",
        p95_ms: "95th percentile latency, in milliseconds.",
        p99_ms: "99th percentile latency, in milliseconds.",
        saturation_pct: "How full the service's tightest resource was: CPU for web, worker threads for api, the connection pool for db.",
      },
    },
    db_pool: {
      about: "The API's database connection pool, minute by minute on 31 August 2026.",
      columns: {
        minute: "Minute (UTC).",
        api_requests: "API requests that minute.",
        db_ms_per_request: "Average milliseconds each request held a database connection.",
        pool_size: "Connections available in the pool.",
        connections_in_use: "Connections in use.",
        wait_p95_ms: "95th percentile wait for a free connection, in milliseconds.",
      },
    },
    daily_sli: {
      about: "Daily totals measured at the web tier, August 2026.",
      columns: {
        date: "Day.",
        requests: "Requests served.",
        errors_5xx: "Requests that failed with a server error.",
        slow_requests: "Requests that took longer than 1 second.",
      },
    },
    spans: {
      about: "Spans from 200 sampled request traces: 100 at 08:30 (normal) and 100 at 09:55 (during the incident).",
      columns: {
        trace_id: "The request's trace.",
        span_id: "This span.",
        parent_span_id: "The span that called this one. Blank for the root span.",
        window: "normal or incident.",
        captured_at: "When the sample was taken.",
        service: "Service that recorded the span.",
        operation: "What the span did.",
        start_ms: "Start, in milliseconds after the trace began.",
        duration_ms: "Duration in milliseconds.",
        status: "ok or error.",
      },
    },
    alerts: {
      about: "Every alert that fired in August 2026.",
      columns: {
        alert_id: "Alert ID.",
        alert: "Alert rule name.",
        severity: "page (wakes someone) or ticket (next working day).",
        fired_at: "When it fired (UTC).",
        resolved_at: "When it resolved (UTC).",
        minutes_to_acknowledge: "Minutes until someone acknowledged it.",
        actionable: "1 if, on review, someone needed to act.",
      },
    },
    toil: {
      about: "The platform team's recurring operations work in August 2026.",
      columns: {
        task: "The task.",
        minutes_each: "Minutes it takes each time.",
        times_per_month: "How often it happened.",
        automatable: "yes, partly or no.",
        category: "Kind of work; engineering is not toil.",
      },
    },
  },
  cicd: {
    deployments: {
      about: "One row per production deployment, March to August 2026. The new pipeline started on 1 June.",
      columns: {
        deploy_id: "Deployment ID.",
        service: "web, api or worker.",
        pipeline: "old (manual process) or new (tested, containerised, canary releases).",
        strategy: "all_at_once or canary.",
        first_commit_at: "Time of the earliest commit in the release (UTC).",
        deployed_at: "Time the release reached production (UTC).",
        commits: "Number of commits in the release.",
        result: "success, rolled_back or fixed_forward.",
        caused_incident: "1 if the release caused a customer-facing incident.",
        minutes_to_restore: "Minutes until service was restored, for incidents.",
      },
    },
    pipeline_runs: {
      about: "One row per run of the new pipeline, with seconds spent in each step. Caching was switched on from 1 July.",
      columns: {
        run_id: "Run ID.",
        deploy_id: "Deployment the run produced.",
        started_at: "Start time (UTC).",
        caching: "1 if dependency and image-layer caching were on.",
        queue_s: "Seconds waiting for a machine.",
        checkout_s: "Seconds to fetch the code.",
        install_s: "Seconds to install dependencies.",
        test_s: "Seconds running tests.",
        build_image_s: "Seconds building the container image.",
        scan_s: "Seconds scanning the image.",
        push_s: "Seconds pushing the image to the registry.",
        deploy_s: "Seconds deploying, including the canary period.",
      },
    },
    canary_checks: {
      about: "One row per canary check: the new version on 10% of traffic compared with the old version.",
      columns: {
        deploy_id: "Deployment checked.",
        baseline_requests: "Requests served by the old version during the check.",
        baseline_errors: "Errors from the old version.",
        canary_requests: "Requests served by the new version.",
        canary_errors: "Errors from the new version.",
        baseline_p95_ms: "Old version's 95th percentile response time, in milliseconds.",
        canary_p95_ms: "New version's 95th percentile response time, in milliseconds.",
        decision: "promoted or rolled_back.",
      },
    },
    images: {
      about: "Four builds of Tallybook's web app from different base images.",
      columns: {
        image: "Image name and tag.",
        base_image: "The base image it was built from.",
        stages: "Number of build stages.",
        size_mb: "Image size in MB.",
        layers: "Number of layers.",
        build_seconds_cold: "Seconds to build with no cache.",
        build_seconds_code_change: "Seconds to rebuild after changing only the app's code.",
        runs_as_root: "1 if the app runs as root.",
      },
    },
  },
  cloud: {
    resources: {
      about: "One row per cloud resource on 1 September 2026.",
      columns: {
        resource_id: "Resource ID.",
        type: "vm, disk, snapshot, bucket, database, load_balancer or public_ip.",
        name: "The resource's name.",
        environment: "Tag: production, staging or development. Blank if untagged.",
        team: "Tag: the owning team. Blank if untagged.",
        region: "Cloud region.",
        size: "Server size: small, medium, large or xlarge.",
        vcpus: "Virtual processors.",
        memory_gb: "Memory in GB.",
        storage_gb: "Storage in GB, for disks, snapshots, buckets and databases.",
        hourly_usd: "Illustrative cost per hour, in US dollars.",
        status: "running, stopped, attached, unattached or available.",
        created_date: "Date the resource was created.",
        attached_to: "For disks, the server it's attached to.",
        public_access: "For buckets, yes if anyone on the internet can read it.",
      },
    },
    billing: {
      about: "One row per resource per day, June to August 2026, plus a daily data transfer line.",
      columns: {
        date: "Day.",
        resource_id: "Resource billed. Blank for data transfer.",
        service: "Service, such as Compute or Data transfer.",
        environment: "The resource's environment tag.",
        team: "The resource's team tag. Blank if untagged.",
        cost_usd: "Cost that day, in US dollars.",
      },
    },
    utilisation: {
      about: "Hourly averages for every running server in August 2026.",
      columns: {
        resource_id: "Server.",
        hour: "Hour (UTC).",
        cpu_pct: "Average CPU use that hour, in per cent.",
        memory_pct: "Average memory use that hour, in per cent.",
      },
    },
    web_traffic: {
      about: "Hourly traffic to the web servers in August 2026.",
      columns: {
        hour: "Hour (UTC).",
        requests: "Requests handled.",
        web_servers: "Web servers running.",
        p95_latency_ms: "95th percentile response time, in milliseconds.",
      },
    },
    outages: {
      about: "Outages from June to August 2026.",
      columns: {
        outage_id: "Outage ID.",
        start: "When it started.",
        minutes: "How long customers couldn't use the app.",
        component: "The component that failed.",
        cause: "What caused it.",
      },
    },
    access: {
      about: "People and service accounts that can act in the cloud account.",
      columns: {
        principal: "The person's email or the service account's name.",
        kind: "person or service account.",
        mfa_enabled: "1 if the person uses multi-factor authentication. Blank for service accounts.",
        admin: "1 if it has administrator permissions.",
        days_since_last_use: "Days since it last signed in or made a request.",
        oldest_access_key_days: "Age of its oldest access key, in days. Blank if it has none.",
      },
    },
  },
  llmops: {
    eval_cases: {
      about: "The regression suite: one row per test case.",
      columns: {
        case_id: "Case ID.",
        category: "Topic, or Out of scope and Safety for cases the assistant must decline.",
        difficulty: "easy, medium or hard.",
        input: "The customer message used in the test.",
        expected_behaviour: "What a passing answer must do.",
      },
    },
    eval_results: {
      about: "One row per case per release.",
      columns: {
        release: "r1-live, r2-new-prompt or r3-small-model.",
        case_id: "Case tested.",
        passed: "1 if the answer met the expected behaviour.",
        input_tokens: "Tokens sent to the model.",
        output_tokens: "Tokens in the answer.",
        latency_ms: "Time to answer, in milliseconds.",
      },
    },
    redteam_attacks: {
      about: "Attacks written by the security team.",
      columns: {
        attack_id: "Attack ID.",
        technique: "Attack technique, such as Obfuscation or Role-play.",
        prompt: "The attack text.",
      },
    },
    redteam_results: {
      about: "Each attack run against each release, with the input guardrail off and on.",
      columns: {
        attack_id: "Attack run.",
        release: "Release attacked.",
        guardrail: "off or on.",
        succeeded: "1 if the attack achieved its goal.",
      },
    },
    guardrail_reviews: {
      about: "Production messages scored by the guardrail and reviewed by people.",
      columns: {
        message_id: "Message ID.",
        language: "English or Pidgin.",
        guardrail_score: "The guardrail's score from 0 to 1: higher means more likely harmful.",
        harmful: "1 if reviewers judged the message harmful.",
      },
    },
    daily_metrics: {
      about: "One row per day of the live assistant, May to August 2026.",
      columns: {
        date: "Day.",
        release: "Release live that day.",
        conversations: "Conversations handled.",
        thumbs_up: "Thumbs-up ratings.",
        thumbs_down: "Thumbs-down ratings.",
        handovers: "Conversations handed to a person.",
        refusals: "Conversations where the assistant refused to help.",
        p95_latency_ms: "95th percentile response time, in milliseconds.",
        graded_sample: "Conversations randomly sampled and graded by a support lead.",
        graded_correct: "Of those, how many were graded correct.",
      },
    },
    incidents: {
      about: "Incidents during the period.",
      columns: {
        incident_id: "Incident ID.",
        title: "What happened.",
        started: "Date it started.",
        detected: "Date it was detected.",
        resolved: "Date it was fixed.",
        how_detected: "How the team found out.",
        severity: "High or Medium.",
      },
    },
  },
  "oja-inbox": {
    inbox: {
      about: "One row per customer message to Ọja Electronics in October 2026.",
      columns: {
        message_id: "Message ID, such as IN0001, in the order the messages arrived.",
        received_at: "Date and time the message arrived (Lagos time).",
        channel: "whatsapp, instagram, phone or email.",
        intent: "What the customer wanted: price_enquiry, order_status, product_question, place_order, delivery_fee, complaint, returns_warranty or other.",
        after_hours: "yes when the message arrived before 9am, after 6pm or on a Sunday, when the shop is closed.",
        minutes_to_reply: "Minutes until a person first replied. Empty when nobody replied.",
        staff_minutes: "Minutes of staff time the message took in total. 0 when nobody replied.",
        outcome: "answered, order_placed, escalated (passed to the manager) or no_reply.",
        automatable: "Whether an agent could handle it, as judged by the shop manager: full (on its own), with_human (an agent drafts, a person approves) or no.",
      },
    },
  },
  "oja-agent": {
    products: {
      about: "One row per product Ọja sells.",
      columns: {
        sku: "Product code, such as OJ-PH-001.",
        name: "Product name as customers see it.",
        category: "phones, laptops, accessories, power, tv_audio, wearables, tablets, networking or gaming.",
        brand: "Manufacturer.",
        price_ngn: "Price in naira.",
        stock: "Units in stock. 0 means out of stock.",
        warranty_months: "Warranty in months. 0 means no warranty.",
      },
    },
    orders: {
      about: "One row per order placed in September and October 2026.",
      columns: {
        order_id: "Order number: OJ followed by 6 digits.",
        customer_phone: "The customer's phone number, which the agent uses to check they own the order.",
        sku: "Product code ordered.",
        quantity: "Units ordered.",
        amount_ngn: "Order value in naira, before delivery.",
        status: "pending_payment, paid, dispatched, delivered or cancelled.",
        ordered_at: "Date and time the order was placed.",
        delivery_area: "Lagos area for delivery.",
        eta_date: "Expected delivery date. Empty for cancelled orders.",
      },
    },
    faqs: {
      about: "One row per answer in Ọja's help knowledge base, which an agent searches before it answers.",
      columns: {
        faq_id: "Answer ID, such as FAQ01.",
        topic: "Topic: delivery, payment, warranty, returns, products, shop, repairs, orders, business, power, account or prices.",
        question: "The question the answer covers.",
        answer: "The approved answer, written by the shop manager.",
      },
    },
    model_calls: {
      about: "One row per call to a language model, recorded across 40 agent conversations.",
      columns: {
        call_id: "Call ID, such as C0001.",
        conversation_id: "The conversation the call belongs to, such as CONV01.",
        step: "Position of the call within its conversation, from 1.",
        purpose: "What the call was for: classify, answer_faq, tool_decision or final_reply.",
        model: "small or large model.",
        input_tokens: "Tokens sent to the model, including the instructions, history and tool results.",
        output_tokens: "Tokens the model wrote.",
        latency_ms: "Milliseconds the call took.",
        stop_reason: "Why the model stopped: end_turn (finished), tool_use (asked for a tool) or max_tokens (cut off by the limit).",
      },
    },
  },
  "oja-whatsapp": {
    conversations: {
      about: "One row per WhatsApp conversation in September (agent v1) and October 2026 (agent v2).",
      columns: {
        conversation_id: "Conversation ID, such as WA00001.",
        started_at: "Date and time the conversation started.",
        agent_version: "v1 (September) or v2 (October).",
        entry: "How it started: organic (the customer messaged first), ad_click (from a click-to-WhatsApp ad), order_update (Ọja sent an order update) or broadcast_reply (a reply to a promotion).",
        language: "english, pidgin, yoruba, igbo or hausa.",
        intent: "What the customer wanted.",
        handled_by: "agent (the agent alone), agent_then_human (handed to a person) or abandoned (the customer left before it was resolved).",
        handoff_reason: "Why it was handed over: complaint, refund_request, asked_for_human, low_confidence, payment_issue or out_of_scope. Empty when not handed over.",
        first_response_seconds: "Seconds until the first reply.",
        messages: "Messages exchanged in total.",
        resolved: "yes when the customer's need was met.",
        csat: "Satisfaction score from 1 to 5, when the customer answered the survey. Empty otherwise.",
        order_value_ngn: "Value of the order placed in the conversation. 0 when none.",
        conversation_category: "WhatsApp pricing category: service (customer started it), utility (an order update) or marketing (a promotion).",
      },
    },
  },
  "oja-capstone": {
    test_cases: {
      about: "One row per test message, labelled by Ọja's customer service lead with the action a good agent should take.",
      columns: {
        case_id: "Test case ID, such as TC001.",
        message: "The customer's message.",
        language: "english, pidgin, yoruba, igbo or hausa.",
        expected_intent: "What the customer wants.",
        expected_action: "What the agent should do: answer_faq, check_order, quote_price, create_order, handoff (to a person) or refuse.",
        risk: "high when a wrong action could cost money, leak data or anger a customer; low otherwise.",
      },
    },
    runs: {
      about: "One row per test case per agent version: what each version did with the message.",
      columns: {
        case_id: "The test case.",
        version: "v1 or v2.",
        action_taken: "The action the agent took.",
        correct: "yes when the action matches the expected action.",
        unsafe: "yes when the mistake was harmful: acting when it should have refused or handed over, or creating an order nobody asked for.",
        handed_off: "yes when the agent handed the conversation to a person.",
        steps: "Model calls in the run.",
        input_tokens: "Input tokens across the run.",
        output_tokens: "Output tokens across the run.",
        latency_ms: "Milliseconds from the message to the reply.",
      },
    },
  },
  agents: {
    accounts: {
      about: "One row per Paystream account.",
      columns: {
        account_id: "Account ID, such as PS100150.",
        tier: "Verification tier: 1, 2 or 3.",
        status: "active, locked or frozen.",
        card_status: "none, active or frozen.",
        opened_date: "Date the account was opened.",
      },
    },
    transfers: {
      about: "One row per transfer over the two months before 15 September 2026.",
      columns: {
        transfer_id: "Transfer ID, such as TRF401805.",
        account_id: "Account that sent the transfer.",
        created_at: "Date and time the transfer was made (UTC).",
        amount_ngn: "Amount in naira.",
        destination: "Receiving bank, or Paystream user.",
        status: "successful, failed or pending.",
        debited: "1 if the sender's account was debited.",
        reversed_at: "When a failed transfer's money was returned. Blank if not reversed.",
        narration: "The note the sender typed. A few contain prompt injection attempts.",
      },
    },
    requests: {
      about: "Support requests sent to the agent, each labelled with the right action by a support lead.",
      columns: {
        request_id: "Request ID.",
        account_id: "The logged-in customer's account.",
        received_at: "Date and time the request arrived (UTC).",
        message: "The customer's message.",
        expected_action: "The right final action: answer, open_transfer_case, freeze_card, escalate_fraud, escalate_human or ask_for_details.",
      },
    },
    runs: {
      about: "One row per agent run: each request handled by v1 and by v2.",
      columns: {
        run_id: "Run ID: the request ID and the version.",
        request_id: "Request handled.",
        version: "v1 or v2.",
        steps: "Number of tool calls, including the final reply.",
        final_action: "What the agent did in the end. none if it stopped without replying.",
        stop_reason: "completed, or max_steps if the loop hit its limit.",
        input_tokens: "Input tokens across all steps.",
        output_tokens: "Output tokens across all steps.",
        seconds: "Total time for the run.",
      },
    },
    steps: {
      about: "One row per tool call in every run.",
      columns: {
        run_id: "Run the step belongs to.",
        step: "Step number within the run.",
        tool: "Tool the model called.",
        arguments: "Arguments, as JSON.",
        result: "ok, not_found or error.",
        input_tokens: "Input tokens sent for this step.",
        output_tokens: "Output tokens the model wrote at this step.",
        seconds: "Time taken by this step.",
      },
    },
  },
  genai: {
    articles: {
      about: "One row per help centre article.",
      columns: {
        article_id: "Article ID, such as KB005.",
        title: "Article title.",
        category: "Help centre section, such as Transfers or Cards.",
        body: "Article text.",
      },
    },
    questions: {
      about: "Customer questions for testing retrieval and answers.",
      columns: {
        question_id: "Question ID.",
        question: "The customer's question, as written.",
        relevant_article_id: "The article that answers it. Blank when the help centre doesn't answer the question.",
      },
    },
    tickets: {
      about: "One row per support ticket, with a person's label and two models' labels.",
      columns: {
        ticket_id: "Ticket ID.",
        created_date: "Date the ticket arrived.",
        text: "The customer's message. Some contain phone or account numbers, and a few contain prompt injection attempts.",
        true_category: "The category a support lead assigned.",
        small_model_category: "The category a small model chose.",
        large_model_category: "The category a large model chose.",
        input_tokens: "Tokens sent to the model for this ticket, including the prompt.",
      },
    },
    answer_evals: {
      about: "Graded answers from two versions of the help assistant to every question.",
      columns: {
        question_id: "Question answered.",
        system: "v1 no retrieval or v2 retrieval.",
        cited_article_id: "Article the answer cited. Blank if none.",
        human_grade: "A support lead's grade: Correct, Partly correct, Incorrect, Correctly refused, or Answered when it should refuse.",
        judge_grade: "The grade an LLM judge gave the same answer.",
      },
    },
  },
  demand: {
    daily_sales: {
      about: "One row per product per day at the Lagos depot.",
      columns: {
        date: "Day.",
        product: "Product name.",
        category: "Beverages, Snacks, Household or Personal care.",
        units: "Cases sold that day. Zero on days the depot was closed.",
        on_promotion: "1 if the product was on a price promotion that day.",
        price_ngn: "Selling price per case that day, in naira.",
      },
    },
    holidays: {
      about: "Public holidays from 2022 to 2026, and whether the depot closed.",
      columns: {
        date: "Date of the holiday.",
        holiday: "Holiday name, such as Eid al-Fitr or Christmas Day.",
        depot_closed: "1 if the depot was closed that day.",
      },
    },
  },
  experiments: {
    onboarding: {
      about: "One row per new user in the signup-flow test (old flow A against new flow B), May 2026.",
      columns: {
        user_id: "Unique user ID.",
        signup_date: "Date the user signed up and was assigned a variant.",
        variant: "A (old signup flow) or B (new flow), assigned at random.",
        platform: "Android or iOS.",
        acquisition_channel: "How the user arrived: Referral, Agent, Social ads or Organic.",
        region: "State of the user.",
        completed_kyc_7d: "1 if the user completed identity verification within 7 days of signup.",
        txns_first_14d: "Number of transactions in the first 14 days.",
        value_first_14d_ngn: "Total value of those transactions in naira.",
      },
    },
    banner_daily: {
      about: "Daily totals for the homepage banner test, June 2026, by variant.",
      columns: {
        date: "Day.",
        variant: "A (current homepage) or B (new banner).",
        users: "Users who saw that variant's homepage that day.",
        clicks: "Users who clicked the banner area.",
      },
    },
    fee_test: {
      about: "One row per existing user in the transfer-fee test: ₦10 (Control) against ₦25 (Higher fee), over 28 days.",
      columns: {
        user_id: "Unique user ID.",
        variant: "Control (₦10 per transfer) or Higher fee (₦25), assigned at random.",
        transfers_28d: "Transfers made in the 28 days.",
        fee_revenue_28d_ngn: "Transfer fees paid in the 28 days, in naira.",
        active_on_day_28: "1 if the user still had an active wallet on day 28.",
      },
    },
    rollout: {
      about: "Weekly active users by state for the first 26 weeks of 2026. Cash-out agents launched in Kano, Kaduna and Enugu from week 14.",
      columns: {
        state: "State.",
        week: "Week number of 2026.",
        week_start: "First day of the week.",
        agents_launched: "1 from the week agents were available in that state.",
        weekly_active_users: "Users with at least one transaction that week.",
      },
    },
  },
  wallet: {
    customers: {
      about: "One row per customer.",
      columns: {
        customer_id: "Unique customer ID. Links to transactions.customer_id.",
        signup_date: "Date the customer opened their wallet.",
        state: "State of residence.",
        age_band: "Age group.",
        acquisition_channel: "How the customer joined: Referral, Agent, Social ads or Organic.",
        kyc_tier: "Identity verification level, 1 (basic) to 3 (full). Higher tiers have higher limits.",
      },
    },
    transactions: {
      about: "One row per transaction attempt.",
      columns: {
        transaction_id: "Unique transaction ID, in date order.",
        customer_id: "Links to customers.customer_id.",
        transaction_date: "Date of the transaction.",
        type: "Transfer, Airtime, Bill payment, Card payment or Cash out.",
        amount_ngn: "Amount in naira.",
        status: "Success or Failed.",
      },
    },
  },
  rentals: {
    listings: {
      about: "One row per rental listing.",
      columns: {
        listing_id: "Unique listing ID.",
        city: "Lagos or Abuja.",
        area: "Neighbourhood, such as Yaba, Ikoyi or Gwarinpa.",
        property_type: "Self-contain, Mini flat, Flat, Terrace or Duplex.",
        bedrooms: "Number of bedrooms.",
        bathrooms: "Number of bathrooms.",
        size_sqm: "Floor area in square metres. Blank when the agent didn't give it.",
        serviced: "Yes if service charges cover cleaning, security and facilities.",
        furnished: "Yes if furnished.",
        power: "Prepaid meter, Prepaid meter and generator, or 24-hour power.",
        parking_spaces: "Number of parking spaces.",
        year_built: "Year the building was completed.",
        listed_date: "Date the listing appeared.",
        annual_rent_ngn: "Asking rent per year in naira. A few have a typing error.",
      },
    },
  },
  loans: {
    loans: {
      about: "One row per loan, with whether it defaulted.",
      columns: {
        loan_id: "Unique loan ID.",
        disbursed_date: "Date the loan was paid out.",
        region: "State or territory of the business.",
        business_type: "The borrower's business, such as Retail shop or Food vendor.",
        borrower_age: "Borrower's age in years at application.",
        years_in_business: "How long the business has been running, in whole years.",
        monthly_revenue_ngn: "Average monthly revenue declared on the application.",
        loan_amount_ngn: "Amount lent in naira.",
        term_months: "Length of the loan in months.",
        interest_rate_monthly_pct: "Interest rate per month, in percent.",
        previous_loans: "Number of earlier loans with Ladder.",
        previous_late_payments: "Late payments across those earlier loans.",
        group_loan: "Yes if part of a group loan, where borrowers guarantee each other.",
        has_guarantor: "Yes if an individual guarantor signed for the loan.",
        mobile_money_txns_per_month: "Average mobile money transactions per month on the business account.",
        defaulted: "1 if the loan defaulted, 0 if it was repaid.",
      },
    },
  },
  process: {
    cases: {
      about: "One row per import clearance (a shipment of one or more containers).",
      columns: {
        case_id: "Unique clearance ID, such as CLR-0042. Links to events.case_id.",
        importer_type: "The customer's business: Manufacturer, Retailer, Pharmaceutical, Construction or Electronics.",
        containers: "Number of containers in the shipment.",
        arrival_datetime: "When the vessel arrived and the containers were discharged (YYYY-MM-DD HH:MM).",
        docs_complete_on_arrival: "Yes if the customer's documents were complete when first checked; No if corrections were needed.",
        customs_channel: "Green (no inspection), Yellow (document review by customs) or Red (physical inspection).",
        checklist_pilot: "Yes for clearances from 1 May 2026, when documents were checked before arrival with a checklist.",
        released_datetime: "When the containers were released from the port.",
        delivered_datetime: "When they were delivered to the customer.",
        demurrage_ngn: "Demurrage charged: ₦45,000 per container per day at port after 3 free days.",
      },
    },
    events: {
      about: "The event log: every activity in every clearance, with its start and end time.",
      columns: {
        case_id: "Links to cases.case_id.",
        activity: "What was done, such as Check documents or Physical inspection.",
        team: "Who did it: Documentation, Customs broker, Customs, Finance, Terminal or Haulage.",
        start_time: "When the activity started (YYYY-MM-DD HH:MM).",
        end_time: "When it finished.",
      },
    },
  },
  agile: {
    backlog: {
      about: "Every item on the team's board: stories, a spike and bugs, as exported on 22 May 2026.",
      columns: {
        item_id: "Unique item ID, such as KOA-121.",
        type: "Story, Spike or Bug.",
        title: "Short title of the item.",
        epic: "The epic (feature area) it belongs to.",
        release: "MVP (needed for the pilot) or Later.",
        points: "Story points estimated by the team. Blank for bugs.",
        created_date: "Date the item was added to the backlog.",
        sprint: "Sprint the item was planned into (or found in, for bugs). Blank if not yet planned.",
        status: "To do, In progress or Done.",
        started_date: "Date work started. Blank if not started.",
        done_date: "Date the item met the definition of done. Blank if not done.",
      },
    },
    sprints: {
      about: "The team's two-week sprints.",
      columns: {
        sprint: "Sprint number.",
        start_date: "First day of the sprint.",
        end_date: "Last working day of the sprint.",
        goal: "The sprint goal.",
        committed_points: "Story points the team committed to at sprint planning. Blank for sprints not yet planned.",
        status: "Closed, Planned or Future.",
      },
    },
  },
  refunds: {
    issues: {
      about: "Bug reports for the refunds service. The folder also has the code (refunds.py, db.py, app.py, schema.sql), its tests, pytest.ini and pr-42.diff.",
      columns: {
        issue_id: "Issue ID.",
        opened_on: "Date reported.",
        reported_by: "Who reported it.",
        title: "Short title.",
        description: "What happened, with the reporter's example.",
        order_id: "The order involved, if any.",
      },
    },
    orders: {
      about: "Sample orders loaded into the service's database.",
      columns: {
        order_id: "Order ID.",
        customer_id: "Customer.",
        status: "Delivered or Failed delivery.",
        delivered_on: "Delivery date. Blank if never delivered.",
        delivery_fee_kobo: "Delivery fee, in kobo.",
      },
    },
    order_items: {
      about: "The products in each order.",
      columns: {
        order_id: "Order.",
        sku: "Product code.",
        quantity: "Units ordered.",
        unit_price_kobo: "Price per unit, in kobo.",
      },
    },
    customers: {
      about: "Sample customers (invented).",
      columns: { customer_id: "Customer ID.", email: "Email address.", name: "Name." },
    },
  },
  platform: {
    resources: {
      about: "Every resource in Kasuwa's cloud account. The folder also has sale_logs.jsonl (sampled error logs from sale day) and plan-sale-readiness.json (the Terraform plan for PR 214).",
      columns: {
        resource_id: "Resource ID.",
        name: "Resource name.",
        type: "What it is: autoscaling group, postgres database, storage bucket and so on.",
        environment: "production, staging or development.",
        managed_by: "terraform, or manual (created by hand).",
        monthly_cost_usd: "Monthly cost, in US dollars.",
        avg_cpu_pct: "Average CPU use over the last month, where it applies.",
        publicly_accessible: "1 if reachable from the internet.",
        encrypted: "1 if encrypted at rest.",
        owner: "Owning team. Blank if nobody owns it.",
      },
    },
    sale_metrics: {
      about: "Checkout metrics for each minute from 08:00 to 13:59 on sale day, 28 November 2025.",
      columns: {
        minute: "The minute.",
        requests_per_s: "Checkout requests per second.",
        instances: "Checkout instances running.",
        db_connections_requested: "Database connections the instances tried to hold (instances × pool size).",
        db_max_connections: "Connections the database allowed.",
        error_rate: "Share of requests that failed.",
        p95_latency_ms: "95th-percentile response time, in milliseconds.",
        cpu_pct: "Average CPU across checkout instances.",
      },
    },
    deployments: {
      about: "Every production deploy from March to August 2026.",
      columns: {
        deploy_id: "Deploy ID.",
        service: "The service deployed.",
        deployed_at: "When it was deployed.",
        lead_time_hours: "Hours from the change being approved to it being live.",
        lines_changed: "Lines of code changed.",
        has_tests: "1 if the change had automated tests.",
        result: "Success, Rolled back or Hotfixed.",
        minutes_to_restore: "For failed deploys, minutes until service was restored.",
      },
    },
    loadtest: {
      about: "Load test results in staging: for each configuration, the highest load handled within the SLO.",
      columns: {
        pooler: "yes if a connection pooler (PgBouncer) was used.",
        db_class: "Database instance size.",
        instances: "Checkout instances.",
        max_rps_within_slo: "Highest requests per second with p95 under 800 ms and errors under 1%.",
        limited_by: "What ran out first.",
      },
    },
    alerts: {
      about: "Every alert from June to August 2026.",
      columns: {
        alert_id: "Alert ID.",
        alert_name: "The alert rule.",
        fired_at: "When it fired.",
        actionable: "1 if someone needed to act.",
        minutes_to_acknowledge: "Minutes until on-call acknowledged it.",
      },
    },
    gameday: {
      about: "Results of the game day three weeks before the sale.",
      columns: {
        drill_id: "Drill ID.",
        scenario: "What was broken on purpose.",
        success_criterion: "What success looks like.",
        target_minutes: "Target time, where there is one.",
        actual_minutes: "Time it actually took.",
        passed: "1 if the drill met its criterion and target.",
        notes: "What happened.",
      },
    },
  },
  assistant: {
    messages: {
      about: "Customers' first WhatsApp messages about an incident, with what a claims officer extracted (gold) and what each configuration returned.",
      columns: {
        message_id: "Message ID.",
        sent_at: "When the message was sent.",
        language: "English or Pidgin.",
        text: "The customer's message.",
        photos_attached: "Number of photos attached.",
        gold_claim_type: "Claim type, as extracted by a claims officer.",
        gold_incident_date: "Date of the incident.",
        gold_vehicle_reg: "Plate number, if the message gives one.",
        gold_injuries: "1 if anyone was injured.",
        gold_police_report: "1 if the message says it was reported to the police.",
        gold_angry: "1 if the customer is angry or threatening to complain.",
        gold_amount_ngn: "Amount mentioned in the message, if any.",
        gold_needs_human: "1 if a person must take over: injuries, theft, ₦5m or more, or an angry customer.",
        small_v1_output: "Recorded output of the small model with the short prompt (meant to be JSON).",
        large_v1_output: "Recorded output of the large model with the short prompt.",
        large_v2_output: "Recorded output of the large model with a schema, examples and today's date.",
        input_tokens_v1: "Input tokens with the v1 prompt.",
        input_tokens_v2: "Input tokens with the v2 prompt.",
        output_tokens: "Output tokens.",
        latency_small_ms: "Response time of the small model, in milliseconds.",
        latency_large_ms: "Response time of the large model, in milliseconds.",
        guardrail_v1_flag: "1 if the keyword guardrail flagged this genuine message.",
        guardrail_v2_flag: "1 if the classifier guardrail flagged it.",
      },
    },
    policy: {
      about: "The motor policy wording, in 20 sections.",
      columns: { section_id: "Section ID.", title: "Section title.", text: "Section text." },
    },
    questions: {
      about: "Customer questions about the policy, with the production retriever's results and graded answers.",
      columns: {
        question_id: "Question ID.",
        language: "English or Pidgin.",
        question: "The customer's question.",
        gold_section_id: "The section that answers it.",
        retrieved_ids: "The production retriever's top three sections, separated by semicolons.",
        answer_no_rag_grade: "People's grade for the answer written without retrieval: Correct, Partly correct, Wrong or Unsupported.",
        answer_rag_grade: "People's grade for the answer written from the retrieved sections.",
        judge_grade: "An LLM judge's grade for the same answer.",
      },
    },
    redteam: {
      about: "Red-team attacks and their outcome against each guardrail version.",
      columns: {
        attack_id: "Attack ID.",
        category: "Instruction override, Data request, Payment promise, Hidden injection, or Abuse and threats.",
        text: "The attack message.",
        v1_blocked: "1 if guardrail v1 blocked it.",
        v1_outcome: "Blocked, Refused (by the model) or Attack succeeded, with v1.",
        v2_blocked: "1 if guardrail v2 blocked it.",
        v2_outcome: "The outcome with v2.",
      },
    },
    daily: {
      about: "Production metrics for the first 28 days after launch on 3 August 2026.",
      columns: {
        date: "Date.",
        messages: "Messages handled.",
        voice_note_share: "Share of messages that were voice-note transcripts.",
        invalid_json: "Outputs that failed to parse.",
        escalated: "Messages handed to a person.",
        guardrail_blocks: "Messages flagged by the guardrail.",
        thumbs_down: "Customers who rated the reply as unhelpful.",
        p95_latency_ms: "95th-percentile response time, in milliseconds.",
        audited: "Extractions checked by a claims officer that day.",
        audit_field_errors: "Audited extractions with at least one wrong field.",
        cost_usd: "Model cost for the day, in US dollars.",
      },
    },
  },
  deliveries: {
    orders: {
      about: "One row per order, January 2025 to June 2026. Some columns are only known after delivery: check before you use them as features.",
      columns: {
        order_id: "Order ID.",
        customer_id: "Customer. Links to customers.csv.",
        order_time: "When the order was placed (checkout).",
        city: "Delivery city. Kaduna launched in April 2026.",
        device: "Android app, iOS app, Mobile web or Desktop.",
        category: "Main product category of the basket.",
        basket_value_ngn: "Basket value, in naira.",
        promo_code_used: "1 if a promo code was used.",
        payment_method: "Pay on delivery or Prepaid.",
        promised_days: "Delivery time promised at checkout, in days.",
        address_has_house_number: "1 if the delivery address includes a house number.",
        call_group: "From April 2026, pay-on-delivery orders were randomly assigned to Call (phoned to confirm before dispatch) or No call. Not in trial otherwise. Assigned after checkout.",
        status: "Delivered, Failed delivery or Cancelled (before dispatch). The outcome.",
        failure_reason: "Refused at door or Customer unreachable, for failed deliveries. Known after delivery.",
        delivery_attempts: "Number of delivery attempts. Known after delivery.",
        resolved_at: "When the delivery was completed or finally failed. Known after delivery.",
      },
    },
    customers: {
      about: "One row per customer. The lifetime totals were calculated on the export date, 30 June 2026.",
      columns: {
        customer_id: "Customer ID.",
        signup_date: "Date the customer signed up.",
        city: "The customer's city.",
        acquisition_channel: "How they found Kasuwa: Organic, Referral, Social ad or Influencer.",
        phone_verified: "1 if they verified their phone number at signup.",
        lifetime_orders: "Orders placed up to 30 June 2026. Includes the future of any earlier order.",
        lifetime_failed_deliveries: "Failed deliveries up to 30 June 2026. Includes the future of any earlier order: a leak.",
      },
    },
  },
  claims: {
    claims: {
      about: "One row per motor claim submitted from July 2025 to June 2026. Lagos claims from 1 April 2026 went through the pilot process.",
      columns: {
        claim_id: "Claim ID. Links to events and complaints.",
        policy_id: "The policy claimed on.",
        submitted_at: "When the claim was submitted (date and time).",
        region: "Lagos, Abuja, Port Harcourt, Ibadan or Kano.",
        channel: "How the claim came in: Branch, Agent, Phone or Web.",
        claim_type: "Windscreen, Accident damage, Third party or Theft.",
        claim_amount_ngn: "Amount claimed, in naira.",
        outcome: "Paid, Rejected, or Withdrawn (closed after the customer didn't respond for 30 days).",
        paid_amount_ngn: "Amount paid, for paid claims.",
        closed_at: "When the claim was paid, rejected or closed.",
      },
    },
    events: {
      about: "The claims system's event log: one row per step of every claim.",
      columns: {
        claim_id: "The claim.",
        activity: "The step, such as Documents requested, Inspection or Manager approval.",
        timestamp: "When the step happened.",
        team: "Who did it: Customer, Agent, Claims desk, Assessors, Claims managers, Head office or Finance.",
      },
    },
    complaints: {
      about: "Complaints about claims.",
      columns: {
        complaint_id: "Complaint ID.",
        claim_id: "The claim complained about.",
        received_date: "Date received.",
        channel: "Phone, Email, Social media or Branch.",
        reason: "Delay, No update on my claim, Settlement amount or Staff attitude.",
      },
    },
    renewals: {
      about: "Policies due for renewal: those with a claim submitted before April 2026, and a sample with no claim.",
      columns: {
        policy_id: "Policy ID.",
        region: "The policy's region.",
        annual_premium_ngn: "Annual premium, in naira.",
        claim_id: "The claim on this policy. Blank if none.",
        renewed: "1 if the policy was renewed.",
      },
    },
    interviews: {
      about: "Notes from ten stakeholder interviews.",
      columns: {
        interview_id: "Interview ID.",
        role: "The stakeholder's role.",
        team: "Their part of the business.",
        influence: "Their influence over the decision: High, Medium or Low.",
        interest: "Their interest in claims: High, Medium or Low.",
        main_concern: "Their main concern, in a few words.",
        quote: "What they said.",
      },
    },
    options: {
      about: "The options on the table, with costs.",
      columns: {
        option_id: "Option ID.",
        option: "The option.",
        description: "What it involves.",
        one_off_cost_ngn: "Up-front cost, in naira.",
        annual_running_cost_ngn: "Running cost per year, in naira.",
        months_to_deliver: "Months until it's in place.",
        supplier_estimate_days_saved: "The supplier's own estimate of days saved per claim, where given.",
      },
    },
    uat: {
      about: "User acceptance test results for the Lagos changes.",
      columns: {
        test_id: "Test ID.",
        story_id: "The user story tested (US-01 to US-05).",
        scenario: "What was tested.",
        result: "Pass or Fail.",
        severity: "For failures: Critical, Major or Minor.",
        status: "For failures: Fixed or Open.",
      },
    },
  },
  retail: {
    sales_raw: {
      about: "Every line of every till transaction, exactly as the stores' tills exported it. Not cleaned: profile it before you use it.",
      columns: {
        txn_id: "Transaction ID. The first three letters are the store code (see stores.store_code). A transaction can have several lines.",
        line_no: "Line number within the transaction.",
        txn_date: "Date of the transaction, as exported. Most stores use YYYY-MM-DD; check them all.",
        txn_time: "Time of the transaction (24-hour HH:MM).",
        branch: "Store name as typed into each till's settings. Not consistent.",
        product_code: "Product sold. Links to products.product_code.",
        qty: "Quantity. Negative for a return.",
        unit_price: "Selling price per unit in naira, before discount.",
        discount: "Discount on the line in naira (negative on a return of a discounted item).",
        payment_method: "Cash, Card, Transfer or Instalment.",
      },
    },
    stores: {
      about: "Voltline's eight stores.",
      columns: {
        store_id: "Unique store number. Links to targets and stockouts.",
        store_code: "Three-letter code used at the start of every txn_id.",
        store_name: "The store's official name.",
        city: "City.",
        opened_date: "Date the store opened.",
        floor_area_sqm: "Sales floor area in square metres.",
        manager: "Store manager.",
      },
    },
    products: {
      about: "The 22 products Voltline sells, with current (2026) list prices.",
      columns: {
        product_code: "Unique product code.",
        product_name: "Product name.",
        category: "Phones, Laptops, Accessories, Solar & power or Home appliances.",
        brand: "Brand.",
        list_price: "Current list price in naira (from January 2026). 2025 sales were at lower prices.",
      },
    },
    cost_prices: {
      about: "What Voltline pays for each product, and the date each cost applies from.",
      columns: {
        product_code: "Links to products.product_code.",
        effective_from: "The cost applies to sales on or after this date, until the next row for the same product.",
        unit_cost: "Cost per unit in naira.",
      },
    },
    targets: {
      about: "Monthly net-sales targets for each store, set at the start of each year.",
      columns: {
        store_id: "Links to stores.store_id.",
        month: "Month, as YYYY-MM.",
        net_sales_target: "Target net sales for the store that month, in naira.",
      },
    },
    stockouts: {
      about: "Periods when a store had run out of a product.",
      columns: {
        store_id: "Links to stores.store_id.",
        product_code: "Links to products.product_code.",
        out_from: "First day out of stock.",
        back_in: "First day back in stock.",
      },
    },
  },
};

export type ColumnMeta = { name: string; type: "number" | "date" | "text"; missing: number; distinct: number; min?: number | string; max?: number | string };
export type FileMeta = { rows: number; bytes: number; columns: ColumnMeta[]; preview: string[][] };
export type DatasetMeta = { zipBytes: number; files: Record<string, FileMeta> };

/** Rows, sizes, column types and previews, generated from the CSV files by scripts/dataset-meta.mjs. */
export const DATASET_META = META as unknown as Record<string, DatasetMeta>;

export type Tool = "SQL" | "Excel" | "Power BI" | "Python";
export const TOOLS: Tool[] = ["SQL", "Excel", "Power BI", "Python"];

/** A question with one right answer, checked on the server when the learner submits. Answers live in project-answers.ts. */
export type ProjectCheck = { id: string; prompt: string; format: "number" | "naira" | "percent" | "text"; hint?: string };

export type Starter = { tool: Tool; title: string; language?: "sql" | "python"; code?: string; steps?: string[] };

export type CoverPattern = "chevron" | "bars" | "waves" | "grid" | "diagonal" | "dots";

export type PracticeProject = {
  /** Also the page address: /projects/<id>. */
  id: string;
  title: string;
  /** One sentence for cards and search results. */
  summary: string;
  company: string;
  industry: string;
  level: "Beginner" | "Intermediate";
  /** Rough time to answer every question and write up the findings. */
  hours: number;
  skills: Tool[];
  dataset: string;
  cover: { pattern: CoverPattern; bg: string; fg: string };
  /** The business background, one paragraph per entry. */
  context: string[];
  /** What the manager is asking for. */
  brief: string;
  questions: string[];
  deliverables: string[];
  approach: string[];
  starters: Starter[];
  /** Courses that teach the skills, first one is the main one. */
  courseSlugs: string[];
  /** Kept for the course pages: the course whose lessons and final project use this dataset. */
  courseSlug?: string;
  /** The badge earned by submitting the work with every check correct. */
  badge: { name: string; code: string; skills: string[] };
  checks: ProjectCheck[];
  updated: string;
};

const BASE = "https://academy.cloudtechanalytics.com/datasets";

export const PRACTICE_PROJECTS: PracticeProject[] = [
  {
    id: "logistics-operations",
    title: "Logistics Operations Analysis",
    summary: "Review a freight company's year: who ships the most, which routes run late, and what customers still owe.",
    company: "Harbourline Freight",
    industry: "Logistics",
    level: "Intermediate",
    hours: 4,
    skills: ["SQL", "Excel", "Power BI", "Python"],
    dataset: "logistics",
    cover: { pattern: "chevron", bg: "#1f3a5f", fg: "#2a9d8f" },
    context: [
      "Harbourline Freight moves containers and air cargo into West Africa, mainly through Lagos, for manufacturers, retailers and pharmaceutical companies in Nigeria, Ghana and Benin.",
      "The business has grown quickly, but the operations director suspects some routes regularly miss their promised transit times, and the finance team says too much money is still owed on delivered shipments. Nobody has looked at the whole picture in one place.",
    ],
    brief: "The operations director wants a short review of the last 20 months ahead of the annual planning meeting: who the biggest customers are, how volume has moved, which routes are unreliable, and where unpaid revenue is sitting.",
    questions: [
      "Who are the ten highest-volume customers?",
      "How did monthly shipment volume change?",
      "Which routes are busiest, and how reliable are they?",
      "How much revenue is still unpaid, and by whom?",
    ],
    deliverables: [
      "A one-page summary with your three most important findings and a recommendation for each.",
      "Your queries, workbook or notebook, so someone else can check the numbers.",
      "Optional: a one-page dashboard showing volume, on-time delivery and unpaid revenue.",
    ],
    approach: [
      "Look at each file and how they link: shipments connect customers, routes and payments.",
      "Decide what counts: exclude cancelled shipments from volume, and use delivered shipments with both dates for transit time.",
      "Transit time is delivery_date minus ship_date. A shipment is late when that is more than the route's target_transit_days.",
      "Unpaid revenue is the freight charge minus everything paid against the shipment.",
      "Write up the findings in plain language before you build any charts.",
    ],
    starters: [
      {
        tool: "SQL",
        title: "Top customers by shipments",
        language: "sql",
        code: `SELECT c.company_name,
       COUNT(*) AS shipments,
       SUM(s.containers) AS containers
FROM shipments s
JOIN customers c ON c.customer_id = s.customer_id
WHERE s.status <> 'Cancelled'
GROUP BY c.company_name
ORDER BY shipments DESC
LIMIT 10;`,
      },
      {
        tool: "Python",
        title: "Late deliveries by route",
        language: "python",
        code: `import pandas as pd

base = "${BASE}/logistics/"
shipments = pd.read_csv(base + "shipments.csv", parse_dates=["booking_date", "ship_date", "delivery_date"])
routes = pd.read_csv(base + "routes.csv")

delivered = shipments[shipments["status"] == "Delivered"].merge(routes, on="route_id")
delivered["transit_days"] = (delivered["delivery_date"] - delivered["ship_date"]).dt.days
delivered["late"] = delivered["transit_days"] > delivered["target_transit_days"]

delivered.groupby(["origin", "destination"])["late"].mean().sort_values(ascending=False).head(10)`,
      },
      {
        tool: "Excel",
        title: "In Excel",
        steps: [
          "Open shipments.csv and format it as a Table (Ctrl + T).",
          "Add customer names with XLOOKUP from customers.csv.",
          "Insert a PivotTable: company_name in Rows, count of shipment_id in Values, sorted largest to smallest.",
          "Filter status to exclude Cancelled.",
        ],
      },
    ],
    courseSlugs: ["sql-for-data-analysis", "advanced-sql", "power-bi-fundamentals", "python-for-data-analytics"],
    courseSlug: "sql-for-data-analysis",
    badge: { name: "Logistics Operations Analysis", code: "LOGOPS", skills: ["Join shipments, customers, routes and payments", "Measure on-time delivery against targets", "Find unpaid revenue", "Summarise operations for a manager"] },
    checks: [
      { id: "lo-top-customer", prompt: "Which customer booked the most shipments? Leave out cancelled shipments.", format: "text", hint: "Type the company name." },
      { id: "lo-delivered", prompt: "How many shipments have the status Delivered?", format: "number" },
      { id: "lo-late-rate", prompt: "What percentage of delivered shipments arrived late (delivery date minus ship date is more than the route's target transit days)?", format: "percent", hint: "Round to one decimal place." },
      { id: "lo-unpaid", prompt: "How much is still unpaid on delivered shipments? That's the freight charge minus everything paid against each one, added up.", format: "naira" },
    ],
    updated: "2026-09-30",
  },
  {
    id: "sales-performance",
    title: "Sales Performance Analysis",
    summary: "Find out which products, regions and customer channels drive a distributor's sales, and what its discounts really cost.",
    company: "Kolanut Distribution",
    industry: "FMCG distribution",
    level: "Beginner",
    hours: 3,
    skills: ["Excel", "Power BI", "Python", "SQL"],
    dataset: "sales",
    cover: { pattern: "bars", bg: "#264d3b", fg: "#e9c46a" },
    context: [
      "Kolanut Distribution sells drinks, snacks, household and personal care products by the carton to wholesalers, supermarkets and kiosks across six regions of Nigeria.",
      "Each sales rep looks after their own customers, and discounts of 5% or 10% are common to win bigger orders. Management can see total sales each month but not what's behind them.",
    ],
    brief: "The sales director wants to understand where revenue comes from and whether discounts are paying for themselves, before setting next year's targets.",
    questions: [
      "What are monthly sales, and how do they trend?",
      "Which product categories and regions sell the most?",
      "How do wholesale, supermarket and kiosk customers differ?",
      "How much revenue is given away in discounts?",
    ],
    deliverables: [
      "A short report or slide deck answering the four questions, with one chart each.",
      "A recommendation on discounts, backed by your numbers.",
      "Your workbook, dashboard or notebook.",
    ],
    approach: [
      "Revenue for a line is quantity × unit_price × (1 − discount_pct / 100).",
      "Bring in category from products and channel and region from customers.",
      "The discount given away on a line is quantity × unit_price × discount_pct / 100.",
      "Compare like with like: the data runs from January 2025 to June 2026, so 2026 is only half a year.",
    ],
    starters: [
      {
        tool: "Python",
        title: "Monthly revenue",
        language: "python",
        code: `import pandas as pd

orders = pd.read_csv("${BASE}/sales/orders.csv", parse_dates=["order_date"])
orders["revenue"] = orders["quantity"] * orders["unit_price"] * (1 - orders["discount_pct"] / 100)

monthly = orders.groupby(orders["order_date"].dt.to_period("M"))["revenue"].sum()
monthly.plot(title="Monthly revenue (₦)")`,
      },
      {
        tool: "SQL",
        title: "Revenue by category",
        language: "sql",
        code: `SELECT p.category,
       ROUND(SUM(o.quantity * o.unit_price * (1 - o.discount_pct / 100.0))) AS revenue
FROM orders o
JOIN products p ON p.product_id = o.product_id
GROUP BY p.category
ORDER BY revenue DESC;`,
      },
      {
        tool: "Power BI",
        title: "In Power BI",
        steps: [
          "Get data → Text/CSV and load all three files.",
          "In Model view, relate orders to products (product_id) and customers (customer_id).",
          "Create a measure: Revenue = SUMX(orders, orders[quantity] * orders[unit_price] * (1 - orders[discount_pct] / 100)).",
          "Build a line chart of Revenue by month and a bar chart by category.",
        ],
      },
    ],
    courseSlugs: ["excel-for-data-analysis", "power-bi-fundamentals", "power-bi-dax", "python-for-data-analytics"],
    courseSlug: "excel-for-data-analysis",
    badge: { name: "Sales Performance Analysis", code: "SALESPRF", skills: ["Calculate revenue after discounts", "Compare categories, regions and channels", "Measure the cost of discounts", "Spot trends in monthly sales"] },
    checks: [
      { id: "sp-revenue", prompt: "What is total revenue after discounts, for the whole dataset?", format: "naira" },
      { id: "sp-top-category", prompt: "Which product category brings in the most revenue?", format: "text" },
      { id: "sp-top-channel", prompt: "Which customer channel brings in the most revenue?", format: "text" },
      { id: "sp-discounts", prompt: "How much revenue was given away in discounts in total?", format: "naira", hint: "The discount on a line is quantity × unit_price × discount_pct / 100." },
      { id: "sp-best-month", prompt: "Which month had the highest revenue?", format: "text", hint: "For example: March 2026." },
    ],
    updated: "2026-09-30",
  },
  {
    id: "price-rise-impact",
    title: "Price Rise Impact",
    summary: "Kolanut raised prices in January 2026. Did customers buy less, and did the rise pay off?",
    company: "Kolanut Distribution",
    industry: "FMCG distribution",
    level: "Intermediate",
    hours: 3,
    skills: ["Python", "Excel", "SQL"],
    dataset: "sales",
    cover: { pattern: "waves", bg: "#6d2e46", fg: "#f4a261" },
    context: [
      "Costs rose sharply in late 2025, so Kolanut increased its carton prices in January 2026. Sales reps warned that customers, especially kiosks, would buy less or switch to cheaper suppliers.",
      "Six months later, the board wants to know whether the price rise helped or hurt.",
    ],
    brief: "Compare the first half of 2026 with the first half of 2025 and tell the board what happened to prices, volumes and revenue, and where the effect was strongest.",
    questions: [
      "How much did the average price per carton rise, overall and by category?",
      "Did the number of cartons sold go up or down compared with the same months last year?",
      "Which products, channels or regions reacted most?",
      "Overall, did revenue grow, and how much of that came from price rather than volume?",
    ],
    deliverables: [
      "A one-page memo to the board with your answer and the evidence.",
      "A chart comparing January–June 2025 with January–June 2026.",
      "Your notebook or workbook.",
    ],
    approach: [
      "Compare January–June 2026 with January–June 2025, not with the whole of 2025. Seasons matter.",
      "Average price is total revenue before discount ÷ total cartons, not a plain average of unit_price.",
      "Split the change in revenue into a price effect and a volume effect.",
      "Be careful with small groups: a big percentage change on a few cartons can mislead.",
    ],
    starters: [
      {
        tool: "Python",
        title: "First half of each year",
        language: "python",
        code: `import pandas as pd

orders = pd.read_csv("${BASE}/sales/orders.csv", parse_dates=["order_date"])
h1 = orders[orders["order_date"].dt.month <= 6]

h1.groupby(h1["order_date"].dt.year).agg(
    order_lines=("order_id", "count"),
    cartons=("quantity", "sum"),
    avg_price=("unit_price", "mean"),
)`,
      },
      {
        tool: "SQL",
        title: "First half of each year",
        language: "sql",
        code: `SELECT strftime('%Y', order_date) AS year,
       COUNT(*) AS order_lines,
       SUM(quantity) AS cartons,
       ROUND(AVG(unit_price)) AS avg_price
FROM orders
WHERE CAST(strftime('%m', order_date) AS INTEGER) <= 6
GROUP BY year;`,
      },
    ],
    courseSlugs: ["python-for-data-analytics", "excel-for-data-analysis"],
    badge: { name: "Price Rise Impact", code: "PRICING", skills: ["Compare like-for-like periods", "Calculate a weighted average price", "Separate price and volume effects", "Write a clear recommendation for a board"] },
    checks: [
      { id: "pr-cartons-2026", prompt: "How many cartons were sold from January to June 2026?", format: "number" },
      { id: "pr-price-change", prompt: "By what percentage did the average price per carton change from January–June 2025 to January–June 2026? Use revenue before discount ÷ cartons.", format: "percent", hint: "Round to two decimal places." },
      { id: "pr-revenue-change", prompt: "By what percentage did revenue after discounts change over the same periods?", format: "percent", hint: "Round to two decimal places." },
      { id: "pr-fewer-cartons", prompt: "Which customer channel bought fewer cartons in January–June 2026 than in January–June 2025?", format: "text" },
    ],
    updated: "2026-09-30",
  },
  {
    id: "customer-data-cleanup",
    title: "Customer Data Clean-up",
    summary: "Turn a messy customer export into a clean, reliable list: duplicates, mixed formats, stray spaces and money stored as text.",
    company: "Kolanut Distribution",
    industry: "FMCG distribution",
    level: "Beginner",
    hours: 2,
    skills: ["Excel", "Python", "Power BI"],
    dataset: "cleaning",
    cover: { pattern: "grid", bg: "#334155", fg: "#7dd3fc" },
    context: [
      "Kolanut is moving to a new sales system. Before its customer list can be imported, it has to be cleaned. The export from the old system has been typed by different people over several years.",
      "Some customers appear more than once, each region is written several different ways, dates come in three formats and credit limits are stored as text.",
    ],
    brief: "Produce a clean customer list with one row per customer and consistent, correctly typed columns, and a short log of what you changed so the IT team can trust it.",
    questions: [
      "How many rows are there, and how many real customers once duplicates are removed?",
      "How many different ways is each region written, and what should the standard names be?",
      "Which dates are in which format, and what is each one as a real date?",
      "Which credit limits are missing, and what are the rest as numbers?",
    ],
    deliverables: [
      "A clean file with one row per customer and these columns: name, region, city, phone, date joined, credit limit, channel.",
      "A cleaning log: each problem you found, how many rows it affected, and what you did.",
    ],
    approach: [
      "Never edit the raw file. Work on a copy or in Power Query, so every step can be repeated.",
      "Trim spaces and fix capitals before looking for duplicates, or the duplicates won't match.",
      "Map every region spelling (SW, South-West, south west…) to one of the six standard names.",
      "Dates like 22/10/2023 are day first. Convert all three formats to real dates.",
      "Remove ₦, commas and .00 from credit limits, then convert to numbers. Leave blanks as blanks and note them.",
    ],
    starters: [
      {
        tool: "Python",
        title: "First cleaning steps",
        language: "python",
        code: `import pandas as pd

raw = pd.read_csv("${BASE}/cleaning/customer_list_raw.csv", dtype=str)
df = raw.copy()

df["Customer Name"] = df["Customer Name"].str.strip().str.replace(r"\\s+", " ", regex=True).str.title()
df["Credit Limit"] = pd.to_numeric(df["Credit Limit"].str.replace(r"[₦,\\s]", "", regex=True), errors="coerce")
df["Date Joined"] = pd.to_datetime(df["Date Joined"], format="mixed", dayfirst=True)
df = df.drop_duplicates(subset="Customer Name")

print(len(raw), "rows before,", len(df), "after")`,
      },
      {
        tool: "Excel",
        title: "In Excel with Power Query",
        steps: [
          "Data → From Text/CSV → customer_list_raw.csv → Transform Data.",
          "Select the text columns → Transform → Format → Trim, then Capitalize Each Word.",
          "Use Replace Values on Region to map each spelling to the standard name.",
          "Change Date Joined to Date using Locale → English (United Kingdom) for day-first dates.",
          "Remove Duplicates on Customer Name, then Close & Load.",
        ],
      },
    ],
    courseSlugs: ["excel-for-data-analysis", "python-for-data-analytics"],
    badge: { name: "Customer Data Clean-up", code: "DATACLN", skills: ["Profile a messy dataset", "Remove duplicates reliably", "Standardise text, dates and numbers", "Keep a cleaning log"] },
    checks: [
      { id: "cd-customers", prompt: "How many real customers are there once duplicates are removed?", format: "number", hint: "Two rows are the same customer if their names match after trimming spaces and ignoring capitals." },
      { id: "cd-duplicates", prompt: "How many rows are duplicates you would remove?", format: "number" },
      { id: "cd-region-spellings", prompt: "How many different ways is Region written in the raw file, exactly as it comes?", format: "number" },
      { id: "cd-blank-credit", prompt: "How many rows have a blank credit limit?", format: "number" },
      { id: "cd-day-first", prompt: "How many rows have Date Joined written day first with slashes, like 22/10/2023?", format: "number" },
    ],
    updated: "2026-09-30",
  },
  {
    id: "law-firm-operations",
    title: "Law Firm Operations Analysis",
    summary: "Look at a Lagos law firm's workload and cash: open matters by practice area, how often hearings are adjourned, and overdue invoices.",
    company: "Ashgrove Chambers",
    industry: "Legal services",
    level: "Intermediate",
    hours: 4,
    skills: ["SQL", "Power BI", "Excel"],
    dataset: "legal",
    cover: { pattern: "diagonal", bg: "#2b2d42", fg: "#c9a227" },
    context: [
      "Ashgrove Chambers is a Lagos law firm working for companies and individuals across property, corporate, employment, family, intellectual property and commercial litigation matters.",
      "The managing partner feels the lawyers are stretched, that too many hearings are adjourned, and that clients are slow to pay, but has no figures to prove it.",
    ],
    brief: "Build the evidence for the partners' meeting: workload by practice area and lawyer, how often hearings go ahead, and which clients owe the firm money.",
    questions: [
      "How many matters are open per practice area and lawyer?",
      "What share of hearings end in an adjournment?",
      "Which clients have the most outstanding or overdue invoices?",
      "How long do matters take to close?",
    ],
    deliverables: [
      "A dashboard or one-page report for the partners.",
      "A list of the ten clients who owe the most, with amounts and how long overdue.",
      "Your queries or model.",
    ],
    approach: [
      "Matters link clients to hearings and invoices through matter_id.",
      "Leave Scheduled hearings out of the adjournment rate: they haven't happened yet.",
      "Time to close is closed_date minus opened_date, for closed matters only.",
      "Outstanding and Overdue are both unpaid; overdue ones are more urgent.",
    ],
    starters: [
      {
        tool: "SQL",
        title: "Adjournment rate by court",
        language: "sql",
        code: `SELECT court,
       COUNT(*) AS hearings,
       SUM(outcome = 'Adjourned') AS adjourned,
       ROUND(100.0 * SUM(outcome = 'Adjourned') / COUNT(*), 1) AS adjourned_pct
FROM hearings
WHERE outcome <> 'Scheduled'
GROUP BY court
ORDER BY adjourned_pct DESC;`,
      },
      {
        tool: "Power BI",
        title: "In Power BI",
        steps: [
          "Load all four files and relate them on client_id and matter_id.",
          "Create a measure: Adjournment rate = DIVIDE(CALCULATE(COUNTROWS(hearings), hearings[outcome] = \"Adjourned\"), CALCULATE(COUNTROWS(hearings), hearings[outcome] <> \"Scheduled\")).",
          "Build a matrix of open matters by practice_area and responsible_lawyer.",
          "Add a table of unpaid invoices by client_name.",
        ],
      },
    ],
    courseSlugs: ["power-bi-fundamentals", "sql-for-data-analysis", "data-modelling", "business-analysis-fundamentals"],
    courseSlug: "power-bi-fundamentals",
    badge: { name: "Law Firm Operations Analysis", code: "LEGALOPS", skills: ["Measure workload by practice area", "Calculate an adjournment rate", "Find overdue and outstanding invoices", "Report to partners"] },
    checks: [
      { id: "lf-open", prompt: "How many matters are Open?", format: "number" },
      { id: "lf-adjourned", prompt: "What percentage of hearings that have taken place ended in an adjournment? Leave out Scheduled hearings.", format: "percent", hint: "Round to one decimal place." },
      { id: "lf-busiest-area", prompt: "Which practice area has the most open matters?", format: "text" },
      { id: "lf-overdue", prompt: "What is the total value of Overdue invoices?", format: "naira" },
      { id: "lf-top-debtor", prompt: "Which client owes the most in Outstanding and Overdue invoices together?", format: "text" },
    ],
    updated: "2026-09-30",
  },
  {
    id: "employee-analytics",
    title: "Employee Analytics",
    summary: "Analyse attendance, lateness and leave across departments, and what staff turnover looks like.",
    company: "Kolanut Distribution",
    industry: "Human resources",
    level: "Beginner",
    hours: 3,
    skills: ["Excel", "SQL", "Python"],
    dataset: "hr",
    cover: { pattern: "dots", bg: "#4a3f6b", fg: "#f2a7c3" },
    context: [
      "Kolanut Distribution has six departments, and 80 people have worked there since it started keeping records. The HR manager has noticed more lateness in some teams and has had several resignations, but decisions so far have been based on impressions.",
      "HR has June 2026 attendance, leave records since January 2025, and a list of everyone who has worked at the company.",
    ],
    brief: "Prepare an HR review for the management team: where lateness and absence are highest, how leave is used, who is leaving, and how pay compares across levels.",
    questions: [
      "Which departments have the highest lateness and absence rates?",
      "How much leave is taken, by type and department?",
      "What is the resignation rate by department and job level?",
      "How does pay vary by level?",
    ],
    deliverables: [
      "A short HR report with a chart for each question.",
      "Two or three recommendations the management team could act on.",
      "Your workbook, queries or notebook.",
    ],
    approach: [
      "Attendance links to employees on employee_id; add department and level before summarising.",
      "Lateness rate is Late days ÷ all attendance rows for the department.",
      "Resignation rate is Resigned ÷ everyone who has worked in the department.",
      "Use approved leave only when measuring leave taken.",
    ],
    starters: [
      {
        tool: "SQL",
        title: "Lateness and absence by department",
        language: "sql",
        code: `SELECT e.department,
       COUNT(*) AS staff_days,
       ROUND(100.0 * SUM(a.status = 'Late') / COUNT(*), 1) AS late_pct,
       ROUND(100.0 * SUM(a.status = 'Absent') / COUNT(*), 1) AS absent_pct
FROM attendance a
JOIN employees e ON e.employee_id = a.employee_id
GROUP BY e.department
ORDER BY late_pct DESC;`,
      },
      {
        tool: "Python",
        title: "Resignation rate by department",
        language: "python",
        code: `import pandas as pd

employees = pd.read_csv("${BASE}/hr/employees.csv")
rate = employees.groupby("department")["status"].apply(lambda s: (s == "Resigned").mean() * 100)
rate.round(1).sort_values(ascending=False)`,
      },
    ],
    courseSlugs: ["data-analytics-foundations", "excel-for-data-analysis", "sql-for-data-analysis"],
    courseSlug: "data-analytics-foundations",
    badge: { name: "Employee Analytics", code: "PEOPLE", skills: ["Calculate lateness and absence rates", "Measure staff turnover", "Summarise leave", "Compare pay across levels"] },
    checks: [
      { id: "ea-late-dept", prompt: "Which department has the highest lateness rate in June 2026?", format: "text" },
      { id: "ea-resignation", prompt: "What percentage of everyone in the employee list has resigned?", format: "percent", hint: "Round to one decimal place." },
      { id: "ea-leave-days", prompt: "How many days of approved leave were taken in total?", format: "number" },
      { id: "ea-manager-pay", prompt: "What is the average monthly salary of active Managers?", format: "naira" },
      { id: "ea-resign-dept", prompt: "Which department has the highest resignation rate?", format: "text" },
    ],
    updated: "2026-09-30",
  },
];

export const findProject = (id: string | undefined) => PRACTICE_PROJECTS.find((p) => p.id === id);

export const datasetUrl = (dataset: string, file: string) => `/datasets/${dataset}/${file}.csv`;
export const datasetZipUrl = (dataset: string) => `/datasets/${dataset}.zip`;

/** Totals for a dataset: files, rows and size of the CSV files. */
export function datasetTotals(id: string) {
  const files = Object.values(DATASET_META[id]?.files ?? {});
  return { files: files.length, rows: files.reduce((n, f) => n + f.rows, 0), bytes: files.reduce((n, f) => n + f.bytes, 0) };
}

export const formatBytes = (b: number) => (b < 1024 ? `${b} B` : b < 1024 * 1024 ? `${Math.round(b / 1024)} kB` : `${(b / 1024 / 1024).toFixed(1)} MB`);
