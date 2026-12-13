import unittest
from model import PerformancePredictor


class TestPerformancePredictor(unittest.TestCase):
    def setUp(self):
        self.predictor = PerformancePredictor()

    def test_high_performer_low_risk(self):
        res = self.predictor.predict(94, 88, 90, 8.9, 0)
        self.assertEqual(res["risk_level"], "low")
        self.assertGreater(res["estimated_score_range"][0], 75)
        self.assertLessEqual(res["estimated_score_range"][1], 100)

    def test_at_risk_student_high_risk(self):
        res = self.predictor.predict(52, 38, 45, 5.1, 3)
        self.assertEqual(res["risk_level"], "high")
        self.assertLess(res["estimated_score_range"][1], 65)


if __name__ == "__main__":
    unittest.main()
