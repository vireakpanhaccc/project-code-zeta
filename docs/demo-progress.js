// Sample progress for demo mode (add ?demo to any page address).
// Dates are worked out from today, so the demo streak stays alive.
(function () {
  function weeksAgo(weeks, weekday) {
    var d = new Date();
    var monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));
    var day = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() - weeks * 7 + weekday);
    var mm = String(day.getMonth() + 1).padStart(2, "0");
    var dd = String(day.getDate()).padStart(2, "0");
    return day.getFullYear() + "-" + mm + "-" + dd;
  }
  window.ZETA_DEMO = {
    name: "Vireakpanha",
    done: [
      { level: 0, step: "learn", date: weeksAgo(4, 1) },
      { level: 0, step: "build", date: weeksAgo(3, 2) },
      { level: 0, step: "log", date: weeksAgo(2, 3) },
      { level: 0, step: "boss", date: weeksAgo(2, 4) },
      { level: 1, step: "learn", date: weeksAgo(1, 2) }
    ],
    topics: { "basics.git": weeksAgo(4, 1), "llm.tokens": weeksAgo(1, 3), "basics.docker": weeksAgo(2, 2), "llm.agi": weeksAgo(1, 4) }
  };
})();
