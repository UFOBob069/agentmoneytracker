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
    if (id === "./NumberField") return load("src/components/NumberField.tsx");
    if (id === "./emailLayout") return load("src/lib/emailLayout.ts", {"./company":company,"./outreach":load("src/lib/outreach.ts")});
    if (id.startsWith(".")) throw Error("Missing fixture: " + id);
    return require(id);
  };
  new Function("exports", "require", js)(result, localRequire);
  return result;
}
const ledger = load("src/lib/ledger.ts");
const { percentageClosing } = load("src/lib/commission.ts");
const offer = load("src/lib/offer.ts");
const company = load("src/lib/company.ts");
test("Seven calculators save the displayed per-deal take-home, including cap crossings",()=>{
  const commission=load("src/lib/commission.ts");
  const tools=load("src/lib/agentTools.ts",{"./commission":commission});
  const {estimateClosing,parseEstimate}=load("src/lib/closingEstimate.ts",{"./commission":commission});
  const {guides}=load("src/app/calculators/guides.ts");
  const sitemap=load("src/app/sitemap.ts",{"./calculators/guides":{guides}}).default();
  const examples={exp:6562.5,kw:6300,real:7248.75,remax:6731.25,tax:1162.5,income:11325,expenses:770};
  assert.equal(new Set(guides.map(g=>g.slug)).size,7);
  for(const {model,slug} of guides){
    assert.ok(sitemap.some(r=>r.url.endsWith("/calculators/"+slug)));
    const v=tools.defaults(model);
    const r=tools.calculate(model,v);
    assert.equal(r.highlight[1],examples[model],model);
    assert.equal(estimateClosing(parseEstimate(r.estimate)).takeHome,r.takeHome,model);
    assert.equal(tools.calculate(model,{...v,split:"101"}),null);
    assert.equal(tools.calculate(model,{...v,price:""}),null);
  }
  const calc=(m,v)=>tools.calculate(m,{...tools.defaults(m),...v});
  assert.equal(calc("kw",{cap:"0",royaltyLeft:"60"}).estimate.fees,"210");
  assert.equal(calc("real",{paid:"0"}).estimate.fees,"50");
  assert.equal(calc("real",{paid:"12000",price:"10000"}).estimate.fees,"87.5");
  assert.equal(calc("exp",{paid:"16200"}).estimate.cap,"0");
  assert.equal(calc("tax",{saved:"9999"}).highlight[1],0);
  assert.equal(calc("income",{count:"1"}).highlight[1],5437.5);
  assert.equal(calc("income",{count:"0"}),null);
  assert.equal(calc("remax",{count:"1.5"}),null);
});

test("CSV imports and staged recruiting emails respect consent, timing, previews and opt-outs",async()=>{
  const {deps,docs}=fixture();
  const env=process.env, now=Date.now;
  let time=now();
  Date.now=()=>time;
  process.env={...env,RESEND_API_KEY:"fake",RESEND_FROM:"David <me@example.test>",OUTREACH_POSTAL_ADDRESS:"Example office",CIRCLE_OPERATOR_EMAIL:"admin@example.test"};
  try{
    const parse=load("src/lib/contactImport.ts",{"./expenseImport":load("src/lib/expenseImport.ts")}).parseContacts;
    const list=parse('\uFEFFName,Email,Intro,Notes,Permission\r\n"Jordan Lake",J@EXAMPLE.TEST,"Hi, <test>",private,yes\r\nCasey,c@example.test,,,yes');
    assert.equal(list[0].permission,false);
    assert.equal(list[0].intro,"Hi, <test>");
    assert.throws(()=>parse("name,email\na,bad"),/row 2/);
    assert.throws(()=>parse("name,email\n"+"a,a@b.co\n".repeat(21)),/20/);
    const outreach=load("src/lib/outreach.ts");
    const mail=load("src/lib/invitation.ts",{"server-only":{},"./outreach":outreach,"./company":company});
    const sent=[];
    const api=load("src/lib/outreachStore.ts",{
      "server-only":{},"./closingCircle":deps["@/lib/closingCircle"],"./outreach":outreach,
      "./firebaseAdmin":deps["../../../../lib/firebaseAdmin"],"./stripe":{stripe:null},
      "./invitation":{...mail,deliver:async m=>{sent.push(m);return "receipt-"+sent.length}}
    });
    const post=load("src/app/api/admin/contacts/route.ts",{
      "@/lib/closingCircle":deps["@/lib/closingCircle"],"@/lib/invitation":mail,"@/lib/outreachStore":api,
      "@/lib/billingIdentity":{billingIdentity:async()=>({email:"admin@example.test",email_verified:true})}
    }).POST;
    const call=body=>post({json:async()=>body});
    const {added}=await (await call({action:"import",rows:[...list,list[0]],permission:true})).json();
    assert.equal(added.length,2);
    assert.equal(added[0].token,undefined);
    assert.deepEqual(await api.importContacts(list,false),[]);
    const ids=added.map(c=>c.id);
    const no=await api.save({...list[1],email:"no@example.test"});
    const {recruit,followup}=outreach.templates;
    await assert.rejects(api.stage([no],"recruit",recruit),/eligible/);
    await assert.rejects(api.stage([ids[0],ids[0]],"recruit",recruit),/different/);
    await assert.rejects(api.stage(ids,"followup",followup),/eligible/);
    const {messages}=await (await call({action:"stage",kind:"recruit",ids,draft:recruit})).json();
    assert.equal(sent.length,0);
    assert.match(messages[0].preview.html,/Hi, &lt;test&gt;/);
    assert.match(messages[0].preview.html,/Calculate my take-home/);
    assert.match(messages[0].preview.text,/my-commission\?utm_source=crm/);
    assert.doesNotMatch(messages[0].preview.text,/private/);
    assert.doesNotMatch(messages[1].preview.text,/Jordan/);
    const attempt={action:"send",id:ids[0],kind:"recruit",digest:messages[0].preview.digest};
    assert.equal((await call(attempt)).status,400);
    assert.equal((await call({...attempt,confirmed:true})).status,200);
    assert.equal((await call({...attempt,confirmed:true})).status,400);
    await api.send(ids[1],"recruit",messages[1].preview.digest);
    time+=72*3600000-1;
    await assert.rejects(api.stage(ids,"followup",followup),/eligible/);
    time++;
    const staged=await api.stage(ids,"followup",followup);
    assert.doesNotMatch(staged[0].preview.text,/Hi, <test>/);
    assert.match(staged[0].preview.link,/utm_content=followup/);
    await api.skipFollowup(ids[1]);
    await assert.rejects(api.send(ids[1],"followup",staged[1].preview.digest),/not due/);
    const record=docs.get("privatePrograms/closingCircle/contacts/"+ids[0]);
    record.optedOut=true;
    await assert.rejects(api.send(ids[0],"followup",staged[0].preview.digest),/unsubscribed/);
    record.optedOut=false;
    await api.send(ids[0],"followup",staged[0].preview.digest);
    await assert.rejects(api.stage([ids[0]],"followup",followup),/eligible/);
    assert.equal(sent.length,3);
    assert.deepEqual(sent.map(x=>x.payload.to),[["j@example.test"],["c@example.test"],["j@example.test"]]);
  }finally{process.env=env;Date.now=now;}
});
test("sign-in offers password recovery without disclosing account details and supports switching", async () => {
  const providers = [];
  class GoogleProvider {
    setCustomParameters(options) { this.options = options; }
  }
  const { signInFailure, continueWithGoogle } = load("src/lib/signIn.ts", {
    "firebase/auth": {
      GoogleAuthProvider: GoogleProvider,
      signInWithPopup: async (_, provider) => providers.push(provider),
    },
    "./firebaseAuth": { auth: {} },
  });
  const password = signInFailure({code:"auth/invalid-credential"}, "email");
  assert.match(password.message, /password reset/);
  assert.doesNotMatch(password.message, /Google/);
  for (const code of ["auth/user-not-found", "auth/wrong-password", "auth/invalid-login-credentials"]) {
    assert.deepEqual(signInFailure({code}, "email"), password);
  }
  assert.equal(signInFailure({code:"auth/too-many-requests"}, "email").reason, "rate_limited");
  assert.equal(signInFailure({code:"auth/popup-blocked"}, "google").reason, "popup_blocked");
  assert.equal(signInFailure({code:"auth/invalid-credential"}, "google").message.includes("password"), false);
  assert.equal(offer.returnPath("/admin"), "/admin");
  await continueWithGoogle(true);
  await continueWithGoogle();
  assert.deepEqual(providers[0].options, {prompt:"select_account"});
  assert.equal(providers[1].options, undefined);
});
test("the terms and privacy notice identify Eagan Digital LLC as owner and operator", () => {
  const { renderToStaticMarkup } = require("react-dom/server");
  assert.equal(company.companyName, "Eagan Digital LLC");
  for (const route of ["privacy", "terms"]) {
    const page = load("src/app/" + route + "/page.tsx", {
      "@/lib/company": company,
      "next/link": { default: "a" },
    }).default;
    const html = renderToStaticMarkup(page());
    assert.ok(html.includes("Agent Money Tracker is owned and operated by Eagan Digital LLC."));
    assert.ok(html.includes("mailto:support@agentmoneytracker.com"));
  }
});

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
    id: key.split("/").pop(),
    collection: (name) => db.collection(key + "/" + name),
    get: async () => ({
      exists: docs.has(key),
      data: () => docs.get(key),
      get: (k) =>
        k.split(".").reduce((record, field) => record?.[field], docs.get(key)),
    }),
    set: async (data, options) =>
      docs.set(key, { ...(options?.merge ? docs.get(key) : {}), ...data }),
  });
  const db = {
    collection: (name) => ({
      doc: (id) => doc(name + "/" + id),
      where: (field, op, value) => ({
        limit: () => ({ get: async () => ({ empty: ![...docs].some(([key,row]) => key.startsWith(name + "/") && row[field] === value) }) }),
        get: async () => ({
          docs: [...docs.entries()]
            .filter(
              ([key, row]) =>
                key.startsWith(name + "/") && row[field] === value,
            )
            .map(([key, row]) => ({
              id: key.split("/").pop(),
              get: (k) => row[k],
            })),
        }),
      }),
    }),
    runTransaction: async (callback) =>
      callback({
        get: (r) => r.get(),
        create: (r, data) => {
          assert.ok(!docs.has(r.key));
          return r.set(data);
        },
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
  const circle = load("src/lib/closingCircle.ts", {
    "server-only": {},
    "./firebaseAdmin": { adminDb: db },
  });
  const statement = load("src/lib/partnerStatement.ts", {
    "server-only": {},
    "./closingCircle": circle,
    "./firebaseAdmin": { adminDb: db },
    "./stripe": { stripe },
  });
  const deps = {
    "@/lib/company": company,
    "@/lib/closingCircle": circle,
    "@/lib/partnerStatement": statement,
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
test("Closing Circle reserves links before claim and retains first lifetime attribution", async () => {
  const { deps, sessions } = fixture();
  const circle = deps["@/lib/closingCircle"];
  const code = await circle.enroll(" Partner@example.com ");
  assert.match(code, /^[a-f0-9]{16}$/);
  assert.equal(await circle.enroll("partner@example.com", "partner"), code);
  assert.equal(await circle.ownedCode("partner"), code);
  assert.deepEqual(
    await circle.checkoutReferral(
      "partner",
      "partner@example.com",
      code,
      true,
      true,
    ),
    { code: "", bonus: true },
  );
  assert.deepEqual(
    await circle.checkoutReferral(
      "existing",
      "x@example.com",
      code,
      false,
      true,
    ),
    { code: "", bonus: false },
  );
  assert.deepEqual(
    await circle.checkoutReferral("new", "new@example.com", code, true, true),
    { code, bonus: true },
  );
  const other = await circle.enroll("other@example.com", "other");
  assert.deepEqual(
    await circle.checkoutReferral("new", "new@example.com", other, false, true),
    { code, bonus: false },
  );
  assert.deepEqual(
    await circle.checkoutReferral("new", "new@example.com", other, true, false),
    { code: other, bonus: true },
  );
  const checkout = load(
    "src/app/api/stripe/create-checkout-session/route.ts",
    deps,
  ).POST;
  const { NextRequest } = require("next/server");
  const followLink = load("src/app/r/[code]/route.ts", deps).GET;
  const landing = await followLink(new NextRequest("https://amt.example/r/" + code), {
    params: Promise.resolve({ code }),
  });
  assert.equal(landing.headers.get("location"), "/signup");
  const cookie = landing.cookies.get("amt_circle");
  assert.equal(cookie.value, code);
  const signupRequest = new NextRequest(new URL(landing.headers.get("location"), "https://amt.example"), {
    headers: { cookie: "amt_circle=" + cookie.value },
  });
  const signupPage = load("src/app/signup/page.tsx", {
    ...deps,
    "../../components/AccountFlow": { default: () => null },
    "next/headers": { cookies: async () => signupRequest.cookies },
  }).default;
  const signup = async params => (await signupPage({ searchParams: Promise.resolve(params) })).props;
  assert.equal((await signup({})).partnerOffer, true);
  assert.equal((await signup({})).cardFree, false);
  assert.equal((await signup({free: "1"})).cardFree, true);
  const req = {
    cookies: signupRequest.cookies,
    headers: new Headers(),
    nextUrl: new URL("https://amt.example"),
    json: async () => ({ planType: "yearly", expectBonus: true }),
  };
  assert.equal((await checkout(req)).status, 200);
  assert.equal(sessions.get("cs0").subscription_data.trial_period_days, 60);
  assert.equal(sessions.get("cs0").custom_text.submit.message, company.ownershipNotice);
  assert.equal(
    sessions.get("cs0").subscription_data.metadata.partnerCode,
    code,
  );
  signupRequest.cookies.delete("amt_circle");
  assert.equal((await signup({})).partnerOffer, false);
  assert.equal((await signup({})).cardFree, true);
  assert.equal((await signup({plan: "yearly"})).cardFree, false);
  assert.equal((await signup({plan: "monthly"})).cardFree, false);
});
test("Closing Circle reconciles taxed renewals, refunds, disputes and payouts", async () => {
  const { deps, stripe } = fixture();
  const circle = deps["@/lib/closingCircle"];
  const { recordPartnerInvoice, partnerStatement } =
    deps["@/lib/partnerStatement"];
  const code = await circle.enroll("partner@example.com", "partner");
  const card = {
    id: "ch_1",
    amount: 5399,
    amount_refunded: 0,
    disputed: false,
  };
  stripe.invoicePayments = {
    list: async function* () {
      yield {
        amount_paid: 5399,
        payment: { payment_intent: { latest_charge: card } },
      };
    },
  };
  stripe.disputes = {
    list: async () => ({ data: [{ status: "lost", amount: 5399 }] }),
  };
  const inv = {
    id: "in1",
    currency: "usd",
    amount_paid: 5399,
    total_taxes: [{ amount: 400 }],
    livemode: true,
    status_transitions: { paid_at: 1000 },
  };
  // An invoice originally credited under the previous 15% terms.
  await circle.invoices.doc(inv.id).set({ code, cents: 750, paidAt: 1000 });
  await recordPartnerInvoice(inv, code);
  await recordPartnerInvoice(inv, code);
  assert.deepEqual(await partnerStatement(code), {
    available: 750,
    pending: 0,
    paid: 0,
  });
  await recordPartnerInvoice(
    {
      ...inv,
      id: "renewal",
      status_transitions: { paid_at: Date.now() / 1000 },
    },
    code,
  );
  await recordPartnerInvoice({ ...inv, id: "sandbox", livemode: false }, code);
  assert.deepEqual(await partnerStatement(code), {
    available: 750,
    pending: 1500,
    paid: 0,
  });
  await circle.payments.doc("receipt").set({ code, cents: 750 });
  card.amount_refunded = 2699;
  await recordPartnerInvoice(inv, code);
  assert.deepEqual(await partnerStatement(code), {
    available: -375,
    pending: 1500,
    paid: 750,
  });
  card.disputed = true;
  await recordPartnerInvoice(inv, code);
  assert.equal((await partnerStatement(code)).available, -750);
});
test("checkout reuses an open session, switches plans and keeps active subscriber access", async () => {
  const { docs, sessions, deps } = fixture();
  const { POST } = load(
    "src/app/api/stripe/create-checkout-session/route.ts",
    deps,
  );
  const request = (planType) => ({
    cookies: new Map(),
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
  let path = "/settings";
  const locationBeforeTest = global.location;
  global.location = { search: "?ref=account", hash: "#billing" };
  try {
    const { default: Guard } = load("src/components/SubscriptionGuard.tsx", {
      "./FreeWorkspace": { default: () => null },
      "./WorkspacePreview": { default: () => null },
      react: { ...require("react"), useEffect: (callback) => callback() },
      "next/navigation": {
        usePathname: () => path,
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
    for (path of ["/dashboard", "/deals"]) {
      const free = Guard({ children: "paid workspace" });
      assert.equal(free.props.user, session.user);
      assert.equal(free.props.children, undefined);
    }
    for (path of ["/expenses", "/mileage"]) {
      const preview = Guard({ children: "paid workspace" });
      assert.equal(preview.props.destination, path + "?ref=account#billing");
      assert.equal(preview.props.returning, false);
      assert.equal(preview.props.children, undefined);
      assert.equal(redirect, null);
    }
    session.subscription = { status: "canceled" };
    assert.equal(Guard({ children: "paid workspace" }).props.returning, true);
    session.active = true;
    assert.equal(Guard({ children: "paid workspace" }).props.children, "paid workspace");
  } finally {
    if (locationBeforeTest === undefined) delete global.location;
    else global.location = locationBeforeTest;
  }
});

test("expense imports preserve quoted records, skip mileage, and validate dates before committing", () => {
  const { parseExpenseCsv } = load("src/lib/expenseImport.ts");
  const parsed = parseExpenseCsv(
    ledger.csvText(
      [
        {
          date: "2024-02-29",
          category: "MLS dues",
          cash: 85,
          notes: 'Paid, "annual"',
          type: "expense",
        },
        { date: "2024-03-01", category: "Mileage", cash: "", type: "mileage" },
      ],
      [
        ["date", "Date"],
        ["category", "Category"],
        ["cash", "Cash expense"],
        ["notes", "Notes"],
        ["type", "Record type"],
      ],
    ),
  );
  assert.equal(parsed.records[0].notes, 'Paid, "annual"');
  assert.equal(parsed.records[0].amount, 85);
  assert.equal(parsed.records.length, 1);
  assert.equal(parsed.mileage, 1);
  assert.throws(
    () => parseExpenseCsv("Date,Category,Amount\n2025-02-29,Meals,20"),
    /row 2/,
  );
  assert.throws(
    () => parseExpenseCsv('Date,Category,Amount\n"missing'),
    /quotation/,
  );
});
test("monthly schedules retain the original billing day across shorter months", () => {
  const { nextMonth } = load("src/components/RecurringExpenses.tsx", {
    "../firebase": {},
    "../lib/ledger": ledger,
  });
  assert.equal(nextMonth("2024-01-31", 31), "2024-02-29");
  assert.equal(nextMonth("2024-02-29", 31), "2024-03-31");
  assert.equal(nextMonth("2025-12-30", 30), "2026-01-30");
});

test("branded auth uses the registered production hostname and preserves preview config", () => {
  const { webConfigForHost, firebaseConfig } = load(
    "src/lib/firebaseWebConfig.ts",
  );
  assert.equal(
    webConfigForHost("www.agentmoneytracker.com").authDomain,
    "www.agentmoneytracker.com",
  );
  assert.equal(
    webConfigForHost("localhost").authDomain,
    firebaseConfig.authDomain,
  );
  assert.equal(
    webConfigForHost("preview.vercel.app").authDomain,
    firebaseConfig.authDomain,
  );
});

test("only a live completed new trial and its first positive invoice produce Google Ads receipts", async () => {
  const { deps, docs, stripe, sessions } = fixture();
  const create = load(
    "src/app/api/stripe/create-checkout-session/route.ts",
    deps,
  ).POST;
  await create({
    cookies: new Map(),
    nextUrl: new URL("https://www.agentmoneytracker.com"),
    headers: new Headers(),
    json: async () => ({ planType: "monthly" }),
  });
  const metadata = sessions.get("cs0").subscription_data.metadata;
  assert.equal(metadata.adsAcquisition, "v1");
  const subscription = {
    id: "sub1",
    metadata,
    created: 100,
    trial_start: 100,
    status: "trialing",
    customer: "customer1",
    items: { data: [] },
  };
  stripe.subscriptions.retrieve = async () => subscription;
  const webhook = load("src/app/api/stripe/webhook/route.ts", deps).POST;
  process.env.STRIPE_WEBHOOK_SECRET = "fixture-only";
  async function send(type, object, live = true) {
    const response = await webhook(
      new Request("https://amt.example", {
        method: "POST",
        body: JSON.stringify({
          type,
          livemode: live,
          created: 100,
          data: { object },
        }),
      }),
    );
    assert.equal(response.status, 200);
  }
  const record = () => docs.get("userSubscriptions/user1");
  const checkout = { mode: "subscription", subscription: "sub1" };
  await send("customer.subscription.created", { id: "sub1" });
  await send("checkout.session.completed", checkout, false);
  assert.equal(record().adsTrial, undefined);
  await send("checkout.session.completed", checkout);
  const trial = record().adsTrial;
  assert.match(trial.id, /^[a-f0-9]{32}$/);
  assert.equal(trial.value, 0);
  await send("checkout.session.completed", checkout);
  assert.deepEqual(record().adsTrial, trial);
  const invoice = {
    id: "in_first",
    amount_paid: 0,
    currency: "usd",
    subscription: "sub1",
    status_transitions: { paid_at: 200 },
  };
  await send("invoice.paid", invoice);
  await send("invoice.paid", { ...invoice, amount_paid: 497 }, false);
  assert.equal(record().adsFirstPayment, undefined);
  await send("invoice.payment_succeeded", { ...invoice, amount_paid: 497 });
  const paid = record().adsFirstPayment;
  assert.equal(paid.value, 4.97);
  assert.notEqual(paid.id, trial.id);
  await send("invoice.paid", { ...invoice, amount_paid: 497 });
  await send("invoice.paid", {
    ...invoice,
    id: "renewal",
    amount_paid: 4999,
    status_transitions: { paid_at: 300 },
  });
  assert.deepEqual(record().adsFirstPayment, paid);
});

test("the production tag queues verified receipts once and excludes ordinary visits", () => {
  const { reportAdsReceipts } = load("src/lib/adsConversions.ts");
  const calls = [],
    storage = new Map([["amt.visitor", "visitor-a"]]);
  let ready;
  global.window = {
    location: { hostname: "localhost" },
    addEventListener: (event, callback) => {
      if (event === "amt-analytics-ready") ready = callback;
    },
  };
  global.localStorage = {
    getItem: (key) => storage.get(key),
    setItem: (k, v) => storage.set(k, v),
  };
  try {
    const r = {
      id: "a".repeat(32),
      at: Date.now(),
      visitor: "visitor-a",
      value: 0,
    };
    reportAdsReceipts({ adsTrial: r });
    assert.equal(ready, undefined);
    window.location.hostname = "www.agentmoneytracker.com";
    reportAdsReceipts({ status: "active" });
    reportAdsReceipts({ adsTrial: { ...r, visitor: "another-browser" } });
    assert.equal(ready, undefined);
    reportAdsReceipts({ adsTrial: r });
    window.gtag = (...args) => {
      calls.push(args);
      args[2].event_callback();
    };
    ready();
    reportAdsReceipts({ adsTrial: r });
    const payment = { ...r, id: "b".repeat(32), value: 49.99 };
    reportAdsReceipts({ adsFirstPayment: payment });
    assert.equal(calls.length, 4);
    assert.deepEqual(
      calls.filter(x => x[1] === "conversion").map((x) => [x[0], x[1], x[2].send_to, x[2].value, x[2].currency]),
      [
        [
          "event",
          "conversion",
          "AW-17522906777/spElCNyC1MIdEJmtyaNB",
          0,
          "USD",
        ],
        [
          "event",
          "conversion",
          "AW-17522906777/YAr-CIyD2MIdEJmtyaNB",
          49.99,
          "USD",
        ],
      ],
    );
    assert.deepEqual(calls.filter(x => x[2].send_to === "G-XKP9S9CNKJ").map(x => [x[1], x[2].value]), [
      ["trial_started", 0], ["purchase", 49.99],
    ]);
    load("src/lib/adsConversions.ts").reportAdsReceipts({
      adsFirstPayment: payment,
    });
    assert.equal(calls.length, 4);
  } finally {
    delete global.window;
    delete global.localStorage;
  }
});

test("a signed-out calculator submission opens signup and imports the same pending deal on retry", async () => {
  const { NextRequest } = require("next/server");
  const { docs, deps } = fixture();
  const estimates = load("src/lib/closingEstimate.ts", {
    "./commission": { percentageClosing },
  });
  const { POST, PUT, GET, PATCH } = load("src/app/api/closing-estimate/route.ts", {
    "../../../lib/closingEstimate": estimates,
    "../../../lib/billingIdentity": deps["../../../../lib/billingIdentity"],
    "../../../lib/firebaseAdmin": deps["../../../../lib/firebaseAdmin"],
  });
  const endpoint = "https://www.agentmoneytracker.com/api/closing-estimate";
  const input = {
    price: "317500",
    commission: "2.6",
    split: "18",
    fees: "285.75",
    reserve: "23",
    cap: "0",
  };
  const submitted = await POST(
    new NextRequest(endpoint, {
      method: "POST",
      body: new URLSearchParams(input),
    }),
  );
  assert.equal(submitted.status, 303);
  const signup = new URL(submitted.headers.get("location"), endpoint);
  assert.equal(signup.pathname, "/signup");
  const destination = new URL(signup.searchParams.get("next"), endpoint);
  const id = destination.searchParams.get("estimate");
  assert.equal(destination.pathname, "/deals");
  const cookie = submitted.cookies.get("amt-estimate-" + id);
  assert(cookie.httpOnly);
  assert.equal(cookie.path, "/api/closing-estimate");
  const request = (hasCookie) =>
    new NextRequest(endpoint, {
      method: "PUT",
      body: JSON.stringify({ id, day: "2026-12-01" }),
      headers: hasCookie
        ? { cookie: cookie.name + "=" + encodeURIComponent(cookie.value) }
        : {},
    });
  assert.equal(signup.searchParams.get("free"), "1");
  const saved = await PUT(request(true));
  assert.equal(saved.status, 200);
  assert.equal(saved.headers.get("X-Closing-Created"), "1");
  assert.equal((await PUT(request(false))).headers.has("X-Closing-Created"), false);
  const freeRow = await (await GET(request(false))).json();
  assert.deepEqual(freeRow.estimate, input);
  const nextId = crypto.randomUUID();
  const second = new NextRequest(endpoint, {
    method: "PUT",
    body: JSON.stringify({ id: nextId, day: "2026-12-01" }),
    headers: { cookie: "amt-estimate-" + nextId + "=" + encodeURIComponent(cookie.value) },
  });
  assert.equal((await PUT(second)).status, 409);
  const patch = row => PATCH(new NextRequest(endpoint, { method: "PATCH", body: JSON.stringify(row) }));
  assert.equal((await patch({ ...freeRow, id: nextId })).status, 409);
  const closed = { ...freeRow, address: "Oak Street", closed: true };
  assert.equal((await patch(closed)).status, 200);
  assert.equal((await patch(closed)).status, 200);
  assert.equal((await (await GET(request(false))).json()).closed, true);
  assert.equal(docs.get("deals/" + id).netIncome, estimates.estimateClosing(input).takeHome);
  assert.deepEqual(docs.get("userProfiles/user1").pipeline, {});
  assert.equal((await PUT(request(true))).status, 409);
  docs.clear();
  docs.set("userSubscriptions/user1", { status: "trialing" });
  assert.equal((await PUT(request(true))).status, 200);
  const repeated = await PUT(request(false));
  assert.equal(repeated.status, 200);
  assert.deepEqual((await repeated.json()).estimate, input);
  assert.deepEqual(Object.keys(docs.get("userProfiles/user1").pipeline), [id]);
});

test("Meta queues fresh Stripe-confirmed acquisitions independently from Google and suppresses repeats", () => {
  const report = () => load("src/lib/adsConversions.ts").reportAdsReceipts;
  const send = report();
  const id = "a".repeat(32),
    paidId = "b".repeat(32);
  const storage = new Map([
    ["amt.visitor", "here"],
    ["amt.ads." + id, "1"],
  ]);
  const listeners = new Map(),
    calls = [];
  global.localStorage = {
    getItem: (k) => storage.get(k),
    setItem: (k, v) => storage.set(k, v),
  };
  global.window = {
    location: { hostname: "www.agentmoneytracker.com" },
    addEventListener: (event, cb) => listeners.set(event, cb),
  };
  try {
    const trial = { id, visitor: "here", at: Date.now(), value: 0 };
    const payment = { ...trial, id: paidId, value: 4.97 };
    send({ status: "trialing" });
    send({ adsTrial: { ...trial, visitor: "elsewhere" } });
    send({ adsFirstPayment: { ...payment, value: 0 } });
    assert.equal(listeners.size, 0);
    send({ adsTrial: trial });
    assert.equal(calls.length, 0);
    window.fbq = Object.assign((...args) => calls.push(args), {
      callMethod() {},
    });
    listeners.get("amt-meta-ready")();
    send({ adsTrial: trial, adsFirstPayment: payment });
    report()({ adsFirstPayment: payment });
    send({
      adsFirstPayment: {
        ...payment,
        id: "c".repeat(32),
        at: Date.now() - 2 * 86400000,
      },
    });
    assert.deepEqual(calls, [
      ["track", "StartTrial", { currency: "USD", value: 0 }, { eventID: id }],
      [
        "track",
        "Purchase",
        { currency: "USD", value: 4.97 },
        { eventID: paidId },
      ],
    ]);
  } finally {
    delete global.window;
    delete global.localStorage;
  }
});


test("Meta checkout starts require a production handoff and deduplicate a reused session", async () => {
  const { reportMetaCheckout } = load("src/lib/adsConversions.ts");
  const calls = [];
  global.window = {
    location: { hostname: "preview.example" },
    fbq: Object.assign((...args) => calls.push(args), { callMethod() {} }),
  };
  try {
    const id = "a".repeat(32);
    await reportMetaCheckout(id, "monthly");
    window.location.hostname = "www.agentmoneytracker.com";
    await reportMetaCheckout(undefined, "monthly");
    await reportMetaCheckout(id, "yearly");
    await reportMetaCheckout(id, "yearly");
    assert.deepEqual(calls, [["track", "InitiateCheckout", {
      content_name: "yearly subscription", currency: "USD", value: 0,
    }, { eventID: id }]]);
  } finally { delete global.window; }
});

test("native calculator form submissions preserve grouped dollars and cents", () => {
  const { parseEstimate, calculatorDefaults } = load("src/lib/closingEstimate.ts", {
    "./commission": { percentageClosing },
  });
  const submitted = { ...calculatorDefaults, price: "1,525,000.75", fees: "1,250.50", cap: "" };
  assert.deepEqual(parseEstimate(submitted), { ...submitted, price: "1525000.75", fees: "1250.5" });
  assert.equal(parseEstimate({ ...submitted, price: "52,50" }), null);
});

test("CRM restricts access, reuses links, previews safely and sends once", async () => {
  const { deps, docs, stripe, sessions } = fixture();
  const env = process.env;
  process.env = { ...env, CIRCLE_OPERATOR_EMAIL: "admin@example.test", RESEND_FROM:"owner@example.test",
    RESEND_API_KEY:"fake", OUTREACH_POSTAL_ADDRESS:"Office" };
  try {
    const circle = deps["@/lib/closingCircle"];
    const outreach = load("src/lib/outreach.ts");
    const mail = load("src/lib/invitation.ts", {"server-only":{}, "./outreach":outreach, "./company":company});
    const sent = [];
    const api = load("src/lib/outreachStore.ts", {
      "server-only": {}, "./closingCircle":circle, "./firebaseAdmin":deps["../../../../lib/firebaseAdmin"],
      "./outreach":outreach, "./invitation":{ ...mail, deliver:async ({payload})=>{sent.push(payload);return "sent1";} },
      "./stripe":{stripe,STRIPE_CONFIG:{PRODUCT_ID:"prod_test"}},
    });
    let identity = null;
    const handler = load("src/app/api/admin/contacts/route.ts",{
      "@/lib/closingCircle":circle, "@/lib/invitation":mail, "@/lib/outreachStore":api,
      "@/lib/billingIdentity":{billingIdentity:async()=>identity},
    }).POST;
    const access = async ()=>(await handler({json:async()=>({action:"access"})})).status;
    assert.equal(await access(),403);
    identity = {email:"admin@example.test",email_verified:false};
    assert.equal(await access(),403);
    identity = {email:"other@example.test",email_verified:true};
    assert.equal(await access(),403);
    identity = {email:"ADMIN@example.test",email_verified:true};
    assert.equal(await access(),200);

    const contact = {email:" Alex@EXAMPLE.test ",name:"Alex Lake",brokerage:"Sunrise",
      intro:"<img src=x> Nice to meet you.",notes:"PRIVATE",permission:false};
    const id = await api.save(contact);
    await assert.rejects(api.save({...contact,email:"alex@example.test"}), /already saved/);
    await api.prepare(id,"circle");
    const {preview} = await api.view(id,"circle");
    assert.equal(preview.from, "owner@example.test");
    assert.equal(preview.replyTo, "support@agentmoneytracker.com");
    assert.match(preview.text, /David\nFounder, Agent Money Tracker/);
    assert.match(preview.html, /David<br>Founder, Agent Money Tracker/);
    assert.equal(preview.link, outreach.site+"/r/"+await circle.enroll("alex@example.test"));
    assert.ok(preview.html.includes("mailto:"));
    assert.ok(preview.html.includes(company.ownershipNotice));
    assert.ok(preview.text.includes(company.ownershipNotice));
    assert.ok(preview.html.includes(encodeURIComponent(preview.share)));
    assert.ok(preview.html.includes("&lt;img src=x&gt; Nice to meet you."));
    assert.deepEqual(Array.from(preview.html.matchAll(/<img [^>]*src="([^"]+)"/g),m=>m[1]),[
      outreach.site+"/email/mark.png",outreach.site+"/email/closing-keys.jpg"
    ]);
    assert.equal((preview.html.match(/<img\b/g)||[]).length,2);
    assert.ok(!preview.text.includes("PRIVATE"));
    assert.ok(!preview.share.includes("unsubscribe"));
    await assert.rejects(api.send(id,"circle",preview.digest),/permission/);
    await api.save({...contact,permission:true,intro:"Hello again!"},id);
    await assert.rejects(api.send(id,"circle",preview.digest),/preview changed/);
    const current = await api.view(id,"circle");
    const originalFetch = global.fetch;
    const calls = [];
    try {
      global.fetch = async (url, options) => {
        calls.push({url, options});
        return Response.json({ id: "mock-resend-id" });
      };
      const message = mail.invitation(docs.get("privatePrograms/closingCircle/contacts/"+id), "circle");
      assert.equal(await mail.deliver(message), "mock-resend-id");
      await mail.deliver(message);
      assert.equal(calls[0].url, "https://api.resend.com/emails");
      assert.equal(calls[0].options.headers["Idempotency-Key"], "amt-invite-"+current.preview.digest);
      assert.equal(calls[0].options.headers["Idempotency-Key"], calls[1].options.headers["Idempotency-Key"]);
      assert.equal(JSON.parse(calls[0].options.body).html, current.preview.html);
    } finally { global.fetch = originalFetch; }
    await api.send(id,"circle",current.preview.digest);
    await assert.rejects(api.send(id,"circle",current.preview.digest),/already sent/);
    assert.equal(sent.length,1);
    assert.deepEqual(sent[0].to,["alex@example.test"]);
    assert.ok(sent[0].headers["List-Unsubscribe"].includes("/unsubscribe?key="));

    // Exercise the real error handling with mock provider responses only.
    const store = load("src/lib/outreachStore.ts", {
      "server-only": {}, "./closingCircle":circle, "./firebaseAdmin":deps["../../../../lib/firebaseAdmin"],
      "./outreach":outreach, "./invitation":mail, "./stripe":{stripe, STRIPE_CONFIG:{PRODUCT_ID:"prod_test"}},
    });
    const testId = await api.save({...contact,email:"rejection@example.test",permission:true});
    await store.prepare(testId,"circle");
    const read = () => store.view(testId,"circle");
    const attempt = async () => store.send(testId,"circle",(await read()).preview.digest);
    const rejectDomain = async () => Response.json(
      { name:"validation_error", message:"The secret.example domain is not verified. recipient@example.test" },
      {status:403},
    );
    try {
      global.fetch = rejectDomain;
      await assert.rejects(attempt(), err => err instanceof mail.MailRejected &&
        /exact From domain/.test(err.message) && !err.message.includes("secret.example") && !err.message.includes("recipient@example.test"));
      assert.equal((await read()).contact.circle.delivery,undefined);
      process.env.RESEND_FROM = "David | Agent Money Tracker <david@hello.agentmoneytracker.com>";
      assert.equal((await read()).preview.from,process.env.RESEND_FROM);
      global.fetch = async () => Response.json({ name:"validation_error",message:"API key is invalid" },{status:401});
      await assert.rejects(attempt(), /RESEND_API_KEY/);
      global.fetch = async () => { throw Error("network failure"); };
      await assert.rejects(attempt(), /23 hours/);
      const pending = await read();
      assert.equal(pending.contact.circle.delivery.failed,true);
      assert.equal(pending.preview.digest,pending.contact.circle.delivery.digest);
      await assert.rejects(store.compose(testId,"circle",{subject:"Other",body:""},pending.preview.digest),/unconfirmed/);
      global.fetch = rejectDomain;
      await assert.rejects(attempt(),/23 hours/);
      assert.equal((await read()).contact.circle.delivery.started,pending.contact.circle.delivery.started);
      process.env.RESEND_FROM = "owner@example.test";
      await assert.rejects(attempt(),/locked/);
      const legacy = docs.get("privatePrograms/closingCircle/contacts/"+testId);
      legacy.circle.delivery.template="founder";
      assert.match((await read()).preview.text,/David\nFounder, Agent Money Tracker/);
      assert.doesNotMatch((await read()).preview.html,/closing-keys/);
      delete legacy.circle.delivery.template;
      assert.match((await read()).preview.text,/David\nAgent Money Tracker/);
      assert.doesNotMatch((await read()).preview.html,/Founder,/);
    } finally {
      global.fetch = originalFetch;
      process.env.RESEND_FROM = "owner@example.test";
    }

    const codes = [];
    stripe.coupons = {create:async params=>{
      assert.deepEqual(params.applies_to.products,["prod_test"]);
      assert.equal(params.duration,"once");
      assert.equal(params.percent_off,30);
      return {id:"coupon1"};
    }};
    stripe.promotionCodes = {
      list:async ({code})=>({data:codes.filter(x=>x.code===code)}),
      create:async params=>{
        assert.equal(params.max_redemptions,1);
        assert.equal(params.coupon,"coupon1");
        assert.ok(params.expires_at > Date.now()/1000);
        codes.push({...params,id:"promo1",times_redeemed:0,active:true});
        return codes[0];
      },
      retrieve:async()=>codes[0],
    };
    await assert.rejects(api.prepare(id,"promo",100),/discount/);
    await api.prepare(id,"promo",30);
    await api.prepare(id,"promo",30);
    assert.equal(codes.length,1);
    const promo = await api.view(id,"promo");
    assert.ok(promo.preview.html.includes("/email/sold-sign.jpg"));
    assert.ok(promo.preview.html.includes('href="'+promo.preview.link+'"'));
    assert.ok(promo.preview.text.includes(codes[0].code));
    assert.ok(promo.preview.html.includes(company.ownershipNotice));
    assert.ok(promo.preview.text.includes(company.ownershipNotice));
    assert.equal(promo.preview.link,outreach.site+"/signup?plan=monthly#promo="+codes[0].code);
    assert.match(codes[0].code,outreach.promoPattern);
    const checkout = load("src/app/api/stripe/create-checkout-session/route.ts",deps).POST;
    const start = promotionCode=>checkout({
      cookies:{get:()=>undefined},headers:new Headers(),nextUrl:new URL(outreach.site),
      json:async()=>({planType:"monthly",promotionCode,couponCode:"untrusted-raw-coupon"}),
    });
    assert.equal((await start()).status,200);
    assert.ok(!sessions.get("cs0").discounts);
    assert.equal((await start(codes[0].code)).status,200);
    assert.equal(sessions.get("cs0").status,"expired");
    assert.deepEqual(sessions.get("cs1").discounts,[{promotion_code:"promo1"}]);
    assert.ok(sessions.get("cs1").cancel_url.endsWith("#promo="+codes[0].code));
    codes[0].times_redeemed = 1;
    assert.equal((await start(codes[0].code)).status,400);
    assert.equal(sessions.size,2);
    await api.refresh(id,"promo");
    assert.equal((await api.view(id,"promo")).contact.promo.converted,true);
    const ref = docs.get("privatePrograms/closingCircle/contacts/"+id);
    ref.optedOut = true;
    await api.save({...contact,permission:true},id);
    await assert.rejects(api.send(id,"circle",current.preview.digest),/unsubscribed/);
    assert.equal((await api.view(id,"circle")).preview,null);
    assert.equal(sent.length,1);
  } finally { process.env = env; }
});

test("Branded email drafts bind the preview, contact, offer, and each confirmed send",async()=>{
  const {deps,docs}=fixture();
  const env=process.env;
  process.env={...env,RESEND_API_KEY:"fake",RESEND_FROM:"David <me@example.test>",OUTREACH_POSTAL_ADDRESS:"Example office",CIRCLE_OPERATOR_EMAIL:"admin@example.test"};
  try {
    const circle=deps["@/lib/closingCircle"],outreach=load("src/lib/outreach.ts");
    const mail=load("src/lib/invitation.ts",{"server-only":{},"./outreach":outreach,"./company":company});
    const submitted=[];
    const api=load("src/lib/outreachStore.ts",{
      "server-only":{},"./closingCircle":circle,"./outreach":outreach,
      "./firebaseAdmin":deps["../../../../lib/firebaseAdmin"],"./stripe":{stripe:null},
      "./invitation":{...mail,deliver:async m=>{submitted.push(m);return "receipt-"+submitted.length}}
    });
    const handler=load("src/app/api/admin/contacts/route.ts",{
      "@/lib/closingCircle":circle,"@/lib/invitation":mail,"@/lib/outreachStore":api,
      "@/lib/billingIdentity":{billingIdentity:async()=>({email:"admin@example.test",email_verified:true})}
    }).POST;
    const contact={email:"jordan@example.test",name:"Jordan A",intro:"Nice meeting you.",notes:"PRIVATE",brokerage:"",permission:false};
    const id=await api.save(contact);
    const draft={subject:"Checking in",body:"Hi <script>alert(1)</script>\nSee you soon!"};
    const call=async body=>handler({json:async()=>({id,kind:"note",...body})});
    await assert.rejects(api.compose(id,"note",{...draft,subject:"test\r\nBcc: x@y.com"}),/single-line/);
    await assert.rejects(api.compose(id,"note",{...draft,body:" "}),/message/);
    await api.compose(id,"note",draft);
    const note=(await api.view(id,"note")).preview;
    assert.ok(note.html.includes("&lt;script&gt;alert(1)&lt;/script&gt;<br>"));
    assert.doesNotMatch(note.html,/PRIVATE|<script>|\/r\/|discount|invalid date/i);
    assert.ok(note.text.includes(draft.body));
    assert.match(note.html,/unsubscribe\?key=/);
    await assert.rejects(api.send(id,"note",note.digest),/permission/);
    await api.save({...contact,permission:true},id);
    assert.equal((await call({action:"send",digest:note.digest})).status,400);
    assert.equal(submitted.length,0);
    assert.equal((await call({action:"send",digest:note.digest,confirmed:true})).status,200);
    assert.equal(submitted[0].payload.html,note.html);
    assert.equal(submitted[0].payload.text,note.text);
    await assert.rejects(api.compose(id,"note",draft,note.digest),/changed/);
    await api.compose(id,"note",draft,note.digest,"receipt-1");
    const next=await api.view(id,"note");
    assert.notEqual(next.preview.digest,note.digest);
    assert.equal(next.contact.recent[0].messageId,"receipt-1");
    await assert.rejects(api.send(id,"note",note.digest),/changed/);
    await api.prepare(id,"circle");
    const view=async()=>(await api.view(id,"circle")).preview;
    const original=await view();
    await api.compose(id,"circle",{subject:"Your personal link",body:"Great meeting you!"},original.digest);
    const edited=await view();
    assert.equal(edited.subject,"Your personal link");
    assert.equal(edited.link,original.link);
    assert.ok(edited.html.includes("Great meeting you!"));
    await assert.rejects(api.send(id,"circle",original.digest),/changed/);
    await api.send(id,"circle",edited.digest);
    await api.compose(id,"circle",edited,edited.digest,"receipt-2");
    const again=await view();
    assert.equal(again.link,original.link);
    assert.notEqual(again.digest,edited.digest);
    await api.send(id,"circle",again.digest);
    await assert.rejects(api.send(id,"circle",again.digest),/already sent/);
    assert.equal(submitted.length,3);
    docs.get("privatePrograms/closingCircle/contacts/"+id).optedOut=true;
    await assert.rejects(api.compose(id,"note",draft,next.preview.digest),/unsubscribed/);
    await assert.rejects(api.send(id,"note",next.preview.digest),/unsubscribed/);
  }finally{process.env=env;}
});
