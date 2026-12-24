// Records two accounts editing one trip for the README. See CONTRIBUTING.md#screenshots.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

const BASE_URL = "http://localhost:3000";
const OUTPUT = fileURLToPath(new URL("../.github/assets/collaboration.webp", import.meta.url));
const ROME_PLAN_ID = "555386c3-df5b-4032-a4bc-03fdfa952105";
const ACTIVITY = "Rome City Walking Tour";
// Tall enough that the drop target stays clear of the edge, where a drag scrolls the list.
const VIEWPORT = { width: 500, height: 800 };
const FPS = 12;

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
  return { name, client, email, password, id: user.id, frames: [], captions: [], loads: 0 };
}

/** Copies the seeded Rome trip into a new plan, so the shared demo stays as it was. */
async function shareRomeTrip(owner, guest) {
  const { plan, snapshot } = await unwrap(
    admin.from("demo_baseline").select("plan, snapshot").eq("plan_id", ROME_PLAN_ID).single()
  );
  const { days } = snapshot.state;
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
  await unwrap(owner.client.rpc("add_plan_member_by_email", { _plan_id: planId, _email: guest.email }));
  return planId;
}

async function openTrip(browser, person, planId) {
  const context = await browser.newContext({
    viewport: VIEWPORT,
    deviceScaleFactor: 2,
    locale: "en-US",
    colorScheme: "light",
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

async function edit(ana, bruno) {
  const start = async (person) =>
    person.page.screencast.start({
      size: { width: VIEWPORT.width * 2, height: VIEWPORT.height * 2 },
      quality: 95,
      onFrame: ({ data }) => person.frames.push({ time: Date.now(), data }),
    });
  await Promise.all([start(ana), start(bruno)]);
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
  await ana.page.waitForTimeout(4000);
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

/** Puts both recordings on one clock and encodes them. */
async function render(browser, people) {
  const directory = await mkdtemp(join(tmpdir(), "turistar-recording-"));
  try {
    const page = await browser.newPage({
      viewport: { width: VIEWPORT.width * 2 + 40, height: VIEWPORT.height + 74 },
      deviceScaleFactor: 1.5,
    });
    await page.setContent(`
      <style>
        body { margin: 0; padding: 12px; display: flex; gap: 16px; background: #e8ebef; font: 16px system-ui, sans-serif; color: #1f2328 }
        figure { margin: 0; width: ${VIEWPORT.width}px }
        figcaption { height: 42px; display: flex; align-items: center; gap: 10px; white-space: nowrap }
        b { padding: 3px 12px; border-radius: 99px; color: #fff; background: #0b63ce }
        figure + figure b { background: #a63d00 }
        img { display: block; width: 100%; height: ${VIEWPORT.height}px; border-radius: 10px; box-shadow: 0 0 0 1px #c4cad1 }
      </style>
      ${people.map(({ name }) => `<figure><figcaption><b>${name}</b><span></span></figcaption><img alt=""></figure>`).join("")}`);

    const begin = Math.max(...people.map(({ captions }) => captions[0].time));
    const end = Math.max(...people.map(({ captions }) => captions.at(-1).time)) + 4000;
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
      const file = join(directory, `${String(index++).padStart(4, "0")}.png`);
      await writeFile(file, await page.screenshot());
    }

    execFileSync("ffmpeg", [
      ...["-y", "-loglevel", "error", "-framerate", String(FPS), "-i", join(directory, "%04d.png")],
      ...["-c:v", "libwebp_anim", "-quality", "85", "-compression_level", "4", "-loop", "0", OUTPUT],
    ]);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

const browser = await chromium.launch();
const people = [];
let planId;

try {
  for (const name of ["Ana", "Bruno"]) people.push(await signUp(name));
  const [ana, bruno] = people;
  planId = await shareRomeTrip(ana, bruno);
  for (const person of people) await openTrip(browser, person, planId);
  await edit(ana, bruno);
  await assertSaved(planId);
  await render(browser, people);
  console.log(".github/assets/collaboration.webp");
} finally {
  await browser.close();
  if (planId) await unwrap(admin.from("plans").delete().eq("id", planId));
  for (const { id } of people) {
    await unwrap(admin.from("profiles").delete().eq("id", id));
    await unwrap(admin.auth.admin.deleteUser(id));
  }
}
