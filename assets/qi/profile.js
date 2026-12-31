(() => {
  'use strict';
  const one = (q, scope = document) => scope.querySelector(q);
  const all = (q, scope = document) => Array.from(scope.querySelectorAll(q));
  const root = document.documentElement;
  const chinese = () => root.lang === 'zh';
  const nav = one('#menu');
  const toggleMenu = one('.menu-trigger');
  const news = one('#-news');
  const newsToggle = one('#news-toggle');
  const publications = one('#-publications');
  const filters = all('[data-topic]');
  const search = one('#search');
  const papersToggle = one('#papers-toggle');
  const sectionList = all('nav a').map(link => [link, document.getElementById(link.hash.slice(1))]);
  const pageSize = 6;
  let selected = 'all';
  let expanded = false;
  let scheduled = false;

  function setMenu(open) {
    nav.classList.toggle('open', open);
    toggleMenu.setAttribute('aria-expanded', String(open));
    one('use', toggleMenu).setAttribute('href', open ? '#i-close' : '#i-menu');
  }
  toggleMenu.addEventListener('click', () => {
    setMenu(!nav.classList.contains('open'));
    if (nav.classList.contains('open')) one('a',nav).focus({preventScroll:true});
  });
  document.addEventListener('click', e => {
    if (nav.classList.contains('open') && !e.target.closest('.menu-trigger')) setMenu(false);
  });
  document.addEventListener('focusin', e => {
    if (!e.target.closest('.bar')) setMenu(false);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && nav.classList.contains('open')) {
      setMenu(false);
      toggleMenu.focus();
    }
  });

  function updateLocation() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      const top = one('.bar').getBoundingClientRect().height + 65;
      let active = sectionList[0][0];
      sectionList.forEach(([link,section]) => {
        if (section.getBoundingClientRect().top <= top) active = link;
      });
      if (window.scrollY + window.innerHeight >= root.scrollHeight - 3) active = sectionList[sectionList.length - 1][0];
      sectionList.forEach(([link]) => {
        if (link === active) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
    });
  }
  window.addEventListener('scroll', updateLocation, {passive:true});
  window.addEventListener('resize', () => {
    if (window.innerWidth > 840) setMenu(false);
    updateLocation();
  });

  // Only the first group in the current view carries the landscape.
  const months = all('.month',news);
  const newsRows = all('.month li',news);
  const years = all('[data-year]',news);
  const scene = one('.news-scene',news);
  const newsList = one('#news-list');
  const newsClose = one('#news-close');
  let newsView = 'latest';
  function newsStatus() {
    const count = newsRows.filter(r => !r.hidden).length;
    const year = Number(newsView) ? newsView : '';
    one('#news-status').textContent = chinese()
      ? (year ? year + ' 年，' : '') + '显示 ' + count + ' 条动态'
      : (year ? year + ' · ' : '') + count + ' updates';
  }
  function showNews(view, animate = true) {
    newsView = view;
    const full = view === 'all';
    const latest = view === 'latest';
    const first = newsRows[0];
    newsList.classList.remove('enter');
    let shown = 0;
    let index = 0;
    months.forEach(group => {
      const date = one('time',group).dateTime;
      all('li',group).forEach(row => {
        const visible = latest ? shown < 4 : full || date.startsWith(view + '-');
        row.hidden = !visible;
        if (visible) shown++;
      });
      group.hidden = !one('li:not([hidden])',group);
      const lead = !group.hidden && index === 0;
      group.classList.toggle('lead-month',lead);
      if (lead) {
        group.prepend(scene);
        newsList.dataset.tone = (+date.slice(0,4) % 4);
        newsList.classList.toggle('latest', group.contains(first));
      }
      if (!group.hidden) {
        group.style.setProperty('--order',Math.min(4,index));
        index++;
      }
    });
    years.forEach(b => b.setAttribute('aria-pressed',String(b.dataset.year === view)));
    newsToggle.setAttribute('aria-expanded',String(full));
    newsClose.hidden = latest;
    newsStatus();
    if (animate) {
      void newsList.offsetWidth;
      newsList.classList.add('enter');
    }
    updateLocation();
  }
  years.forEach(b => b.addEventListener('click', () => {
    if (newsView !== b.dataset.year) showNews(b.dataset.year);
  }));
  newsToggle.addEventListener('click', () => showNews(newsView === 'all' ? 'latest' : 'all'));
  newsClose.addEventListener('click', () => {
    showNews('latest');
    years[0].focus({preventScroll:true});
    news.scrollIntoView();
  });
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      if (!entries[0].isIntersecting) return;
      newsList.classList.add('enter');
      observer.disconnect();
    },{rootMargin:'0px 0px -12% 0px'});
    observer.observe(newsList);
  }

  // Index all authors, including those in closed disclosure elements.
  const normalize = str => str.toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  const bibliography = one('#bibliography');
  const relatedHeading = one('#related-heading');
  const papers = all('.entry').map(row => {
    const source = ['.venue','h3','.authors'].map(part => one(part,row).textContent);
    const tags = row.dataset.topics.split(' ');
    const related = row.dataset.related === 'true';
    const topics = filters.filter(b => !related && tags.includes(b.dataset.topic))
      .map(b => [one('.en',b).textContent,one('.zh',b).textContent].join(' '));
    const label = [row.id.slice(2),row.dataset.alias,one('h3 a',row).href,one('.pub-links a[href^="https://github.com"]',row)?.getAttribute('href')];
    return {row, tags, related, text:normalize([...source,...topics,...label, related ? 'foundation models 基础模型' : '', '齐弼卿'].join(' '))};
  });
  function refreshPapers() {
    // Separate prior foundation-model work from papers that actually use diffusion.
    const grouping = selected === 'diffusion' ? 'related' : 'default';
    if (grouping !== bibliography.dataset.grouping) {
      bibliography.dataset.grouping = grouping;
      const rows = papers.map(p => p.row);
      if (grouping === 'related') {
        bibliography.append(...rows.filter(r => !r.dataset.related), relatedHeading, ...rows.filter(r => r.dataset.related));
      } else {
        bibliography.append(relatedHeading, ...rows);
      }
    }
    const tokens = normalize(search.value).split(' ').filter(Boolean);
    const limit = !expanded && !tokens.length && selected === 'all';
    let matches = 0, visible = 0;
    for (const paper of papers) {
      const match = (selected === 'all' || paper.tags.includes(selected)) && tokens.every(t => paper.text.includes(t));
      if (match) matches++;
      paper.row.hidden = !match || (limit && matches > pageSize);
      if (!paper.row.hidden) visible++;
    }
    relatedHeading.hidden = selected !== 'diffusion' || !papers.some(p => p.related && !p.row.hidden);
    filters.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.topic === selected)));
    one('#no-papers').hidden = matches > 0;
    papersToggle.hidden = tokens.length > 0 || selected !== 'all' || matches <= pageSize;
    papersToggle.setAttribute('aria-expanded',String(expanded));
    one('#match-total').textContent = matches;
    one('#count').textContent = chinese() ? '显示 '+visible+' / '+papers.length+' 篇' : visible+' of '+papers.length+' papers';
    updateLocation();
  }
  function resetPapers() {
    selected='all';
    search.value='';
    expanded=false;
    refreshPapers();
  }
  filters.forEach(b => b.addEventListener('click', () => {
    selected=b.dataset.topic;
    expanded=false;
    refreshPapers();
  }));
  search.addEventListener('input', () => {
    expanded=false;
    refreshPapers();
  });
  one('#clear').addEventListener('click', () => {
    resetPapers();
    search.focus();
  });
  one('.highlights .more').addEventListener('click', () => {
    selected='all';
    search.value='';
    expanded=true;
    refreshPapers();
  });
  papersToggle.addEventListener('click', () => {
    expanded=!expanded;
    refreshPapers();
    if (expanded) one('h3 a',papers[pageSize].row).focus({preventScroll:true});
    else {
      filters[0].focus({preventScroll:true});
      publications.scrollIntoView();
    }
  });

  // Use the same dialog for both purposes. Full-size diagrams load when readers open a thumbnail.
  const dialog = one('#modal');
  const bio = one('#bio');
  const figure = one('figure',dialog);
  const diagram = one('img',figure);
  const stage = one('.diagram-stage',figure);
  const zoom = one('.zoom',figure);
  function magnify(on) {
    zoom.setAttribute('aria-pressed',String(on));
    stage.scrollTop = 0;
    stage.scrollLeft = 0;
  }
  function showDialog(isBio) {
    bio.hidden = !isBio;
    figure.hidden = isBio;
    dialog.setAttribute('aria-labelledby',isBio ? 'bio-title' : 'figure-title');
    dialog.showModal();
    dialog.scrollTop = 0;
    dialog.scrollLeft = 0;
  }
  if (dialog.showModal) {
    one('.modal-shell').appendChild(bio);
    one('figcaption',figure).id='figure-title';
    one('.bio-link').addEventListener('click', e => {
      e.preventDefault();
      showDialog(true);
    });
    one('.dismiss').addEventListener('click', () => dialog.close());
    one('a[href="#contact"]',bio).addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
    all('.figure-link').forEach(link => link.addEventListener('click', e => {
      if (e.altKey || e.shiftKey || e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      const name = one('h3',link.closest('.entry')).textContent;
      one('figcaption',figure).textContent = name;
      diagram.alt=one('img',link).alt;
      diagram.src=link.href;
      magnify(false);
      showDialog(false);
    }));
    zoom.addEventListener('click', e => {
      const before = diagram.getBoundingClientRect();
      const x = e.detail && before.width ? (e.clientX - before.x) / before.width : .5;
      const y = e.detail && before.height ? (e.clientY - before.y) / before.height : .5;
      const enlarging = zoom.getAttribute('aria-pressed') !== 'true';
      magnify(enlarging);
      if (enlarging) {
        stage.scrollLeft = stage.scrollWidth*x - stage.clientWidth/2;
        stage.scrollTop = stage.scrollHeight*y - stage.clientHeight/2;
      }
    });
    dialog.addEventListener('close', () => diagram.removeAttribute('src'));
  }

  function localize() {
    const zh=chinese();
    newsStatus();
    all('[data-zh]').forEach(el => {
      el.dataset.en ||= el.getAttribute('aria-label');
      el.setAttribute('aria-label',zh ? el.dataset.zh : el.dataset.en);
    });
    all('[data-alt-zh]').forEach(image => {
      image.dataset.altEn ||= image.alt;
      image.alt = zh ? image.dataset.altZh : image.dataset.altEn;
    });
    search.placeholder = zh ? '搜索标题、作者、会议或年份' : 'Title, author, venue or year';
    refreshPapers();
  }
  one('#language').addEventListener('click', () => {
    const anchor = sectionList.find(([link]) => link.hasAttribute('aria-current'))?.[1];
    const y = anchor?.getBoundingClientRect().top;
    root.lang=chinese() ? 'en' : 'zh';
    try { localStorage.setItem('biqing.lang',root.lang); } catch (_) {}
    localize();
    if (anchor && window.scrollY > 0) window.scrollBy(0,anchor.getBoundingClientRect().top-y);
  });

  // Use the original site's linked ClustrMaps image. Leave the stats link
  // usable even if the service is unavailable. Local previews never count.
  const stats = one('#visitors');
  if (stats && location.origin === 'https://biqing-qi.github.io' && window.self === window.top) {
    const requestMap = () => {
      const map = new Image();
      map.alt = '';
      map.decoding = 'async';
      map.referrerPolicy = 'origin';
      map.onload = () => {
        if (map.naturalWidth > 8 && map.naturalHeight > 8) stats.append(map);
      };
      map.src = stats.dataset.map;
    };
    if (document.prerendering) document.addEventListener('prerenderingchange', requestMap, {once:true});
    else requestMap();
  }

  function deepLink() {
    const key = location.hash.slice(1);
    const previous = {
      '-foundation-model':'diffusion','--multi-agents-systems':'agents','-applications':'agents'
    };
    if (Object.hasOwn(previous,key)) {
      search.value='';
      selected=previous[key];
      refreshPapers();
      publications.scrollIntoView();
    } else if (key.startsWith('p-') && document.getElementById(key)?.classList.contains('entry')) {
      selected='all'; search.value=''; expanded=true;
      refreshPapers();
      document.getElementById(key).scrollIntoView();
    } else if (key === 'bio' && dialog.showModal && !dialog.open) {
      showDialog(true);
    } else if (key==='team-members' || key==='foundation-model') {
      if (key==='foundation-model') one('#interns').open=true;
      one('#-teams').scrollIntoView();
    } else if (key==='interns' || key==='former-interns-and-visiting-students') {
      document.getElementById(key).open=true;
    }
  }
  window.addEventListener('hashchange',deepLink);
  showNews('latest',false);
  localize();
  root.classList.add('js');
  deepLink();
  updateLocation();
})();
