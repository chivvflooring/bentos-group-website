// Optional project photos for the estimate form.
// Photos are shrunk on the visitor's phone before sending, so even large
// camera pictures upload quickly. Nothing is stored; photos are only sent
// with the request when the visitor presses Submit.
(function () {
  const MAX_PHOTOS = 5;
  const MAX_TOTAL_BYTES = 3000000;
  const photos = [];
  let pending = Promise.resolve();

  function base64Bytes(content) {
    return Math.floor(content.length * 3 / 4);
  }

  function totalBytes() {
    return photos.reduce((sum, photo) => sum + base64Bytes(photo.content), 0);
  }

  function loadImage(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const image = new Image();
      image.onload = () => resolve({ image, url });
      image.onerror = () => { URL.revokeObjectURL(url); reject(new Error('unreadable')); };
      image.src = url;
    });
  }

  async function shrink(file, maxSide, quality) {
    const { image, url } = await loadImage(file);
    try {
      const scale = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', quality);
      const content = dataUrl.slice(dataUrl.indexOf(',') + 1);
      if (!content) throw new Error('unreadable');
      return { content, preview: dataUrl };
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  function init() {
    const input = document.getElementById('project-photos');
    const previews = document.getElementById('photo-previews');
    const status = document.getElementById('photo-status');
    const form = document.getElementById('reformaForm');
    if (!input || !previews || !status || !form) return;

    function render(message) {
      previews.textContent = '';
      photos.forEach((photo, index) => {
        const figure = document.createElement('figure');
        const img = document.createElement('img');
        img.src = photo.preview;
        img.alt = 'Project photo ' + (index + 1);
        const remove = document.createElement('button');
        remove.type = 'button';
        remove.textContent = '✕';
        remove.setAttribute('aria-label', 'Remove photo ' + (index + 1));
        remove.addEventListener('click', () => {
          photos.splice(index, 1);
          render(photos.length ? photos.length + ' photo(s) added.' : 'Photo removed.');
          input.focus();
        });
        figure.append(img, remove);
        previews.appendChild(figure);
      });
      status.textContent = message || (photos.length ? photos.length + ' of ' + MAX_PHOTOS + ' photos added.' : '');
    }

    async function addFiles(files) {
      let skipped = 0;
      for (const file of files) {
        if (photos.length >= MAX_PHOTOS) { skipped++; continue; }
        if (!/^image\//.test(file.type || 'image/')) { skipped++; continue; }
        try {
          let photo = await shrink(file, 1600, 0.8);
          if (totalBytes() + base64Bytes(photo.content) > MAX_TOTAL_BYTES) photo = await shrink(file, 1200, 0.65);
          if (totalBytes() + base64Bytes(photo.content) > MAX_TOTAL_BYTES) { skipped++; continue; }
          photos.push(photo);
        } catch (_) {
          skipped++;
        }
        render('Preparing photos…');
      }
      render(skipped
        ? photos.length + ' photo(s) added. ' + skipped + ' could not be added (limit is ' + MAX_PHOTOS + ' photos). You can also text photos to (678) 571-7028.'
        : '');
    }

    input.addEventListener('change', () => {
      const files = Array.from(input.files || []);
      input.value = '';
      if (!files.length) return;
      status.textContent = 'Preparing photos…';
      pending = pending.then(() => addFiles(files));
    });

    form.addEventListener('reset', () => {
      photos.length = 0;
      render('');
    });
  }

  // Returns the prepared photos once any still being processed are ready.
  window.bentosQuotePhotos = async function () {
    await pending;
    return photos.map((photo) => ({ content: photo.content }));
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
