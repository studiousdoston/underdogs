// A copy of the first element of a <template>
function copyTemplate(id) {
  return document.getElementById(id).content.firstElementChild.cloneNode(true);
}
