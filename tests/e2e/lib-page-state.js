// What the instance's surroundings put on a page on their own: the release
// feed's update dialog and the server's live events. Helpers of lib.js, which
// exports them.

// settleUpdate keeps the update dialog out of the rest of a context. A dev
// build reads every release as newer than itself, and the page asks once per
// context, as soon as the feed answered: seconds after the login, over
// whatever a check is doing by then. So the answer is awaited here and written
// down as asked about. Where the page was faster, its dialog is closed. The
// status is kept as well: a navigation that aborts the page's own check leaves
// it without one until the next, five minutes later.
async function settleUpdate(page) {
  const asked = await page.evaluate(async () => {
    const status = await fetch("/update/check", { headers: { Accept: "application/json" } }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    if (!status) return false;
    const state = JSON.parse(localStorage.getItem("dc-update") || "{}");
    const settled = !status.available || state.settledVersion === status.latest;
    const noted = status.available ? { prompted: Date.now(), promptedVersion: status.latest, settledVersion: status.latest } : {};
    localStorage.setItem("dc-update", JSON.stringify({ ...state, status, ...noted }));
    return !settled && state.promptedVersion === status.latest;
  });
  if (!asked) return;
  await page.locator(".swal2-cancel").click({ timeout: 8000 });
  await page.waitForSelector(".swal2-container", { state: "detached", timeout: 5000 });
}

// dismissUpdate closes the update dialog if this instance found a newer release.
// A runner that only clicks would hit its backdrop, and the failure looks like
// the form itself is broken. Instances started for a run usually point at a
// stub feed, but the README start command does not, so every runner has to cope.
async function dismissUpdate(page) {
  const cancel = page.locator(".swal2-cancel");
  try {
    await cancel.waitFor({ state: "visible", timeout: 1500 });
  } catch {
    return;
  }
  await cancel.click();
  await page.waitForSelector(".swal2-container", { state: "detached", timeout: 5000 }).catch(() => {});
}

// holdEvents keeps the server's own events of these types from the page until
// its next full load, so a state a check plays with playEvent stands until the
// check read it. The host's readings come every 5s and with every connect.
function holdEvents(page, ...types) {
  return page.evaluate((names) => {
    for (const name of names) {
      window.addEventListener(`dc:${name}`, (event) => { if (!window.__dcPlaying) event.stopImmediatePropagation(); }, true);
    }
  }, types);
}

// playEvent dispatches a server event the way @dc/events does.
function playEvent(page, type, detail) {
  return page.evaluate(([name, data]) => {
    window.__dcPlaying = true;
    try { document.dispatchEvent(new CustomEvent(`dc:${name}`, { detail: data })); } finally { window.__dcPlaying = false; }
  }, [type, detail]);
}

module.exports = { settleUpdate, dismissUpdate, holdEvents, playEvent };
