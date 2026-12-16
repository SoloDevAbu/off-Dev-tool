import unittest
from unittest.mock import patch

from check import budgets, evaluate


class GuardTests(unittest.TestCase):
    def test_reviewed_limits(self):
        browser = dict(entryBytes=400000, totalBytes=5500000, external=[], history=[dict(workers=0)])
        runs = [dict(startup=value, type=[15], switch=[25], search=[17],
                     idle=dict(cpu=0.5, rss=100), minimized=None) for value in [450, 250, 230, 3000]]
        native = dict(summary=dict(host='Windows', tree=['app', 'renderer']), runs=runs)
        with patch.dict(budgets['hosts']['Windows'], stable=True):
            self.assertEqual(evaluate(browser, native, None), ([], []))
            for run in runs[1:]:
                run['startup'] = 3000
            failures, _ = evaluate(browser, native, None)
            self.assertEqual(len(failures), 1)
            with patch.dict(budgets['hosts']['Windows'], stable=False):
                failures, warnings = evaluate(browser, native, None)
                self.assertEqual(len(warnings), 1)
                self.assertEqual(failures, [])
                browser.update(entryBytes=800000, external=['unexpected'])
                self.assertEqual(len(evaluate(browser, native, 600000000)[0]), 3)
