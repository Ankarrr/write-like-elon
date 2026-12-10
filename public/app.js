const $ = id => document.getElementById(id);
const wave = document.querySelector(".wave");
for (let i = 0; i < 46; i++) {
  const bar = document.createElement("i");
  const t = i / 45;
  bar.style.height = (5 + Math.sin(Math.PI*t)**.7 * (12 + 54 * Math.cos(t*13)**2)) + "px";
  wave.append(bar);
}
let busy = false;
$("example").onclick = () => {
  $("question").value = "I have a prototype and one week before launch. What should I focus on first?";
  $("question").setCustomValidity("");
  $("question").focus();
};
function finish(message) {
  busy = false;
  $("generate").disabled = false;
  $("generate").lastChild.textContent = " Draw a reply";
  $("status").textContent = message;
  $("studio").removeAttribute("aria-busy");
  $("copy").disabled = !$("draft").innerText.trim();
}
$("studio").onsubmit = async event => {
  event.preventDefault();
  if (busy) return;
  const question = $("question").value.trim();
  if (!question) {
    $("question").setCustomValidity("Enter your question.");
    $("question").reportValidity();
    return;
  }
  busy = true;
  $("generate").disabled = true;
  $("generate").lastChild.textContent = " Drawing…";
  $("status").textContent = "Drawing a voice…";
  $("studio").setAttribute("aria-busy","true");
  try {
    const response = await fetch("/api/answer", {
      method: "POST",
      headers: {"Content-Type":"application/json"},
      body: JSON.stringify({question})
    });
    const data = await response.json();
    if (!response.ok) { finish(data.error || "Couldn’t generate an answer. Try again."); return; }
    $("draft").textContent = data.answer;
    $("author").textContent = data.name;
    $("reply-title").textContent = data.name + "’s reply";
    $("portrait").src = data.voice + ".webp";
    $("quote-card").hidden = false;
    $("empty").hidden = true;
    finish("Quote ready");
    if (matchMedia("(max-width:620px)").matches) $("draft").scrollIntoView({block:"center"});
  } catch { finish("Couldn’t reach the answer service. Refresh the page and try again."); }
};
$("question").oninput = () => $("question").setCustomValidity("");
$("draft").oninput = () => { $("copy").disabled = !$("draft").innerText.trim(); $("status").textContent = ""; };
$("copy").onclick = async () => {
  try {
    const text = $("draft").innerText.trim();
    await navigator.clipboard.writeText("“" + text + "”\n— AI-generated, inspired by " + $("author").textContent);
    $("status").textContent = "Copied to clipboard";
  } catch {
    const range = document.createRange();
    range.selectNodeContents($("quote-card"));
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    $("status").textContent = "Quote selected. Use your device’s Copy command.";
  }
};
$("credits").onclick = async () => {
  $("photos").showModal();
  if ($("sources").children.length) return;
  const credits = await (await fetch("portraits.json")).json();
  for (const [name,[artist,license,licenseUrl],source] of credits) {
    const item = document.createElement("li");
    const photo = document.createElement("a");
    photo.href = source; photo.textContent = name.replaceAll("_"," ");
    const terms = document.createElement(licenseUrl ? "a" : "span");
    if (licenseUrl) terms.href = licenseUrl;
    terms.textContent = license;
    item.append(photo, " · " + artist + " · ", terms);
    $("sources").append(item);
  }
};
