/* ============================================================
 * AdManager - JS side of monetisation hooks.
 * On Android it talks to the native AdMob bridge (window.Android).
 * In a desktop browser it is a mock: logs to the console and runs the callbacks.
 * Rules:
 *  - Revive: rewarded ad, max once per round
 *  - 2x gold: rewarded ad on the round-end card
 *  - Interstitial: NEVER while totalGamesPlayed < 3 (also capped natively)
 * ============================================================ */
const AdManager = (() => {
  const native = !!(window.Android && Android.showRewarded);
  let rewardCb = null, interCb = null;

  window.__onReward = ok => { const cb = rewardCb; rewardCb = null; if (cb) cb(!!ok); };
  window.__onLevelEndDone = () => { const cb = interCb; interCb = null; if (cb) cb(); };

  return {
    native,
    rewardedReady() {
      if (native) { try { return Android.rewardedReady(); } catch (e) { return false; } }
      return true;
    },
    /** cb(true) when the reward was earned. */
    showRewarded(placement, cb) {
      console.log('[AdManager] rewarded:', placement);
      if (native) { rewardCb = cb; Android.showRewarded(); return; }
      setTimeout(() => { console.log('[AdManager] mock reward granted:', placement); cb(true); }, 700);
    },
    /** Called once per finished round; may show an interstitial, then cb(). */
    roundEnd(totalGamesPlayed, cb) {
      if (totalGamesPlayed < 3) { console.log('[AdManager] interstitial skipped (first 3 rounds)'); cb(); return; }
      if (native) { interCb = cb; Android.levelEnd(totalGamesPlayed); return; }
      console.log('[AdManager] mock interstitial check, rounds =', totalGamesPlayed);
      cb();
    },
    banner(on) { if (native && Android.setBanner) Android.setBanner(on); else console.log('[AdManager] banner', on ? 'on' : 'off'); },
    privacyRequired() { try { return native && Android.privacyRequired(); } catch (e) { return false; } },
    showPrivacy() { if (native) Android.showPrivacy(); },
  };
})();
