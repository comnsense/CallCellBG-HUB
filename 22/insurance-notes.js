(() => {
  const guide = document.getElementById('operator-notes');
  const search = document.getElementById('operator-notes-search');
  const status = document.getElementById('operator-notes-status');
  const filters = [...guide.querySelectorAll('[data-note-filter]')];
  const categories = [...guide.querySelectorAll('[data-note-category]')];
  let selected = '';

  function update() {
    const words = search.value.trim().toLocaleLowerCase('bg').split(/\s+/).filter(Boolean);
    let visible = 0;
    for (const category of categories) {
      const title = category.querySelector('summary').textContent.toLocaleLowerCase('bg');
      const entries = [...category.querySelectorAll('.operatorNoteBody p')];
      let hasMatch = false;
      for (const entry of entries) {
        const text = title + ' ' + entry.textContent.toLocaleLowerCase('bg');
        const matches = words.every(word => text.includes(word));
        entry.hidden = !matches;
        hasMatch ||= matches;
      }
      category.hidden = !hasMatch || (selected && category.dataset.noteCategory !== selected);
      if (!category.hidden) {
        visible++;
        if (words.length || selected) category.open = true;
      }
    }
    status.hidden = !words.length && !selected;
    status.textContent = visible ? 'Раздели с резултати: '+visible : 'Няма съвпадения.';
  }

  function select(value) {
    selected = value;
    for (const filter of filters) {
      const active = filter.dataset.noteFilter === selected;
      filter.setAttribute('aria-pressed', String(active));
      filter.classList.toggle('secondary', !active);
    }
    update();
  }

  search.addEventListener('input', update);
  document.addEventListener('hub:show-exclusions', () => {
    search.value = '';
    select('4');
  });
  if(location.hash==='#bg-exclusions') select('4');
  for (const filter of filters) {
    filter.addEventListener('click', () => select(filter.dataset.noteFilter));
  }
  document.querySelector('[data-open-operator-templates]').addEventListener('click', event => {
    event.preventDefault();
    navigate('bg-health');
    search.value = '';
    select('2');
    guide.scrollIntoView({block:'start'});
    search.focus({preventScroll:true});
  });
})();
