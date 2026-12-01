"""Unit tests for the flight session digest aggregator.

100% Python Standard Library — Zero External Dependencies.
"""

from __future__ import annotations

import unittest

from agent_flight_recorder.exporter import session_digest


def _ev(**kw):
    base = {"event_type": "terminal_stdout", "severity": "INFO",
            "offset_ms": 100, "payload": {"tokens_saved": 10}}
    base.update(kw)
    return base


class TestSessionDigest(unittest.TestCase):
    def test_counts_types_severities_tokens_and_span(self):
        out = session_digest([
            _ev(offset_ms=0),
            _ev(event_type="tool_call", severity="WARNING", offset_ms=500, payload={"tokens_saved": 25}),
            _ev(event_type="tool_call", severity="WARNING", offset_ms=1000, payload={}),
        ])
        self.assertEqual(out["event_count"], 3)
        self.assertEqual(out["by_type"], {"tool_call": 2, "terminal_stdout": 1})
        self.assertEqual(out["by_severity"], {"WARNING": 2, "INFO": 1})
        self.assertEqual(out["tokens_saved_total"], 35)
        self.assertEqual(out["span_ms"], 1000.0)

    def test_empty_timeline_is_zeroed(self):
        out = session_digest([])
        self.assertEqual(out, {"event_count": 0, "by_type": {},
                               "by_severity": {}, "tokens_saved_total": 0, "span_ms": 0.0})

    def test_missing_fields_default_safely(self):
        out = session_digest([{}, {"event_type": None}, {"severity": "warn"}])
        self.assertEqual(out["event_count"], 3)
        self.assertEqual(out["by_type"]["unknown"], 3)
        self.assertEqual(out["by_severity"]["WARN"], 1)
        self.assertEqual(out["tokens_saved_total"], 0)

    def test_garbage_values_never_raise(self):
        out = session_digest([None, "junk", 42,
                              _ev(offset_ms="fast", payload={"tokens_saved": "lots"})])
        self.assertEqual(out["event_count"], 1)
        self.assertEqual(out["tokens_saved_total"], 0)
        self.assertEqual(out["span_ms"], 0.0)

    def test_negative_tokens_clamp_to_zero(self):
        out = session_digest([_ev(payload={"tokens_saved": -50})])
        self.assertEqual(out["tokens_saved_total"], 0)

    def test_single_event_span_is_zero(self):
        out = session_digest([_ev(offset_ms=250)])
        self.assertEqual(out["span_ms"], 0.0)


if __name__ == "__main__":
    unittest.main()
