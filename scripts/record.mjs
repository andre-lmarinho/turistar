// Records the README animations: `demo`, `collaboration`, or both. See CONTRIBUTING.md#screenshots.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

import { DEMO_TRIP_ID } from "../src/features/demo/lib/demo.ts";

const BASE_URL = "http://localhost:3000";
const OUTPUT_DIR = new URL("../.github/assets/", import.meta.url);
const ACTIVITY = "Rome City Walking Tour";
const DINNER = "Armando al Pantheon";
// Tall enough that the drop target stays clear of the edge, where a drag scrolls the list.
const PAIR_VIEWPORT = { width: 500, height: 800 };
const DEMO_VIEWPORT = { width: 1040, height: 650 };
const FPS = 12;
// The page backgrounds of GitHub, so that the captions sit on the README itself.
const PAGE = {
  light: { background: "#ffffff", text: "#1f2328", border: "#d0d7de" },
  dark: { background: "#0d1117", text: "#f0f6fc", border: "#3d444d" },
};

// Reads the local stack only, so the script can never create accounts in a hosted project.
const local = JSON.parse(execFileSync("supabase", ["status", "-o", "json"], { encoding: "utf8" }));
assert(["localhost", "127.0.0.1"].includes(new URL(local.API_URL).hostname), "Needs local Supabase.");
const auth = { persistSession: false, autoRefreshToken: false };
const admin = createClient(local.API_URL, local.SERVICE_ROLE_KEY, { auth });

async function unwrap(request) {
  const { data, error } = await request;
  if (error) throw error;
  return data;
}

async function signUp(name) {
  const client = createClient(local.API_URL, local.ANON_KEY, { auth });
  const suffix = randomUUID().slice(0, 8);
  const email = `${name.toLowerCase()}-${suffix}@example.test`;
  const password = `Test-${randomUUID()}!`;
  const options = { data: { username: `${name.toLowerCase()}-${suffix}` } };
  const { user } = await unwrap(client.auth.signUp({ email, password, options }));
  const face = { display_name: name, avatar_url: `/demo-${name.toLowerCase()}.svg` };
  await unwrap(admin.from("profiles").update(face).eq("id", user.id));
  return { name, client, email, password, id: user.id, frames: [], captions: [], loads: 0 };
}

/** Copies the seeded Rome trip into a new plan, so the shared demo stays as it was. */
async function copyRomeTrip(owner, omitted) {
  const { plan, snapshot, budget } = await unwrap(
    admin.from("demo_baseline").select("plan, snapshot, budget").eq("plan_id", DEMO_TRIP_ID).single()
  );
  const { days } = snapshot.state;
  for (const day of days) day.activities = day.activities.filter(({ title }) => !omitted.includes(title));
  const { result_plan_id: planId } = await unwrap(
    owner.client
      .rpc("create_full_plan", {
        _title: plan.title,
        _dest_name: plan.destination_name,
        _dest_country: plan.destination_country,
        _dest_lat: plan.latitude,
        _dest_long: plan.longitude,
        _start_date: days[0].id,
        _end_date: days.at(-1).id,
      })
      .single()
  );
  await unwrap(admin.from("plan_snapshots").update(snapshot).eq("plan_id", planId));
  const entries = budget.map(({ id: _, ...entry }) => ({ ...entry, plan_id: planId }));
  await unwrap(admin.from("budget_entries").insert(entries));
  return planId;
}

async function openTrip(browser, person, planId, viewport, colorScheme = "light") {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: 2,
    locale: "en-US",
    colorScheme,
  });
  const page = await context.newPage();
  person.page = page;

  await page.goto(`${BASE_URL}/login`, { waitUntil: "networkidle" });
  await page.getByLabel("Email").fill(person.email);
  await page.locator("#login-password").fill(person.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL("**/u/**");
  await page.goto(`${BASE_URL}/p/${planId}`, { waitUntil: "networkidle" });
  await page.addStyleTag({ content: "nextjs-portal { display: none }" });

  // Headless Chromium draws no cursor.
  await page.evaluate(() => {
    const cursor = document.createElement("div");
    cursor.innerHTML =
      '<svg width="22" height="22" viewBox="0 0 24 24"><path d="M4 2v18l5-5 3 7 3-1-3-7h7z" fill="#111" stroke="#fff" stroke-width="1.5"/></svg>';
    cursor.style.cssText = "position:fixed;left:-4px;top:-2px;z-index:2147483647;pointer-events:none";
    document.documentElement.append(cursor);
    addEventListener(
      "pointermove",
      (event) => {
        cursor.style.transform = `translate(${event.clientX}px, ${event.clientY}px)`;
      },
      true
    );
  });
  person.at = { x: 420, y: 600 };
  await page.mouse.move(person.at.x, person.at.y);
  page.on("load", () => person.loads++);
}

const say = (person, text) => person.captions.push({ time: Date.now(), text });

async function glide(person, x, y, duration) {
  const { page, at } = person;
  const steps = Math.round(duration / 30);
  for (let step = 1; step <= steps; step++) {
    const progress = (1 - Math.cos((Math.PI * step) / steps)) / 2;
    await page.mouse.move(at.x + (x - at.x) * progress, at.y + (y - at.y) * progress);
    await page.waitForTimeout(20);
  }
  person.at = { x, y };
}

async function centerOf(locator) {
  const box = await locator.boundingBox();
  assert(box, `Not on screen: ${locator}`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

const card = (page, title) => page.getByRole("article").filter({ hasText: title });
const itinerary = (page) => page.getByRole("list", { name: "Days", exact: true }).innerText();

async function startRecording(person) {
  const { width, height } = person.page.viewportSize();
  await person.page.screencast.start({
    size: { width: width * 2, height: height * 2 },
    quality: 95,
    onFrame: ({ data }) => person.frames.push({ time: Date.now(), data }),
  });
}

async function click(person, locator, duration = 600) {
  const { x, y } = await centerOf(locator);
  await glide(person, x, y, duration);
  await person.page.mouse.click(x, y);
}

/** Adds a dinner, then finds it in the itinerary, on the map, and in the budget. */
async function addDinner(ana) {
  const { page } = ana;
  const mode = (name) => page.getByRole("button", { name, exact: true });
  const total = async () =>
    Number(
      (
        await page
          .getByText(/^[\d,]+\.00$/)
          .first()
          .innerText()
      ).replace(/,/g, "")
    );

  await mode("Budget").click();
  const before = await total();
  await mode("Itinerary").click();
  await page.getByText("Day 2", { exact: true }).first().click();
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(1000);

  await startRecording(ana);
  say(ana, "Saturday still needs a dinner");
  await page.waitForTimeout(1300);
  await click(ana, page.getByTestId("add-activity"), 700);
  say(ana, "Search for a place, then set the time and the price");
  const place = page.locator("#activity-place");
  await expect(place).toBeVisible();
  await page.waitForTimeout(300);
  await click(ana, place);
  await page.keyboard.type(DINNER, { delay: 55 });
  const suggestion = page.getByRole("option").first();
  await expect(suggestion).toContainText(DINNER);
  await page.waitForTimeout(500);
  await click(ana, suggestion, 400);
  await expect(page.getByTestId("activity-title")).toHaveValue(DINNER);
  await expect(page.getByText("Loading place details")).toHaveCount(0);

  const startTime = page.locator("#start-time");
  const box = await startTime.boundingBox();
  await glide(ana, box.x + 20, box.y + box.height / 2, 500);
  await page.mouse.click(ana.at.x, ana.at.y);
  await page.keyboard.type("1930", { delay: 130 });
  await expect(startTime).toHaveValue("19:30");
  if (!(await page.locator("#budget").isVisible())) await click(ana, page.getByTestId("activity-details"));
  await click(ana, page.locator("#budget"), 400);
  await page.keyboard.type("90", { delay: 200 });
  await page.waitForTimeout(500);
  await click(ana, page.getByTestId("activity-submit"));

  await expect(card(page, DINNER)).toContainText("19:30");
  await expect(page.locator(`.leaflet-marker-icon[title^="${DINNER}"]`)).toBeVisible();
  say(ana, "It joins the day and the map");
  await page.waitForTimeout(2600);

  await click(ana, mode("Budget"), 800);
  const after = await total();
  assert.equal(after, before + 90, "The budget did not add the dinner.");
  say(ana, `And the total, from $${before.toLocaleString("en-US")} to $${after.toLocaleString("en-US")}`);
  await page.waitForTimeout(3000);
  await page.screencast.stop();
}

async function editTogether(ana, bruno) {
  await Promise.all([startRecording(ana), startRecording(bruno)]);
  say(ana, "");
  say(bruno, "");
  await ana.page.waitForTimeout(1200);

  const source = await centerOf(card(ana.page, ACTIVITY));
  const target = await centerOf(card(ana.page, "Explore the Roman Forum"));
  const startTime = bruno.page.locator("#start-time");

  say(ana, "Drags the walking tour to Saturday");
  say(bruno, "Changes when the same tour starts");
  await Promise.all([
    (async () => {
      await glide(ana, source.x, source.y, 900);
      await ana.page.mouse.down();
      await glide(ana, target.x, target.y, 3200);
      await expect(ana.page.locator("[data-drop-indicator]")).toBeVisible();
    })(),
    (async () => {
      const { x, y } = await centerOf(card(bruno.page, ACTIVITY));
      await glide(bruno, x, y, 700);
      await bruno.page.mouse.click(x, y);
      await expect(startTime).toBeVisible();
      await bruno.page.waitForTimeout(500);
      const box = await startTime.boundingBox();
      await glide(bruno, box.x + 20, box.y + box.height / 2, 600);
      await bruno.page.mouse.click(bruno.at.x, bruno.at.y);
      await bruno.page.keyboard.type("0700", { delay: 220 });
      await expect(startTime).toHaveValue("07:00");
    })(),
  ]);
  await ana.page.waitForTimeout(400);

  // Neither window has the other's edit when it sends its own.
  await Promise.all([ana.page.mouse.up(), bruno.page.keyboard.press("Enter")]);

  for (const { page } of [ana, bruno]) {
    const saturday = page.getByTestId("day-scroll").nth(1);
    await expect(saturday.getByRole("article").first()).toContainText(ACTIVITY);
    await expect(card(page, ACTIVITY)).toContainText("07:00–10:00");
  }
  say(ana, "Got the new time, without a reload");
  say(bruno, "Got the new day, without a reload");
  await ana.page.waitForTimeout(3000);
  await Promise.all([ana.page.screencast.stop(), bruno.page.screencast.stop()]);

  assert.equal(await itinerary(ana.page), await itinerary(bruno.page), "The two windows differ.");
  assert.deepEqual([ana.loads, bruno.loads], [0, 0], "A window reloaded.");
}

/** Checks what Postgres kept, because both windows could agree on an edit that was never saved. */
async function assertSaved(planId) {
  const { state } = await unwrap(admin.from("plan_snapshots").select("state").eq("plan_id", planId).single());
  const saved = state.days[1].activities.find(({ title }) => title === ACTIVITY);
  assert.equal(saved?.startTime, "07:00", "Postgres did not keep both edits.");
}

const latest = (entries, time) => entries.findLast((entry) => entry.time <= time) ?? entries[0];

/** Puts the recordings on one clock and encodes them. */
async function render(browser, people, file, theme = "light") {
  const directory = await mkdtemp(join(tmpdir(), "turistar-recording-"));
  const { width, height } = people[0].page.viewportSize();
  const { background, text, border } = PAGE[theme];
  try {
    const page = await browser.newPage({
      viewport: { width: (width + 16) * people.length - 12, height: height + 46 },
      deviceScaleFactor: 1.5,
    });
    await page.setContent(`
      <style>
        body { margin: 0; padding: 2px; display: flex; gap: 16px; background: ${background}; font: 18px system-ui, sans-serif; color: ${text} }
        figure { margin: 0; width: ${width}px }
        figcaption { height: 42px; display: flex; align-items: center; gap: 10px; white-space: nowrap }
        b { padding: 3px 12px; border-radius: 99px; color: #fff; background: #0b63ce }
        figure + figure b { background: #a63d00 }
        img { display: block; width: 100%; height: ${height}px; border-radius: 10px; box-shadow: 0 0 0 1px ${border} }
      </style>
      ${people.map(({ name }) => `<figure><figcaption>${people.length > 1 ? `<b>${name}</b>` : ""}<span></span></figcaption><img alt=""></figure>`).join("")}`);

    const begin = Math.max(...people.map(({ captions }) => captions[0].time));
    const end = Math.max(...people.map(({ captions }) => captions.at(-1).time)) + 3000;
    let index = 0;
    for (let time = begin; time < end; time += 1000 / FPS) {
      const view = people.map(({ frames, captions }) => ({
        src: `data:image/jpeg;base64,${latest(frames, time).data.toString("base64")}`,
        text: latest(captions, time).text,
      }));
      await page.evaluate(async (view) => {
        for (const [i, { src, text }] of view.entries()) {
          const figure = document.querySelectorAll("figure")[i];
          figure.querySelector("span").textContent = text;
          const image = figure.querySelector("img");
          image.src = src;
          await image.decode();
        }
      }, view);
      await writeFile(join(directory, `${String(index++).padStart(4, "0")}.png`), await page.screenshot());
    }

    execFileSync("ffmpeg", [
      ...["-y", "-loglevel", "error", "-framerate", String(FPS), "-i", join(directory, "%04d.png")],
      ...["-c:v", "libwebp_anim", "-quality", "85", "-compression_level", "4", "-loop", "0"],
      fileURLToPath(new URL(file, OUTPUT_DIR)),
    ]);
    console.log(`.github/assets/${file}`);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

const RECORDINGS = {
  async demo(browser, newPerson, copyTrip) {
    const record = async (theme) => {
      const ana = await newPerson("Ana");
      // Without its dinner, Saturday has room for the one that the demo adds.
      const planId = await copyTrip(ana, ["Dinner at Spaghetteria L'Archeologia"]);
      await openTrip(browser, ana, planId, DEMO_VIEWPORT, theme);
      await addDinner(ana);
      await render(browser, [ana], `itinerary-${theme}.webp`, theme);
    };
    await Promise.all(["light", "dark"].map(record));
  },
  async collaboration(browser, newPerson, copyTrip) {
    const ana = await newPerson("Ana");
    const bruno = await newPerson("Bruno");
    // Without the arrival, Saturday stays clear of the edge of the window.
    const planId = await copyTrip(ana, ["London Gatwick → Rome Fiumicino", "Rome Fiumicino → Roma Termini"]);
    await unwrap(ana.client.rpc("add_plan_member_by_email", { _plan_id: planId, _email: bruno.email }));
    for (const person of [ana, bruno]) await openTrip(browser, person, planId, PAIR_VIEWPORT);
    await editTogether(ana, bruno);
    await assertSaved(planId);
    await render(browser, [ana, bruno], "collaboration.webp");
  },
};

const names = process.argv[2] ? [process.argv[2]] : Object.keys(RECORDINGS);
assert(
  names.every((name) => name in RECORDINGS),
  `Choose one of: ${Object.keys(RECORDINGS).join(", ")}.`
);
const browser = await chromium.launch();
const userIds = [];
const planIds = [];

async function newPerson(name) {
  const person = await signUp(name);
  userIds.push(person.id);
  return person;
}

async function copyTrip(...args) {
  const planId = await copyRomeTrip(...args);
  planIds.push(planId);
  return planId;
}

try {
  for (const name of names) await RECORDINGS[name](browser, newPerson, copyTrip);
} finally {
  await browser.close();
  await unwrap(admin.from("plans").delete().in("id", planIds));
  for (const id of userIds) {
    await unwrap(admin.from("profiles").delete().eq("id", id));
    await unwrap(admin.auth.admin.deleteUser(id));
  }
}
