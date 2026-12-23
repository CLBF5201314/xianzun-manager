'use strict';

// Separate fetching the manifest, downloading the installer, presenting a
// reminder and installing. Installation always follows an explicit user action.
function createUpdatePolicy({ updates, cfg, save, clock = Date.now }) {
  const seen = new Set();
  const key = s => s.status + '/' + s.version;
  const skipped = s => cfg.skippedUpdate === s.version;
  function enabled() { return cfg.prefs.autoUpdate || cfg.prefs.updateReminder; }
  function mayNotify(s) {
    if (!cfg.prefs.updateReminder || skipped(s)) return false;
    return s.status === 'ready' || (s.status === 'available' && !cfg.prefs.autoUpdate);
  }
  function claim(version, status) {
    const s = updates.getState();
    if (s.version !== version || s.status !== status || !mayNotify(s) || seen.has(key(s))) return false;
    if (cfg.remindLater?.version === s.version && cfg.remindLater.until > clock()) return false;
    seen.add(key(s));
    return true;
  }
  function markSeen(version, status) {
    const s = updates.getState();
    if (s.version === version && s.status === status && ['available','ready'].includes(s.status)) seen.add(key(s));
  }
  function release(version, status) {
    const s = updates.getState();
    if (s.version === version && s.status === status) seen.delete(key(s));
  }
  function dismiss(action, version) {
    const s = updates.getState();
    if (s.version !== version || !['available','ready'].includes(s.status)) return false;
    if (action === 'skip') {
      cfg.skippedUpdate = s.version;
      delete cfg.remindLater;
    } else if (action === 'later') {
      cfg.remindLater = { version:s.version, until:clock()+24*60*60*1000 };
      seen.delete(key(s));
    } else return false;
    save();
    if (action === 'skip') updates.dismiss();
    return true;
  }
  async function check(manual = false) {
    if (!manual && !enabled()) return updates.getState();
    if (manual && (cfg.skippedUpdate || cfg.remindLater)) {
      delete cfg.skippedUpdate;
      delete cfg.remindLater;
      save();
    }
    const s = await updates.check();
    // Preferences can change while the remote check is in flight.
    if (s.status === 'available' && skipped(s)) return updates.dismiss();
    if (s.status === 'available' && cfg.prefs.autoUpdate) return updates.download();
    return updates.getState();
  }
  function changed(pref) {
    if (!enabled()) return;
    const s = updates.getState();
    if (pref === 'updateReminder' && cfg.prefs.updateReminder) seen.delete(key(s));
    if (pref === 'autoUpdate' && cfg.prefs.autoUpdate && s.status === 'available' && !skipped(s)) return updates.download();
    if (s.status === 'idle' || s.status === 'error' || s.status === 'current') return check();
  }
  return { check, claim, dismiss, markSeen, changed, release };
}
module.exports = { createUpdatePolicy };
