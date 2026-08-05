/**
 * REQ-AI-P-1: transparent rule-based priority score.
 * Launches as a plain weighted function (no ML) per the SRS's cold-start
 * constraint — Section "AI Feature Specification". Score is 0-100, higher
 * = more urgent. Swapping in a trained model later (REQ-AI-P-3) only needs
 * to replace this function's body; callers don't change.
 *
 * Weights are placeholders (SRS Appendix C, TBD-2) — tune against real
 * organizational SLA data once available.
 */
function computePriorityScore({ deadline, manualPriority, equipmentCriticality = "MEDIUM" }) {
  const now = new Date();
  const hoursToDeadline = (new Date(deadline) - now) / (1000 * 60 * 60);

  // Deadline proximity: closer deadline -> higher score (capped 0-50)
  let deadlineScore;
  if (hoursToDeadline <= 0) deadlineScore = 50; // already overdue
  else if (hoursToDeadline < 24) deadlineScore = 45;
  else if (hoursToDeadline < 72) deadlineScore = 30;
  else if (hoursToDeadline < 168) deadlineScore = 15;
  else deadlineScore = 5;

  // Equipment criticality (0-30)
  const criticalityMap = { HIGH: 30, MEDIUM: 15, LOW: 5 };
  const criticalityScore = criticalityMap[equipmentCriticality] ?? 15;

  // Manually-set priority as a supervisor override signal (0-20)
  const manualMap = { HIGH: 20, MEDIUM: 10, LOW: 0 };
  const manualScore = manualMap[manualPriority] ?? 10;

  const total = deadlineScore + criticalityScore + manualScore;
  return Math.min(100, Math.round(total));
}

module.exports = { computePriorityScore };
