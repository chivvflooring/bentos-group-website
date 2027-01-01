// Carries the visitor's own budget-helper answers into the estimate form.
// Only empty fields are filled, and the visitor can edit them before sending.
(function () {
  if (new URLSearchParams(location.search).get('source') !== 'project-budget-helper') return;
  let plan;
  try { plan = JSON.parse(sessionStorage.getItem('bentos_budget_plan')); } catch (_) { return; }
  const notes = document.getElementById('notes'), budget = document.getElementById('budget');
  if (!plan || !notes || !budget) return;
  if (!notes.value && typeof plan.notes === 'string') notes.value = plan.notes.slice(0, 300);
  const limits = [5000, 20000, 50000, 150000, 300000, 700000, 2000000];
  const index = limits.findIndex(limit => plan.budget < limit);
  const choices = [...budget.options].filter(option => option.value);
  if (!budget.value && plan.budget > 0 && index >= 0) choices[index].selected = true;
})();
