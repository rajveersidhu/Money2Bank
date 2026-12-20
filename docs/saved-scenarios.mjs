import { savedScenarioLinks } from "./production-links.mjs";

const list = document.querySelector("#saved-scenarios");
const feedback = document.querySelector("#empty");
let scenarios;
try {
  scenarios = savedScenarioLinks(window.localStorage);
} catch {
  scenarios = [];
}
for (const { type, href } of scenarios) {
  const entry = document.createElement("li");
  const link = document.createElement("a");
  link.href = href;
  link.textContent = `Open saved ${type} scenario`;
  entry.append(link);
  list.append(entry);
}
if (!scenarios.length) feedback.textContent = "This browser has no saved scenarios on this address.";
