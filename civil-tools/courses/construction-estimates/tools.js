// Quantity takeoff tools shared from Concrete and Steel are already tagged with
// 'Construction Estimates' in their `courses` arrays, so they surface automatically
// when filtering by Construction Estimates without duplicating cards in 'All'.
// Add dedicated Construction Estimates formulas to the `tools` array below.
registerCivilCourse({
    name: 'Construction Estimates',
    courses: ['Construction Estimates'],
    tools: [],
});
