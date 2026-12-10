import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require(
  process.env.PLAYWRIGHT_PACKAGE_PATH ??
    "/tmp/hvac-portal-e2e/node_modules/playwright",
);
const baseUrl = process.env.E2E_BASE_URL ?? "http://127.0.0.1:4173";
const projectRef = "hvac-e2e-mock";
const userId = "00000000-0000-4000-8000-000000000001";
const storageKey = `sb-${projectRef}-auth-token`;

const scenarios = [
  {
    name: "admin: accès à la gestion des utilisateurs",
    roles: ["admin"],
    path: "/app/utilisateurs",
    expected: "/app/utilisateurs",
  },
  {
    name: "secrétaire: refus de la gestion des utilisateurs",
    roles: ["secretaire"],
    path: "/app/utilisateurs",
    expected: "/app/tableau-de-bord",
  },
  {
    name: "technicien: refus de la gestion des utilisateurs",
    roles: ["technicien"],
    path: "/app/utilisateurs",
    expected: "/app/ma-journee",
  },
  {
    name: "employé: refus de la gestion des utilisateurs",
    roles: ["employe"],
    path: "/app/utilisateurs",
    expected: "/app/clients",
  },
  {
    name: "client: redirection vers son portail",
    roles: ["client"],
    path: "/app/utilisateurs",
    expected: "/app/mon-tableau-de-bord",
  },
  {
    name: "technicien + secrétaire: rentabilité refusée sans rôle admin",
    roles: ["technicien", "secretaire"],
    path: "/app/rentabilite",
    expected: "/app/tableau-de-bord",
  },
  {
    name: "admin + technicien: accès autorisé à la rentabilité",
    roles: ["admin", "technicien"],
    path: "/app/rentabilite",
    expected: "/app/rentabilite",
  },
  {
    name: "admin: paramètres de l’entreprise réels",
    roles: ["admin"],
    path: "/app/parametres",
    expected: "/app/parametres",
    expectHeading: true,
  },
  {
    name: "secrétaire: registre des envois réel",
    roles: ["secretaire"],
    path: "/app/envois",
    expected: "/app/envois",
    expectHeading: true,
  },
  {
    name: "technicien: profil personnel réel",
    roles: ["technicien"],
    path: "/app/mon-profil",
    expected: "/app/mon-profil",
    expectHeading: true,
  },
  {
    name: "secrétaire: accès aux paramètres réservé à l’administration",
    roles: ["secretaire"],
    path: "/app/parametres",
    expected: "/app/tableau-de-bord",
  },
  {
    name: "administrateur sans rôle secrétaire: accès aux envois refusé",
    roles: ["admin"],
    path: "/app/envois",
    expected: "/app/tableau-de-bord",
  },
  {
    name: "admin: tableau de bord",
    roles: ["admin"],
    path: "/app/tableau-de-bord",
    expected: "/app/tableau-de-bord",
    expectHeading: true,
  },
  {
    name: "technicien: ma journée",
    roles: ["technicien"],
    path: "/app/ma-journee",
    expected: "/app/ma-journee",
    expectHeading: true,
  },
  {
    name: "admin: boîte de réception des demandes publiques",
    roles: ["admin"],
    path: "/app/demandes",
    expected: "/app/demandes",
    expectHeading: true,
  },
  {
    name: "secrétaire: boîte de réception des demandes publiques",
    roles: ["secretaire"],
    path: "/app/demandes",
    expected: "/app/demandes",
    expectHeading: true,
  },
  {
    name: "admin: page Clients réelle",
    roles: ["admin"],
    path: "/app/clients",
    expected: "/app/clients",
    expectHeading: true,
  },
  {
    name: "admin: page Équipements réelle",
    roles: ["admin"],
    path: "/app/equipements",
    expected: "/app/equipements",
    expectHeading: true,
  },
  {
    name: "admin: page Interventions réelle",
    roles: ["admin"],
    path: "/app/interventions",
    expected: "/app/interventions",
    expectHeading: true,
  },
  {
    name: "admin: page Planning réelle",
    roles: ["admin"],
    path: "/app/planning",
    expected: "/app/planning",
    expectHeading: true,
  },
  {
    name: "admin: page Contrats réelle",
    roles: ["admin"],
    path: "/app/contrats",
    expected: "/app/contrats",
    expectHeading: true,
  },
  {
    name: "admin: page Devis réelle",
    roles: ["admin"],
    path: "/app/documents/devis",
    expected: "/app/documents/devis",
    expectHeading: true,
  },
  {
    name: "admin: page Factures réelle",
    roles: ["admin"],
    path: "/app/documents/facture",
    expected: "/app/documents/facture",
    expectHeading: true,
  },
  {
    name: "secrétaire: accès aux devis",
    roles: ["secretaire"],
    path: "/app/documents/devis",
    expected: "/app/documents/devis",
    expectHeading: true,
  },
  {
    name: "secrétaire: accès aux factures brouillon",
    roles: ["secretaire"],
    path: "/app/documents/facture",
    expected: "/app/documents/facture",
    expectHeading: true,
  },
  {
    name: "technicien: accès aux devis interdit",
    roles: ["technicien"],
    path: "/app/documents/devis",
    expected: "/app/ma-journee",
  },
  {
    name: "admin: entrée Documents redirigée vers les devis",
    roles: ["admin"],
    path: "/app/documents",
    expected: "/app/documents/devis",
    expectHeading: true,
  },
  {
    name: "admin: bon d’intervention redirigé vers les interventions",
    roles: ["admin"],
    path: "/app/documents/bon",
    expected: "/app/interventions",
    expectHeading: true,
  },
  {
    name: "technicien: ancien lien terrain redirigé vers l’intervention",
    roles: ["technicien"],
    path: "/app/terrain/00000000-0000-4000-8000-000000000099/rapport",
    expected: "/app/interventions/00000000-0000-4000-8000-000000000099",
  },
  {
    name: "admin: éditeur du site vitrine réellement accessible",
    roles: ["admin"],
    path: "/app/site-vitrine",
    expected: "/app/site-vitrine",
    expectHeading: true,
  },
  {
    name: "secrétaire: éditeur du site vitrine interdit",
    roles: ["secretaire"],
    path: "/app/site-vitrine",
    expected: "/app/tableau-de-bord",
  },
  {
    name: "secrétaire: checklists techniques",
    roles: ["secretaire"],
    path: "/app/checklists",
    expected: "/app/checklists",
    expectHeading: true,
  },
  {
    name: "secrétaire: gestion des pièces détachées",
    roles: ["secretaire"],
    path: "/app/pieces",
    expected: "/app/pieces",
    expectHeading: true,
  },
  {
    name: "secrétaire: achats et fournisseurs",
    roles: ["secretaire"],
    path: "/app/achats",
    expected: "/app/achats",
    expectHeading: true,
  },
  {
    name: "secrétaire: catalogue des prestations",
    roles: ["secretaire"],
    path: "/app/catalogue-prestations",
    expected: "/app/catalogue-prestations",
    expectHeading: true,
  },
  {
    name: "employé: consultation du planning",
    roles: ["employe"],
    path: "/app/planning",
    expected: "/app/planning",
    expectHeading: true,
  },
  {
    name: "technicien: interventions affectées",
    roles: ["technicien"],
    path: "/app/interventions",
    expected: "/app/interventions",
    expectHeading: true,
  },
  {
    name: "client: appareils",
    roles: ["client"],
    path: "/app/mes-appareils",
    expected: "/app/mes-appareils",
    expectHeading: true,
  },
  {
    name: "client: suivi des travaux",
    roles: ["client"],
    path: "/app/suivi-travaux",
    expected: "/app/suivi-travaux",
    expectHeading: true,
  },
  {
    name: "client: devis",
    roles: ["client"],
    path: "/app/mes-devis",
    expected: "/app/mes-devis",
    expectHeading: true,
  },
  {
    name: "client: factures",
    roles: ["client"],
    path: "/app/mes-factures",
    expected: "/app/mes-factures",
    expectHeading: true,
  },
  {
    name: "client: contrats",
    roles: ["client"],
    path: "/app/mes-contrats",
    expected: "/app/mes-contrats",
    expectHeading: true,
  },
  {
    name: "client: offres",
    roles: ["client"],
    path: "/app/nos-offres",
    expected: "/app/nos-offres",
    expectHeading: true,
  },
  {
    name: "client: demandes",
    roles: ["client"],
    path: "/app/mes-demandes",
    expected: "/app/mes-demandes",
    expectHeading: true,
  },
  {
    name: "client: profil",
    roles: ["client"],
    path: "/app/mon-profil",
    expected: "/app/mon-profil",
    expectHeading: true,
  },
  {
    name: "admin: liste clients sur écran mobile",
    roles: ["admin"],
    path: "/app/clients",
    expected: "/app/clients",
    expectHeading: true,
    viewport: { width: 390, height: 844 },
    assertNoHorizontalOverflow: true,
  },
  {
    name: "client: portail sur écran mobile",
    roles: ["client"],
    path: "/app/mon-tableau-de-bord",
    expected: "/app/mon-tableau-de-bord",
    viewport: { width: 390, height: 844 },
    assertNoHorizontalOverflow: true,
  },
];

const corsHeaders = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, PATCH, DELETE, OPTIONS",
  "access-control-allow-headers":
    "authorization, apikey, content-type, x-client-info, prefer, accept-profile, content-profile",
  "access-control-max-age": "86400",
};

const browser = await chromium.launch({ headless: true });
let passed = 0;

try {
  for (const scenario of scenarios) {
    const context = await browser.newContext(scenario.viewport ? { viewport: scenario.viewport } : {});
    const page = await context.newPage();
    page.on("pageerror", (error) =>
      console.log(`pageerror [${scenario.name}]: ${error.message}`)
    );
    const user = {
      id: userId,
      aud: "authenticated",
      role: "authenticated",
      email: "e2e-user@example.test",
      app_metadata: { provider: "email", providers: ["email"] },
      user_metadata: { prenom: "Test", nom: "E2E" },
      created_at: "2026-01-01T00:00:00.000Z",
      updated_at: "2026-01-01T00:00:00.000Z",
    };
    const session = {
      access_token: "e2e-mock-access-token",
      refresh_token: "e2e-mock-refresh-token",
      token_type: "bearer",
      expires_in: 3600,
      expires_at: Math.floor(Date.now() / 1000) + 3600,
      user,
    };

    await page.route(
      `https://${projectRef}.supabase.co/**`,
      async (route) => {
        const request = route.request();
        const url = new URL(request.url());
        const method = request.method();
        console.log(
          `mock [${scenario.roles.join("+")}] ${method} ${url.pathname}`,
        );

        if (method === "OPTIONS") {
          await route.fulfill({ status: 204, headers: corsHeaders });
          return;
        }

        const headers = {
          ...corsHeaders,
          "content-type": "application/json",
        };
        if (url.pathname === "/auth/v1/user") {
          await route.fulfill({
            status: 200,
            headers,
            body: JSON.stringify(user),
          });
          return;
        }
        if (url.pathname === "/rest/v1/rpc/is_profile_active") {
          await route.fulfill({ status: 200, headers, body: "true" });
          return;
        }
        if (url.pathname === "/rest/v1/user_roles") {
          await route.fulfill({
            status: 200,
            headers,
            body: JSON.stringify(scenario.roles.map((role) => ({ role }))),
          });
          return;
        }
        if (scenario.roles.includes("client") && url.pathname === "/rest/v1/profiles") {
          await route.fulfill({
            status: 200,
            headers,
            body: JSON.stringify({
              prenom: "Test",
              nom: "Client",
              telephone: null,
              actif: true,
              client_id: "00000000-0000-4000-8000-000000000099",
            }),
          });
          return;
        }
        if (scenario.roles.includes("client") && url.pathname === "/rest/v1/clients") {
          await route.fulfill({
            status: 200,
            headers,
            body: JSON.stringify({
              id: "00000000-0000-4000-8000-000000000099",
              display_name: "Client E2E",
              legal_name: null,
              contact_name: "Test Client",
              email: "client@example.test",
              phone: "+33123456789",
              billing_address: null,
              billing_postal_code: null,
              billing_city: "Paris",
              status: "actif",
            }),
          });
          return;
        }
        if (url.pathname.startsWith("/rest/v1/")) {
          await route.fulfill({ status: 200, headers, body: "[]" });
          return;
        }
        if (url.pathname.startsWith("/functions/v1/")) {
          await route.fulfill({
            status: 200,
            headers,
            body: JSON.stringify({ users: [], success: true }),
          });
          return;
        }
        await route.continue();
      },
    );

    await page.addInitScript(
      ({ key, value }) => window.localStorage.setItem(key, JSON.stringify(value)),
      { key: storageKey, value: session },
    );

    await page.goto(`${baseUrl}${scenario.path}`, {
      waitUntil: "domcontentloaded",
    });
    try {
      await page.waitForFunction(
        (expectedPath) => window.location.pathname === expectedPath,
        scenario.expected,
        { timeout: 5000 },
      );
    } catch {
      const actualPath = new URL(page.url()).pathname;
      const bodyText = (await page.locator("body").innerText()).slice(0, 240);
      throw new Error(
        `${scenario.name}: attendu ${scenario.expected}, obtenu ${actualPath}. Page: ${bodyText}`,
      );
    }

    const actualPath = new URL(page.url()).pathname;
    if (actualPath !== scenario.expected) {
      throw new Error(
        `${scenario.name}: attendu ${scenario.expected}, obtenu ${actualPath}`,
      );
    }

    const bodyText = await page.locator("body").innerText();
    const forbiddenDemoText = [
      "MODE DÉMONSTRATION",
      "DONNÉES FICTIVES",
      "VERSION EN CONSTRUCTION",
      "Accès de démonstration",
      "demo@example.invalid",
      "DemoPasswordNotForProduction!",
    ];
    const foundDemoText = forbiddenDemoText.filter((value) =>
      bodyText.toLocaleLowerCase("fr-FR").includes(value.toLocaleLowerCase("fr-FR"))
    );
    if (foundDemoText.length > 0) {
      throw new Error(
        `${scenario.name}: texte de démonstration encore visible: ${foundDemoText.join(", ")}`,
      );
    }

    if (scenario.expectHeading) {
      await page.locator("main h1").first().waitFor({ state: "visible", timeout: 5000 });
    }

    if (scenario.assertNoHorizontalOverflow) {
      const dimensions = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));
      if (dimensions.scrollWidth > dimensions.clientWidth + 1) {
        throw new Error(
          `${scenario.name}: débordement horizontal (${dimensions.scrollWidth}px pour ${dimensions.clientWidth}px).`,
        );
      }
    }

    console.log(`✓ ${scenario.name}`);
    passed += 1;
    await context.close();
  }
  // Public login must never expose the old development-only demo credentials.
  const publicContext = await browser.newContext();
  const publicPage = await publicContext.newPage();
  await publicPage.goto(`${baseUrl}/connexion`, { waitUntil: "domcontentloaded" });
  const loginText = await publicPage.locator("body").innerText();
  for (const forbidden of [
    "Accès de démonstration",
    "demo@example.invalid",
    "DemoPasswordNotForProduction!",
    "MODE DÉMONSTRATION",
  ]) {
    if (loginText.toLocaleLowerCase("fr-FR").includes(forbidden.toLocaleLowerCase("fr-FR"))) {
      throw new Error(`La page de connexion expose encore un accès fictif: ${forbidden}`);
    }
  }
  console.log("✓ Connexion publique sans identifiants de démonstration");
  passed += 1;
  await publicContext.close();

  // Public vitrine smoke tests: routes must render without an authenticated session.
  const publicPages = [
    "/", "/services", "/professionnels", "/particuliers", "/realisations",
    "/conseils", "/a-propos", "/contact", "/mentions-legales", "/confidentialite",
  ];
  for (const path of publicPages) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    const pageErrors = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));
    await page.route(`https://${projectRef}.supabase.co/**`, async (route) => {
      const request = route.request();
      const headers = { ...corsHeaders, "content-type": "application/json" };
      if (request.method() === "OPTIONS") {
        await route.fulfill({ status: 204, headers: corsHeaders });
      } else if (new URL(request.url()).pathname.startsWith("/rest/v1/")) {
        await route.fulfill({ status: 200, headers, body: "[]" });
      } else if (new URL(request.url()).pathname.startsWith("/functions/v1/")) {
        await route.fulfill({ status: 200, headers, body: JSON.stringify({ success: true }) });
      } else {
        await route.fulfill({ status: 200, headers, body: JSON.stringify({}) });
      }
    });
    await page.goto(`${baseUrl}${path}`, { waitUntil: "domcontentloaded" });
    await page.locator("main h1").first().waitFor({ state: "visible", timeout: 7000 });
    if (pageErrors.length) {
      throw new Error(`Erreur JavaScript sur la vitrine ${path}: ${pageErrors.join(" | ")}`);
    }
    const dimensions = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    if (dimensions.scrollWidth > dimensions.clientWidth + 1) {
      throw new Error(`Débordement horizontal sur la vitrine ${path}.`);
    }
    console.log(`✓ Vitrine publique mobile: ${path}`);
    passed += 1;
    await context.close();
  }

  // Public client-area link must open the real login form and recovery route.
  const authNavigationContext = await browser.newContext();
  const authNavigationPage = await authNavigationContext.newPage();
  await authNavigationPage.route(`https://${projectRef}.supabase.co/**`, async (route) => {
    const request = route.request();
    const headers = { ...corsHeaders, "content-type": "application/json" };
    if (request.method() === "OPTIONS") {
      await route.fulfill({ status: 204, headers: corsHeaders });
    } else if (new URL(request.url()).pathname.startsWith("/rest/v1/")) {
      await route.fulfill({ status: 200, headers, body: "[]" });
    } else {
      await route.fulfill({ status: 200, headers, body: JSON.stringify({}) });
    }
  });
  await authNavigationPage.goto(`${baseUrl}/`, { waitUntil: "domcontentloaded" });
  await authNavigationPage.getByRole("link", { name: "Espace client" }).first().click();
  await authNavigationPage.waitForFunction(
    () => window.location.pathname === "/connexion",
    null,
    { timeout: 5000 },
  );
  await authNavigationPage.getByLabel("Adresse e-mail").waitFor({ state: "visible" });
  await authNavigationPage.getByLabel("Mot de passe").waitFor({ state: "visible" });
  await authNavigationPage.getByRole("button", { name: "Se connecter" }).waitFor({ state: "visible" });
  await authNavigationPage.getByRole("link", { name: "Mot de passe oublié ?" }).click();
  await authNavigationPage.waitForFunction(
    () => window.location.pathname === "/mot-de-passe-oublie",
    null,
    { timeout: 5000 },
  );
  await authNavigationPage.getByLabel("Adresse e-mail").waitFor({ state: "visible" });
  await authNavigationPage.getByLabel("Adresse e-mail").fill("client-e2e@example.test");
  const recoveryRequest = authNavigationPage.waitForRequest((request) =>
    request.url().includes("/auth/v1/recover"),
  );
  await authNavigationPage.getByRole("button", { name: "Envoyer le lien" }).click();
  const recoveryRequestDetails = await recoveryRequest;
  const recoverySuccess = authNavigationPage.getByText(/un e-mail vient d'être envoyé/);
  const recoveryError = authNavigationPage.getByRole("alert");
  await recoverySuccess.or(recoveryError).waitFor({ state: "visible", timeout: 5000 });
  if (!(await recoverySuccess.isVisible())) {
    throw new Error(`Password reset UI returned an error: ${await recoveryError.innerText()} (HTTP request: ${recoveryRequestDetails.url()})`);
  }
  console.log("✓ Vitrine → connexion réelle → récupération du mot de passe");
  passed += 1;
  await authNavigationContext.close();

  // Admin client creation: exercise the form, Supabase request and success feedback.
  const crudContext = await browser.newContext();
  const crudPage = await crudContext.newPage();
  const createdClientId = "00000000-0000-4000-8000-000000000099";
  const crudUser = {
    id: userId,
    aud: "authenticated",
    role: "authenticated",
    email: "e2e-admin@example.test",
    app_metadata: { provider: "email", providers: ["email"] },
    user_metadata: { prenom: "Admin", nom: "E2E" },
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-01T00:00:00.000Z",
  };
  const crudSession = {
    access_token: "e2e-mock-access-token",
    refresh_token: "e2e-mock-refresh-token",
    token_type: "bearer",
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    user: crudUser,
  };
  let capturedClientPayload = null;
  await crudPage.route(`https://${projectRef}.supabase.co/**`, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const headers = { ...corsHeaders, "content-type": "application/json" };
    if (request.method() === "OPTIONS") {
      await route.fulfill({ status: 204, headers: corsHeaders });
    } else if (url.pathname === "/auth/v1/user") {
      await route.fulfill({ status: 200, headers, body: JSON.stringify(crudUser) });
    } else if (url.pathname === "/rest/v1/rpc/is_profile_active") {
      await route.fulfill({ status: 200, headers, body: "true" });
    } else if (url.pathname === "/rest/v1/user_roles") {
      await route.fulfill({ status: 200, headers, body: JSON.stringify([{ role: "admin" }]) });
    } else if (url.pathname === "/rest/v1/clients" && request.method() === "POST") {
      capturedClientPayload = request.postDataJSON();
      await route.fulfill({
        status: 201,
        headers: { ...headers, "content-range": "0-0/*" },
        body: JSON.stringify({
          id: createdClientId,
          ...capturedClientPayload,
          status: "actif",
          created_at: "2026-12-10T00:00:00.000Z",
          updated_at: "2026-12-10T00:00:00.000Z",
        }),
      });
    } else if (url.pathname.startsWith("/rest/v1/")) {
      await route.fulfill({ status: 200, headers, body: "[]" });
    } else {
      await route.fulfill({ status: 200, headers, body: JSON.stringify({}) });
    }
  });
  await crudPage.addInitScript(
    ({ key, value }) => window.localStorage.setItem(key, JSON.stringify(value)),
    { key: storageKey, value: crudSession },
  );
  await crudPage.goto(`${baseUrl}/app/clients`, { waitUntil: "domcontentloaded" });
  await crudPage.getByRole("button", { name: "Nouveau client" }).click();
  const clientForm = crudPage.locator("form");
  await clientForm.locator("input").nth(0).fill("Client E2E Test");
  await clientForm.locator("input").nth(2).fill("+33123456789");
  await crudPage.getByRole("button", { name: "Enregistrer le client" }).click();
  await crudPage.getByText("Fiche client enregistrée dans la base de cette entreprise.").waitFor({ state: "visible", timeout: 7000 });
  if (!capturedClientPayload || capturedClientPayload.display_name !== "Client E2E Test" || capturedClientPayload.phone !== "+33123456789") {
    throw new Error("La création client n'a pas envoyé les données attendues à Supabase.");
  }
  console.log("✓ Création client : formulaire, requête Supabase et confirmation");
  passed += 1;
  await crudContext.close();

  // Public intake: validate the mandatory fields and the real function handoff.
  const intakeContext = await browser.newContext();
  const intakePage = await intakeContext.newPage();
  let capturedIntakePayload = null;
  await intakePage.route(`https://${projectRef}.supabase.co/**`, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const headers = { ...corsHeaders, "content-type": "application/json" };
    if (request.method() === "OPTIONS") {
      await route.fulfill({ status: 204, headers: corsHeaders });
    } else if (url.pathname === "/functions/v1/public-intake" && request.method() === "POST") {
      capturedIntakePayload = request.postDataJSON();
      await route.fulfill({ status: 200, headers, body: JSON.stringify({ success: true, request_id: "e2e-request" }) });
    } else if (url.pathname.startsWith("/rest/v1/")) {
      await route.fulfill({ status: 200, headers, body: "[]" });
    } else {
      await route.fulfill({ status: 200, headers, body: JSON.stringify({}) });
    }
  });
  await intakePage.goto(`${baseUrl}/contact`, { waitUntil: "domcontentloaded" });
  const intakeForm = intakePage.getByRole("form", { name: "Formulaire de demande de devis ou d'intervention" });
  await intakeForm.waitFor({ state: "visible" });
  await intakePage.waitForTimeout(750);
  await intakeForm.getByPlaceholder("Votre nom complet").fill("Demande E2E");
  await intakeForm.getByPlaceholder("Indicatif pays + numéro").fill("+33123456789");
  await intakeForm.getByPlaceholder("Ville de l'installation").fill("Paris");
  await intakeForm.getByPlaceholder("Décrivez l'installation, les symptômes, le contexte et vos attentes…").fill("Test automatisé de réception de demande publique.");
  await intakeForm.locator('input[type="checkbox"]').check();
  await intakePage.waitForFunction(() => {
    const submit = document.querySelector('form[aria-label="Formulaire de demande de devis ou d\'intervention"] button[type="submit"]');
    return submit instanceof HTMLButtonElement && !submit.disabled;
  }, { timeout: 5000 });
  await intakeForm.getByRole("button", { name: "Envoyer ma demande" }).click();
  await intakePage.getByText("Demande transmise.").waitFor({ state: "visible", timeout: 7000 });
  if (!capturedIntakePayload || capturedIntakePayload.contactName !== "Demande E2E" || capturedIntakePayload.phone !== "+33123456789" || capturedIntakePayload.consent !== true) {
    throw new Error("Le formulaire public n'a pas transmis les informations attendues à la fonction public-intake.");
  }
  console.log("✓ Formulaire public : validation, consentement et transmission à public-intake");
  passed += 1;
  await intakeContext.close();
} finally {
  await browser.close();
}

console.log(`E2E multi-rôles et parcours réels: ${passed} scénarios réussis.`);
