const $ = (id) => document.getElementById(id);
let key = "", draft = null, revision = 0;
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
  $("preview-image").removeAttribute("src");
  $("preview-image").hidden = true;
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
  revision++;
  clearDraft();
  $("image-description").hidden = !$("image").files.length;
  $("items").hidden = $("kind").value !== "item";
  $("money-fields").hidden = $("kind").value !== "money";
};
async function readImage(file, alt) {
  if (!file) return null;
  if (!["image/jpeg", "image/png"].includes(file.type) || file.size > 192 * 1024) throw Error("Choose a JPEG or PNG under 192 KB.");
  const data = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(Error("The selected image could not be opened."));
    reader.readAsDataURL(file);
  });
  const decoded = new Image();
  decoded.src = data;
  await decoded.decode().catch(() => { throw Error("The selected image could not be opened."); });
  if (decoded.naturalWidth > 1600 || decoded.naturalHeight > 1600) throw Error("Use an image at most 1,600 pixels per side.");
  return { data, alt };
}
$("preview").onclick = async () => {
  clearDraft();
  const before = ++revision;
  const gift = $("kind").value === "item" ? {kind:"item",id:$("item").value,amount:Number($("amount").value)} : $("kind").value === "money" ? {kind:"money", amount:Number($("money").value)} : {kind:"shiny-egg"};
  try {
    const image = await readImage($("image").files[0], $("image-alt").value);
    if (before !== revision) return;
    const result = await api("preview", { title:$("title").value, message:$("message").value, audience:$("branch").value, gift, ...(image && {image}) });
    if (before !== revision) return;
    if (image && result.image?.data !== image.data) throw Error("The server didn’t accept the image. Nothing has been sent.");
    draft = result;
    $("preview-title").textContent = draft.title;
    $("preview-message").textContent = draft.message;
    if (draft.image) {
      $("preview-image").src = draft.image.data;
      $("preview-image").alt = draft.image.alt;
      $("preview-image").hidden = false;
    }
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
