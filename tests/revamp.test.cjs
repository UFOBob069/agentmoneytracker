const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

// Load the real TypeScript handlers with in-memory service boundaries. No keys or network are used.
function load(file, dependencies = {}) {
  const filename = path.resolve(__dirname, "..", file);
  const js = ts.transpileModule(readFileSync(filename, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  const result = {};
  const localRequire = (id) => {
    if (id in dependencies) return dependencies[id];
    if (id.startsWith(".")) throw Error("Missing fixture: " + id);
    return require(id);
  };
  new Function("exports", "require", js)(result, localRequire);
  return result;
}
const ledger = load("src/lib/ledger.ts");
const { percentageClosing } = load("src/lib/commission.ts");
const offer = load("src/lib/offer.ts");
test("statement and cap-crossing example match to the cent", () => {
  const deal = {
    price: 400000,
    percent: 3,
    split: 20,
    cap: Infinity,
    fees: 300,
    reserve: 25,
  };
  assert.equal(percentageClosing(deal).takeHome, 6975);
  assert.equal(percentageClosing({ ...deal, cap: 800 }).takeHome, 8175);
  assert.equal(percentageClosing({ ...deal, cap: 0 }).brokerage, 0);
  assert.equal(
    percentageClosing({ ...deal, royalty: 6, royaltyCap: 200 }).royaltyUsed,
    200,
  );
});
test("mileage effective dates, unknown year and Central midnight", () => {
  assert.equal(ledger.mileageRate("2024-05-01"), 0.67);
  assert.equal(ledger.mileageRate("2026-06-30"), 0.725);
  assert.equal(ledger.mileageRate("2026-07-01"), 0.76);
  assert.equal(ledger.mileageRate("2027-01-01"), undefined);
  assert.equal(
    ledger.localDay(new Date("2026-11-30T01:00:00Z"), "America/Chicago"),
    "2026-11-29",
  );
});
test("ledger export retains headers, mileage columns and quoted notes", () => {
  const columns = [
    ["notes", "Notes"],
    ["miles", "Miles"],
  ];
  assert.equal(ledger.csvText([], columns), '"Notes","Miles"');
  assert.equal(
    ledger.csvText([{ notes: 'Flyer, "A"' }, { miles: 100 }], columns),
    '"Notes","Miles"\r\n"Flyer, ""A""",""\r\n"","100"',
  );
});
test("cash plan counts due dates including end-of-month recurrence", () => {
  const { billsDue } = load("src/components/CashPlan.tsx", {
    "firebase/firestore": {},
    "../firebase": {},
    "../lib/ledger": ledger,
  });
  const bill = { amount: "40", due: "2026-01-31", monthly: true };
  assert.equal(billsDue(bill, "2026-02-01", "2026-03-30"), 40);
  assert.equal(billsDue(bill, "2026-02-01", "2026-03-31"), 80);
  assert.equal(
    billsDue({ ...bill, monthly: false }, "2026-02-01", "2026-04-30"),
    0,
  );
});
function fixture() {
  const docs = new Map(),
    sessions = new Map();
  let customerCount = 0;
  const doc = (key) => ({
    key,
    get: async () => ({
      exists: docs.has(key),
      get: (k) => docs.get(key)?.[k],
    }),
    set: async (data, options) =>
      docs.set(key, { ...(options?.merge ? docs.get(key) : {}), ...data }),
  });
  const db = {
    collection: (name) => ({ doc: (id) => doc(name + "/" + id) }),
    runTransaction: async (callback) =>
      callback({
        get: (r) => r.get(),
        set: (r, data, options) => r.set(data, options),
        update: (r, data) => r.set(data, { merge: true }),
      }),
  };
  const stripe = {
    customers: {
      retrieve: async () => ({ metadata: { userId: "user1" } }),
      create: async () => ({ id: "customer" + ++customerCount }),
    },
    subscriptions: {
      list: async () => ({ data: [] }),
      retrieve: async () => ({
        metadata: { userId: "user1", visitor: "visit1" },
        created: 100,
        customer: "customer1",
        status: "active",
        items: {
          data: [
            {
              price: { recurring: { interval: "year" } },
              current_period_end: 200,
            },
          ],
        },
      }),
    },
    checkout: {
      sessions: {
        create: async (params) => {
          const id = "cs" + sessions.size;
          const s = {
            id,
            status: "open",
            url: "https://checkout.example/" + id,
            ...params,
          };
          sessions.set(id, s);
          return s;
        },
        retrieve: async (id) => sessions.get(id),
        expire: async (id) => {
          sessions.get(id).status = "expired";
        },
      },
    },
    webhooks: { constructEvent: JSON.parse },
  };
  const deps = {
    "../../../../lib/firebaseAdmin": { adminDb: db },
    "../../../../lib/stripe": {
      stripe,
      STRIPE_CONFIG: { MONTHLY_PRICE_ID: "monthly", YEARLY_PRICE_ID: "annual" },
    },
    "../../../../lib/billingIdentity": {
      billingIdentity: async () => ({ uid: "user1" }),
    },
    "../../../../lib/billingCustomer": load("src/lib/billingCustomer.ts"),
    "../../../../lib/offer": offer,
  };
  return { docs, sessions, stripe, deps };
}
test("checkout reuses an open session, switches plans and keeps active subscriber access", async () => {
  const { docs, sessions, deps } = fixture();
  const { POST } = load(
    "src/app/api/stripe/create-checkout-session/route.ts",
    deps,
  );
  const request = (planType) => ({
    nextUrl: new URL("https://amt.example"),
    headers: new Headers(),
    json: async () => ({ planType, next: "/deals" }),
  });
  const first = await (await POST(request("monthly"))).json();
  assert.equal(first.url, "https://checkout.example/cs0");
  assert.deepEqual(await (await POST(request("monthly"))).json(), first);
  await POST(request("yearly"));
  assert.equal(sessions.size, 2);
  assert.equal(sessions.get("cs0").status, "expired");
  assert.equal(sessions.get("cs1").line_items[0].price, "annual");
  assert.equal(sessions.get("cs1").subscription_data.trial_period_days, 30);
  assert.match(sessions.get("cs1").cancel_url, /plan=yearly/);
  docs.set("userSubscriptions/user1", { status: "active" });
  assert.equal(
    (await (await POST(request("monthly"))).json()).url,
    "https://amt.example/deals",
  );
  assert.equal(sessions.size, 2);
});
test("paid invoices deduplicate across configured Stripe event types and ignore zero-dollar trials", async () => {
  const { deps, docs } = fixture();
  const { POST } = load("src/app/api/stripe/webhook/route.ts", deps);
  process.env.STRIPE_WEBHOOK_SECRET = "unit-test-only";
  const deliver = (type, amount) =>
    POST(
      new Request("https://amt.example", {
        method: "POST",
        headers: { "stripe-signature": "mock" },
        body: JSON.stringify({
          type,
          created: 100,
          livemode: false,
          data: {
            object: {
              id: "in1",
              amount_paid: amount,
              parent: { subscription_details: { subscription: "sub1" } },
              currency: "usd",
              status_transitions: { paid_at: 100 },
            },
          },
        }),
      }),
    );
  assert.equal((await deliver("invoice.payment_succeeded", 0)).status, 200);
  assert.equal(docs.size, 0);
  assert.equal((await deliver("invoice.payment_succeeded", 4999)).status, 200);
  assert.equal((await deliver("invoice.paid", 4999)).status, 200);
  assert.equal(docs.size, 1);
  assert.equal(docs.get("billingInvoices/in1").amountPaid, 4999);
});
test("return paths preserve the requested ledger and reject off-site destinations", () => {
  assert.equal(
    offer.returnPath("/deals?from=calculator"),
    "/deals?from=calculator",
  );
  assert.equal(offer.returnPath("https://example.com/deals"), "/dashboard");
  assert.equal(offer.returnPath("//example.com"), "/dashboard");
});

test("billing returns to the browser origin on supported production and local hosts", () => {
  assert.equal(
    offer.billingOrigin("http://localhost:4399", "http://127.0.0.1:4399"),
    "http://127.0.0.1:4399",
  );
  assert.equal(
    offer.billingOrigin(
      "https://www.agentmoneytracker.com",
      "https://other.example",
    ),
    "https://www.agentmoneytracker.com",
  );
});

test("visitor cohorts count first payments once and wait for the full trial window", () => {
  const { cohorts } = require("../scripts/visitor-conversion.cjs");
  const visits = ["a", "a", "b", "new"].map((visitor_id) => ({
    visitor_id,
    first_seen: visitor_id === "new" ? "2026-03-01" : "2026-01-06",
  }));
  const paid = [
    { visitor: "a", at: Date.parse("2026-01-07") },
    { visitor: "a", at: Date.parse("2026-01-09") },
    { visitor: "b", at: Date.parse("2026-03-01") },
  ];
  assert.deepEqual(cohorts(visits, paid, Date.parse("2026-03-06")), [
    { week: "2026-01-05", visitors: 2, firstPaid: 1, rate: 0.5 },
  ]);
});

test("signed-out deep links retain their destination and billing stays available to expired accounts", () => {
  let session = { user: null, active: false, loading: true, error: "" };
  let redirect = null;
  const locationBeforeTest = global.location;
  global.location = { search: "?ref=account", hash: "#billing" };
  try {
    const { default: Guard } = load("src/components/SubscriptionGuard.tsx", {
      react: { ...require("react"), useEffect: (callback) => callback() },
      "next/navigation": {
        usePathname: () => "/settings",
        useRouter: () => ({
          replace: (url) => {
            redirect = url;
          },
        }),
      },
      "../hooks/useSubscription": { useSubscription: () => session },
    });
    Guard({ children: "settings", accountOnly: true });
    assert.equal(redirect, null);
    session.loading = false;
    Guard({ children: "settings", accountOnly: true });
    assert.equal(
      redirect,
      "/signin?next=%2Fsettings%3Fref%3Daccount%23billing",
    );
    redirect = null;
    session.user = { uid: "fixture" };
    assert.equal(
      Guard({ children: "settings", accountOnly: true }).props.children,
      "settings",
    );
    assert.equal(redirect, null);
    Guard({ children: "paid workspace" });
    assert.equal(
      redirect,
      "/subscription-required?next=%2Fsettings%3Fref%3Daccount%23billing",
    );
  } finally {
    if (locationBeforeTest === undefined) delete global.location;
    else global.location = locationBeforeTest;
  }
});

test("expense imports preserve quoted records, skip mileage, and validate dates before committing",()=>{
 const {parseExpenseCsv}=load("src/lib/expenseImport.ts");
 const parsed=parseExpenseCsv(ledger.csvText([{date:"2024-02-29",category:"MLS dues",cash:85,notes:'Paid, "annual"',type:"expense"},{date:"2024-03-01",category:"Mileage",cash:"",type:"mileage"}],[["date","Date"],["category","Category"],["cash","Cash expense"],["notes","Notes"],["type","Record type"]]));
 assert.equal(parsed.records[0].notes,'Paid, "annual"');assert.equal(parsed.records[0].amount,85);assert.equal(parsed.records.length,1);assert.equal(parsed.mileage,1);
 assert.throws(()=>parseExpenseCsv("Date,Category,Amount\n2025-02-29,Meals,20"),/row 2/);
 assert.throws(()=>parseExpenseCsv('Date,Category,Amount\n"missing'),/quotation/);
});
test("monthly schedules retain the original billing day across shorter months",()=>{
 const {nextMonth}=load("src/components/RecurringExpenses.tsx",{"../firebase":{},"../lib/ledger":ledger});
 assert.equal(nextMonth("2024-01-31",31),"2024-02-29");
 assert.equal(nextMonth("2024-02-29",31),"2024-03-31");
 assert.equal(nextMonth("2025-12-30",30),"2026-01-30");
});

test("branded auth uses the registered production hostname and preserves preview config", () => {
 const {webConfigForHost,firebaseConfig}=load("src/lib/firebaseWebConfig.ts");
 assert.equal(webConfigForHost("www.agentmoneytracker.com").authDomain,"www.agentmoneytracker.com");
 assert.equal(webConfigForHost("localhost").authDomain,firebaseConfig.authDomain);
 assert.equal(webConfigForHost("preview.vercel.app").authDomain,firebaseConfig.authDomain);
});
