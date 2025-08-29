import time
from datetime import datetime
from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.common.exceptions import NoSuchFrameException
from selenium.webdriver.chrome.service import Service
import os

CHROMEDRIVER = os.path.expanduser("~/Documents/coding/chromedriver-139/chromedriver")

opts = Options()
opts.add_experimental_option("debuggerAddress", "localhost:9222")

driver = webdriver.Chrome(
    service=Service(CHROMEDRIVER),
    options=opts
)


# Optional: switch into draft iframe if needed
def maybe_switch_into_draft_iframe():
    try:
        driver.switch_to.default_content()
        iframes = driver.find_elements("css selector", "iframe")
        for i, f in enumerate(iframes):
            driver.switch_to.default_content()
            driver.switch_to.frame(i)
            # try a cheap probe in this frame
            present = driver.execute_script("return !!document.body;")
            # look for any of our selectors
            found = driver.execute_script("""
                const sels = [
                  '.playerinfo__playername',
                  '.player__name',
                  '.player-name',
                  '.draftTable__playerName',
                  '[class*="playerName"]'
                ];
                return sels.some(s => document.querySelector(s));
            """)
            if found:
                return True
    except NoSuchFrameException:
        pass
    driver.switch_to.default_content()
    return False

maybe_switch_into_draft_iframe()

# Inject a MutationObserver once; it will keep a live list without aggressive polling
driver.execute_script("""
(function() {
  if (window.__espnDraftObserverInstalled) return;
  window.__espnDraftObserverInstalled = true;

  const sels = [
    '.playerinfo__playername',
    '.player__name',
    '.player-name',
    '.draftTable__playerName',
    '[class*="playerName"]'
  ];
  const normalize = (s) => (s || '').replace(/\s+/g,' ').trim();

  const names = new Set();

  function collect() {
    for (const sel of sels) {
      for (const el of document.querySelectorAll(sel)) {
        const t = normalize(el.textContent);
        if (t && !/^(Round|Pick|Team|Bye|Pos)$/i.test(t)) names.add(t);
      }
    }
    window.__draftedPlayers = Array.from(names);
  }
  collect();

  const obs = new MutationObserver(() => {
    // Throttle via requestAnimationFrame to avoid storms
    if (window.__collectScheduled) return;
    window.__collectScheduled = true;
    requestAnimationFrame(() => { window.__collectScheduled = false; collect(); });
  });

  obs.observe(document.documentElement || document.body, {subtree:true, childList:true, characterData:true});
})();
""")

seen = set()
print("[info] Watching for drafted players…")

try:
    while True:
        driver.switch_to.default_content()
        # if we were in an iframe, re-enter it:
        maybe_switch_into_draft_iframe()
        players = driver.execute_script("return window.__draftedPlayers || [];")
        new = [p for p in players if p not in seen]
        if new:
            ts = datetime.now().strftime('%H:%M:%S')
            for p in new:
                print(f"[{ts}] NEW: {p}")
                seen.add(p)
        time.sleep(1.5)   # gentle cadence to avoid any load spikes
except KeyboardInterrupt:
    pass
finally:
    # Keep the browser open; do not quit to avoid disconnects.
    # driver.quit()
    pass