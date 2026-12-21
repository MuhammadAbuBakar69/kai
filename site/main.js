// KAI site — small, dependency free.
document.getElementById("year").textContent = new Date().getFullYear();

// View tabs on the interface preview. Only the first panel has content in this
// static preview, so the others explain themselves instead of pretending.
const panels = {
  orbit: "Orbit: a live view of the active window and the elements KAI can reach.",
  timeline: "Timeline: every action KAI took this session, with the screenshot it saw.",
};
const tabs = [...document.querySelectorAll(".mock-tab")];
const canvas = document.querySelector(".mock-canvas");
const flow = canvas.innerHTML;
tabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    tabs.forEach((t) => t.setAttribute("aria-selected", String(t === tab)));
    const name = tab.dataset.panel;
    if (name === "flow") {
      canvas.innerHTML = flow;
      return;
    }
    canvas.innerHTML =
      '<div style="display:grid;place-items:center;height:100%;min-height:300px">' +
      '<p style="max-width:34ch;text-align:center;font-size:.8rem;color:#5d757e;margin:0">' +
      panels[name] + "</p></div>";
  });
});
