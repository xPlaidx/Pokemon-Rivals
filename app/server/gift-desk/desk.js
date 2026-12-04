const $ = (id) => document.getElementById(id);
let key = "", draft = null;
const status = (text) => { $("status").textContent = text; };
async function api(endpoint, body) {
  const response = await fetch("/gift-desk/" + endpoint, {
    method: body ? "POST" : "GET", cache: "no-store",
    headers: { Authorization: "Bearer " + key, ...(body ? {"Content-Type":"application/json"} : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const data = await response.json();
  if (!response.ok) throw Error(data.error || "The request didn’t complete.");
  return data;
}
function clearDraft() {
  draft = null;
  $("review").hidden = true;
  $("confirmed").checked = false;
  $("send").disabled = true;
}
$("unlock").onclick = async () => {
  key = $("key").value.trim(); $("key").value = "";
  try {
    const items = await api("options");
    $("item").replaceChildren(...items.map(({id,name}) => new Option(name,id)));
    $("composer").hidden = false;
    status("Gift Desk unlocked for this tab.");
  } catch (error) { key = ""; $("composer").hidden = true; clearDraft(); status(error.message); }
};
$("composer").oninput = () => {
  clearDraft();
  $("items").hidden = $("kind").value !== "item";
  $("money-fields").hidden = $("kind").value !== "money";
};
$("preview").onclick = async () => {
  clearDraft();
  const gift = $("kind").value === "item" ? {kind:"item",id:$("item").value,amount:Number($("amount").value)} : $("kind").value === "money" ? {kind:"money", amount:Number($("money").value)} : {kind:"shiny-egg"};
  const signature = () => ["title","message","kind","item","amount","money","branch"].map(id => $(id).value).join("\u0000");
  const before = signature();
  try {
    const result = await api("preview", { title:$("title").value, message:$("message").value, audience:$("branch").value, gift });
    if (signature() !== before) return;
    draft = result;
    $("preview-title").textContent = draft.title;
    $("preview-message").textContent = draft.message;
    $("preview-item").textContent = `×${draft.gift.amount} ${draft.gift.name}`;
    const label = { all:"All existing accounts", beta:"Beta", main:"Main" }[draft.audience];
    $("audience").textContent = `${label} · ${draft.recipients} eligible account(s). This preview expires in 15 minutes.`;
    $("review").hidden = false;
    status("Preview only. Nothing has been sent.");
  } catch (error) { status(error.message); }
};
$("confirmed").onchange = () => { $("send").disabled = !draft?.recipients || !$("confirmed").checked; };
$("send").onclick = async () => {
  if (!draft || !$("confirmed").checked) return;
  const id = draft.id;
  $("send").disabled = true;
  try {
    const sent = await api("send", {id, confirm:true});
    if (draft?.id === id) clearDraft();
    status(`Sent once to ${sent.recipients} account(s). Reference: ${sent.id}`);
  } catch (error) {
    if (draft?.id === id) $("send").disabled = false;
    status(error.message + " Retry this same preview to avoid sending twice.");
  }
};
