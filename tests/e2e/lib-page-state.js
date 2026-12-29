// What the instance's surroundings put on a page on their own: the release
// feed's update dialog. Helpers of lib.js, which exports them.

// settleUpdate keeps the update dialog out of the rest of a context. A dev
// build reads every release as newer than itself, and the page asks once per
// context, as soon as the feed answered: seconds after the login, over
// whatever a check is doing by then. So the answer is awaited here and written
// down as asked about. Where the page was faster, its dialog is closed.
async function settleUpdate(page) {
  const asked = await page.evaluate(async () => {
    const status = await fetch("/update/check", { headers: { Accept: "application/json" } }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    if (!status?.available) return false;
    const state = JSON.parse(localStorage.getItem("dc-update") || "{}");
    if (state.settledVersion === status.latest) return false;
    localStorage.setItem("dc-update", JSON.stringify({ ...state, prompted: Date.now(), promptedVersion: status.latest, settledVersion: status.latest }));
    return state.promptedVersion === status.latest;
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

module.exports = { settleUpdate, dismissUpdate };
