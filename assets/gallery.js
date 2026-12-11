/* Public gallery: reads the photographs Monu has published and renders them. */
(function () {
  var B = 'https://zsseyuahplvuyjzrzbgj.supabase.co';
  var K = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inpzc2V5dWFocGx2dXlqenJ6YmdqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY5NzAyNjYsImV4cCI6MjExMjU0NjI2Nn0.bd5pk9HuNM-dPj2P1pb4-JeEMgCq54mctL4f2YSAOo8';
  var grid = document.getElementById('gmg');
  var empty = document.getElementById('gal-empty');
  if (!grid || !empty || !window.fetch) return;

  fetch(B + '/rest/v1/photos?select=object_path,width,height&order=created_at.desc', {
    headers: { apikey: K, Authorization: 'Bearer ' + K }
  }).then(function (r) {
    return r.ok ? r.json() : null;
  }).then(function (items) {
    if (!items || !items.length) return;
    grid.innerHTML = items.map(function (p) {
      var url = B + '/storage/v1/object/public/gallery/' + p.object_path;
      return '<figure><img src="' + url + '" alt="Chandelier work by Unicorn Electric &amp; Installer" ' +
        'loading="lazy" decoding="async" width="' + p.width + '" height="' + p.height + '" ' +
        'style="aspect-ratio:' + p.width + '/' + p.height + '"></figure>';
    }).join('');
    grid.hidden = false;
    empty.hidden = true;
  }).catch(function () {
    /* leave the empty state in place */
  });
})();
