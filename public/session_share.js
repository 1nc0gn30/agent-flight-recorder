/**
 * Shareable flight session links: `?session=<id>` deep links.
 * Browser: <script src="session_share.js"></script> exposes window.SessionShare.
 * Node: require('./session_share.js') returns the same API (unit-tested).
 * Session ids are opaque tokens ([A-Za-z0-9_.:-]{1,128}); anything else
 * resolves to null and the page falls back to its default session.
 * Existing params (theme, embed) are preserved when building links.
 */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory();
  } else {
    root.SessionShare = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var ID_RE = /^[A-Za-z0-9_.:-]{1,128}$/;

  function cleanId(value) {
    if (typeof value !== 'string') return null;
    var t = value.trim();
    return ID_RE.test(t) ? t : null;
  }

  function parseSessionQuery(search) {
    try {
      var q = String(search == null ? '' : search);
      if (q.charAt(0) === '?') q = q.slice(1);
      var parts = q.split('&');
      for (var i = 0; i < parts.length; i++) {
        var kv = parts[i].split('=');
        if (kv.length < 2) continue;
        var k = decodeURIComponent(kv[0].replace(/\+/g, ' '));
        if (k !== 'session') continue;
        var v = decodeURIComponent(kv.slice(1).join('=').replace(/\+/g, ' '));
        var clean = cleanId(v);
        if (clean) return clean;
        return null;
      }
      return null;
    } catch (e) {
      return null;
    }
  }

  function buildSessionQuery(search, sessionId) {
    var q = String(search == null ? '' : search);
    if (q.charAt(0) === '?') q = q.slice(1);
    var kept = [];
    var parts = q ? q.split('&') : [];
    for (var i = 0; i < parts.length; i++) {
      var kv = parts[i].split('=');
      var k = '';
      try { k = decodeURIComponent(kv[0].replace(/\+/g, ' ')); } catch (e) { continue; }
      if (k === 'session' || k === '') continue;
      kept.push(parts[i]);
    }
    var clean = cleanId(sessionId);
    if (clean) kept.push('session=' + encodeURIComponent(clean));
    return kept.length ? '?' + kept.join('&') : '';
  }

  return {
    parseSessionQuery: parseSessionQuery,
    buildSessionQuery: buildSessionQuery,
    cleanId: cleanId
  };
});
