(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var store = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) { } }
  };

  var root = document.documentElement;
  var themeMeta = $('meta[name="theme-color"]');

  /* ---------- Application State ---------- */
  var state = {
    data: null,
    fileName: '',
    byteSize: 0,
    humanKeys: true,
    showEmpty: true,
    rawLookup: {},
    activeRawEntry: null
  };
  var rawCounter = 0;

  /* ---------- Theme Toggle ---------- */
  function setTheme(t) {
    var isDark = t === 'dark';
    if (isDark) root.setAttribute('data-theme', 'dark'); else root.removeAttribute('data-theme');
    if (themeMeta) themeMeta.setAttribute('content', isDark ? '#0b1120' : '#3b5bdb');
    $$('.js-theme').forEach(function (b) {
      var moon = $('.icon-moon', b), sun = $('.icon-sun', b), lbl = $('.js-theme-label', b);
      if (moon) moon.hidden = isDark;
      if (sun) sun.hidden = !isDark;
      if (lbl) lbl.textContent = isDark ? 'Light' : 'Dark';
      b.setAttribute('aria-label', isDark ? 'Switch to light theme' : 'Switch to dark theme');
    });
  }
  setTheme(root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light');
  $$('.js-theme').forEach(function (b) {
    b.addEventListener('click', function () {
      var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      setTheme(next);
      store.set('theme', next);
    });
  });

  /* ---------- Helpers & Safe Escaping ---------- */
  function esc(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatKey(k) {
    if (!state.humanKeys) return String(k);
    return String(k)
      .replace(/[_-]+/g, ' ')
      .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
      .replace(/\b\w/g, function (c) { return c.toUpperCase(); })
      .replace(/\b(Url|Id|Api|Sql|Db|Css|Html|Js|Json|Ai|Ml|Cli|Rbac|Ood|Rls|Smtp|Http|Https)\b/gi, function (m) { return m.toUpperCase(); });
  }

  function formatBytes(bytes) {
    if (!bytes) return '0 B';
    var k = 1024, sizes = ['B', 'KB', 'MB', 'GB'];
    var i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  }

  function isPlainObject(v) {
    return v !== null && typeof v === 'object' && !Array.isArray(v);
  }

  function isPrimitive(v) {
    return v === null || typeof v !== 'object';
  }

  function isEmptyValue(v) {
    if (v === null || v === undefined || v === '') return true;
    if (Array.isArray(v) && v.length === 0) return true;
    if (isPlainObject(v) && Object.keys(v).length === 0) return true;
    return false;
  }

  function appendJsonPath(basePath, key) {
    var k = String(key);
    if (/^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(k)) {
      return basePath + '.' + k;
    }
    return basePath + '["' + k.replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"]';
  }

  function cleanData(node) {
    if (Array.isArray(node)) {
      var arr = [];
      node.forEach(function (item) {
        var cleaned = cleanData(item);
        if (!isEmptyValue(cleaned)) arr.push(cleaned);
      });
      return arr;
    }
    if (isPlainObject(node)) {
      var obj = {};
      Object.keys(node).forEach(function (k) {
        var cleaned = cleanData(node[k]);
        if (!isEmptyValue(cleaned)) obj[k] = cleaned;
      });
      return obj;
    }
    return node;
  }

  function getExportPayload(rawObj) {
    return state.showEmpty ? rawObj : cleanData(rawObj);
  }

  function buildDownloadName(baseName, suffix) {
    var cleanBase = (baseName || 'data').replace(/\.json$/i, '').replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '') || 'data';
    var tag = suffix ? '-' + suffix : '';
    var cleanedFlag = !state.showEmpty ? '-cleaned' : '';
    return cleanBase + tag + cleanedFlag + '.json';
  }

  function triggerJsonDownload(payload, filename) {
    var jsonStr = JSON.stringify(payload, null, 2);
    var blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function countStats(val) {
    var stats = { keys: 0, arrays: 0, objects: 0, primitives: 0 };
    function walk(node) {
      if (Array.isArray(node)) {
        stats.arrays++;
        node.forEach(walk);
      } else if (isPlainObject(node)) {
        stats.objects++;
        var ks = Object.keys(node);
        stats.keys += ks.length;
        ks.forEach(function (k) { walk(node[k]); });
      } else {
        stats.primitives++;
      }
    }
    walk(val);
    return stats;
  }

  function registerRaw(obj, jsonPath, slug) {
    var id = 'raw_' + (++rawCounter);
    state.rawLookup[id] = {
      data: obj,
      path: jsonPath || '$',
      slug: slug || ''
    };
    return id;
  }

  /* ---------- Smart Value Formatter ---------- */
  function renderPrimitiveHTML(val, keyHint) {
    if (val === null) return '<span class="badge b-muted mono">null</span>';
    if (val === undefined) return '<span class="badge b-muted mono">undefined</span>';
    if (typeof val === 'boolean') {
      return val
        ? '<span class="badge b-auto mono">true</span>'
        : '<span class="badge b-muted mono">false</span>';
    }
    if (typeof val === 'number') {
      return '<span class="mono tnum kv-val-num">' + esc(val.toLocaleString()) + '</span>';
    }
    var s = String(val);
    if (s === '') return '<span class="badge b-muted mono">"" (empty)</span>';

    // Hex Color
    if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(s.trim())) {
      return '<span class="swatch-wrap"><span class="swatch" style="background:' + esc(s.trim()) + '"></span><code>' + esc(s.trim()) + '</code></span>';
    }

    // URL
    if (/^(https?:\/\/|mailto:)/i.test(s.trim())) {
      var cleanUrl = s.trim();
      var label = cleanUrl.replace(/^mailto:/i, '');
      return '<a href="' + esc(cleanUrl) + '" target="_blank" rel="noopener noreferrer" class="kv-val-link">' + esc(label) + ' <span aria-hidden="true">↗</span></a>';
    }

    // Email without mailto
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim())) {
      return '<a href="mailto:' + esc(s.trim()) + '" class="kv-val-link">' + esc(s.trim()) + '</a>';
    }

    // Code / CLI / Path hints
    var kh = (keyHint || '').toLowerCase();
    if (/(command|script|branch|node_id|schema|version|hash|sha|color|lang|ext|path)/.test(kh) && s.length < 120) {
      return '<code>' + esc(s) + '</code>';
    }

    return esc(s);
  }

  /* ---------- Recursive JSON Node Renderer ---------- */
  function renderNode(val, keyName, depth, currentPath) {
    var basePath = currentPath || '$';

    if (isPrimitive(val)) {
      return '<div class="kv-val">' + renderPrimitiveHTML(val, keyName) + '</div>';
    }

    if (Array.isArray(val)) {
      if (val.length === 0) {
        return '<span class="badge b-muted mono">[] (0 items)</span>';
      }

      // 1. Array of primitives -> Tag cloud or clean list
      var allPrim = val.every(isPrimitive);
      if (allPrim) {
        var avgLen = val.reduce(function (acc, x) { return acc + String(x).length; }, 0) / val.length;
        var kh = (keyName || '').toLowerCase();
        var isCommands = /(command|install|run|script|step)/.test(kh);
        if (isCommands) {
          var cmdText = val.join('\n');
          return '<div class="code-block"><div class="code-header"><span class="mono">' + esc(formatKey(keyName || 'Commands')) + ' (' + val.length + ')</span><button type="button" class="copy-btn mono" data-copy-text="' + esc(cmdText) + '">Copy</button></div><pre>' + esc(cmdText) + '</pre></div>';
        }
        if (avgLen <= 34 && val.length <= 30) {
          return '<div class="tags">' + val.map(function (item) {
            return '<span class="tag">' + renderPrimitiveHTML(item, keyName) + '</span>';
          }).join('') + '</div>';
        }
        return '<ul class="clean">' + val.map(function (item) {
          return '<li>' + renderPrimitiveHTML(item, keyName) + '</li>';
        }).join('') + '</ul>';
      }

      // 2. Array of uniform flat objects -> Responsive Table
      var allObj = val.every(isPlainObject);
      if (allObj) {
        var colSet = {};
        var hasNested = false;
        val.forEach(function (item) {
          Object.keys(item).forEach(function (k) {
            if (!state.showEmpty && isEmptyValue(item[k])) return;
            colSet[k] = true;
            if (!isPrimitive(item[k])) hasNested = true;
          });
        });
        var cols = Object.keys(colSet);
        if (!hasNested && cols.length > 0 && cols.length <= 8) {
          var useStack = cols.length <= 4;
          var html = '<div class="table-wrap" tabindex="0"><table' + (useStack ? ' class="stack"' : '') + '><thead><tr>';
          cols.forEach(function (c) { html += '<th>' + esc(formatKey(c)) + '</th>'; });
          html += '</tr></thead><tbody>';
          val.forEach(function (row) {
            html += '<tr>';
            cols.forEach(function (c) {
              var cellVal = Object.prototype.hasOwnProperty.call(row, c) ? row[c] : null;
              html += '<td data-label="' + esc(formatKey(c)) + '">' + renderPrimitiveHTML(cellVal, c) + '</td>';
            });
            html += '</tr>';
          });
          html += '</tbody></table></div>';
          return html;
        }

        // 3. Array of rich/nested objects -> Interactive Expandable Cards + Auto Filter Bar
        return renderRichObjectArray(val, keyName, depth, basePath);
      }

      // 4. Mixed array fallback
      return '<div class="array-list">' + val.map(function (item, idx) {
        var itemPath = basePath + '[' + idx + ']';
        return '<div class="card"><h4>Item #' + (idx + 1) + '</h4>' + renderNode(item, keyName, depth + 1, itemPath) + '</div>';
      }).join('') + '</div>';
    }

    // Plain Object
    var keys = Object.keys(val);
    if (keys.length === 0) {
      return '<span class="badge b-muted mono">{} (empty object)</span>';
    }

    var visibleKeys = keys.filter(function (k) {
      return state.showEmpty || !isEmptyValue(val[k]);
    });
    if (visibleKeys.length === 0) {
      return '<span class="badge b-muted mono">All fields empty/null</span>';
    }

    var primKeys = visibleKeys.filter(function (k) { return isPrimitive(val[k]); });
    var complexKeys = visibleKeys.filter(function (k) { return !isPrimitive(val[k]); });

    var out = '';

    if (primKeys.length > 0) {
      var allNumeric = primKeys.length >= 2 && primKeys.every(function (k) { return typeof val[k] === 'number'; });
      if (allNumeric) {
        out += '<div class="stats">';
        primKeys.forEach(function (k) {
          out += '<div class="stat-card"><h3>' + esc(val[k].toLocaleString()) + '</h3><p>' + esc(formatKey(k)) + '</p></div>';
        });
        out += '</div>';
      } else {
        out += '<div class="kv-grid">';
        primKeys.forEach(function (k) {
          var rawStr = val[k] === null ? 'null' : String(val[k]);
          out += '<div class="kv-item">';
          out += '<div class="kv-key"><span>' + esc(formatKey(k)) + '</span><button type="button" class="mini-btn kv-copy-btn" data-copy-text="' + esc(rawStr) + '" title="Copy value">Copy</button></div>';
          out += '<div class="kv-val">' + renderPrimitiveHTML(val[k], k) + '</div>';
          out += '</div>';
        });
        out += '</div>';
      }
    }

    complexKeys.forEach(function (k) {
      var child = val[k];
      var childPath = appendJsonPath(basePath, k);
      var childRawId = registerRaw(child, childPath, k);
      var countTag = Array.isArray(child) ? '<span class="badge b-muted tnum">' + child.length + '</span>' :
        (isPlainObject(child) ? '<span class="badge b-muted tnum">' + Object.keys(child).length + ' keys</span>' : '');
      out += '<div class="sub-block">';
      out += '<div class="sub-title"><span>' + esc(formatKey(k)) + ' ' + countTag + '</span>';
      out += '<button type="button" class="mini-btn mono kv-copy-btn" data-raw-id="' + childRawId + '" data-raw-title="' + esc(formatKey(k)) + '">{ } Raw</button>';
      out += '</div>';
      out += renderNode(child, k, depth + 1, childPath);
      out += '</div>';
    });

    return out;
  }

  /* ---------- Rich Object Array Renderer (Filterable, Searchable, Expandable) ---------- */
  function detectCardMeta(item, index) {
    var titleKeys = ['display_name', 'title', 'name', 'full_name', 'label', 'heading', 'id', 'username', 'date'];
    var title = 'Item #' + (index + 1);
    for (var i = 0; i < titleKeys.length; i++) {
      var tk = titleKeys[i];
      if (item[tk] && typeof item[tk] === 'string') { title = item[tk]; break; }
    }

    var sub = '';
    if (item.overview && isPlainObject(item.overview)) {
      sub = item.overview.tagline || item.overview.description || '';
    }
    if (!sub) {
      var subKeys = ['tagline', 'description', 'bio', 'subtitle', 'summary', 'category', 'role'];
      for (var j = 0; j < subKeys.length; j++) {
        var sk = subKeys[j];
        if (item[sk] && typeof item[sk] === 'string') { sub = item[sk]; break; }
      }
    }

    var badges = [];
    if (item.is_pinned === true) badges.push('<span class="badge b-keep">Pinned</span>');
    if (item.status && typeof item.status === 'string') {
      var st = item.status.toLowerCase();
      var cls = st === 'active' || st === 'completed' ? 'b-auto' : (st === 'wip' || st === 'maintained' ? 'b-warn' : 'b-muted');
      badges.push('<span class="badge ' + cls + '">' + esc(item.status) + '</span>');
    }
    if (item.tech_stack && isPlainObject(item.tech_stack) && item.tech_stack.primary_language) {
      badges.push('<span class="badge b-muted mono">' + esc(item.tech_stack.primary_language) + '</span>');
    } else if (item.language && typeof item.language === 'string') {
      badges.push('<span class="badge b-muted mono">' + esc(item.language) + '</span>');
    }
    if (item.category && typeof item.category === 'string') {
      badges.push('<span class="badge b-muted">' + esc(item.category) + '</span>');
    }

    return { title: title, sub: sub, badges: badges };
  }

  function detectFilterField(items) {
    if (items.length < 3) return null;
    var candidates = ['status', 'category', 'visibility', 'type', 'role', 'mode', 'is_pinned'];
    for (var i = 0; i < candidates.length; i++) {
      var f = candidates[i];
      var vals = {};
      var count = 0;
      items.forEach(function (it) {
        if (Object.prototype.hasOwnProperty.call(it, f) && isPrimitive(it[f]) && it[f] !== null && it[f] !== '') {
          var v = String(it[f]);
          vals[v] = (vals[v] || 0) + 1;
          count++;
        }
      });
      var uniq = Object.keys(vals);
      if (count >= Math.ceil(items.length * 0.6) && uniq.length >= 2 && uniq.length <= 10) {
        return { field: f, counts: vals, values: uniq };
      }
    }
    return null;
  }

  function renderRichObjectArray(items, keyName, depth, basePath) {
    var filterInfo = detectFilterField(items);
    var groupId = 'arr_' + Math.random().toString(36).slice(2, 8);
    var html = '';

    if (filterInfo) {
      html += '<div class="filter-bar" data-group="' + groupId + '">';
      html += '<button type="button" class="filter-btn active" data-filter="all">All (' + items.length + ')</button>';
      filterInfo.values.forEach(function (v) {
        var lbl = filterInfo.field === 'is_pinned' ? (v === 'true' ? 'Pinned' : 'Unpinned') : v;
        html += '<button type="button" class="filter-btn" data-filter="' + esc(v) + '">' + esc(lbl) + ' (' + filterInfo.counts[v] + ')</button>';
      });
      html += '</div>';
    }

    html += '<div class="array-list" id="' + groupId + '">';
    items.forEach(function (item, idx) {
      var meta = detectCardMeta(item, idx);
      var itemPath = (basePath || '$') + '[' + idx + ']';
      var rawId = registerRaw(item, itemPath, meta.title);
      var filterVal = filterInfo && Object.prototype.hasOwnProperty.call(item, filterInfo.field) ? String(item[filterInfo.field]) : '';
      var defaultOpen = items.length <= 2;

      html += '<article class="item-card' + (defaultOpen ? ' open' : '') + '" data-cat="' + esc(filterVal) + '">';
      html += '<div class="item-header" role="button" tabindex="0" aria-expanded="' + String(defaultOpen) + '">';
      html += '<div class="item-title-wrap">';
      html += '<div class="item-badges"><span class="badge b-muted mono">#' + String(idx + 1).padStart(2, '0') + '</span>' + meta.badges.join('') + '</div>';
      html += '<div class="item-title">' + esc(meta.title) + '</div>';
      if (meta.sub) html += '<div class="item-sub">' + esc(meta.sub) + '</div>';
      html += '</div>';
      html += '<div class="item-controls">';
      html += '<button type="button" class="mini-btn mono" data-raw-id="' + rawId + '" data-raw-title="' + esc(meta.title) + '">{ } Raw</button>';
      html += '<span class="chevron" aria-hidden="true">▾</span>';
      html += '</div></div>';
      html += '<div class="item-body">' + renderNode(item, keyName, depth + 1, itemPath) + '</div>';
      html += '</article>';
    });
    html += '</div>';
    return html;
  }

  /* ---------- Top-Level Document Renderer ---------- */
  function renderDocument(data, fileName, byteSize) {
    state.data = data;
    state.fileName = fileName || 'data.json';
    state.byteSize = byteSize || JSON.stringify(data).length;
    state.rawLookup = {};
    rawCounter = 0;

    var docContainer = $('#docContainer');
    var welcomeBox = $('#welcomeBox');
    var navList = $('#nav-list');
    navList.innerHTML = '';

    var stats = countStats(data);
    var rootRawId = registerRaw(data, '$', '');

    // Detect Hero Metadata
    var docTitle = state.fileName;
    var docLead = '';
    var heroPills = ['<span class="pill mono">JSON DOCUMENT</span>'];
    heroPills.push('<span class="pill neutral mono">' + esc(formatBytes(state.byteSize)) + '</span>');
    heroPills.push('<span class="pill neutral mono tnum">' + stats.keys + ' fields</span>');

    if (isPlainObject(data)) {
      if (data.schema_version) heroPills.push('<span class="pill neutral mono">v' + esc(data.schema_version) + '</span>');
      if (data.last_synced) heroPills.push('<span class="pill neutral mono">Synced: ' + esc(data.last_synced) + '</span>');

      if (data.profile && isPlainObject(data.profile)) {
        docTitle = data.profile.display_name || data.profile.name || data.profile.username || docTitle;
        docLead = data.profile.bio || data.profile.description || '';
      } else {
        docTitle = data.display_name || data.title || data.name || docTitle;
        docLead = data.description || data.bio || data.tagline || '';
      }
    } else if (Array.isArray(data)) {
      docTitle = state.fileName + ' (' + data.length + ' items)';
      docLead = 'Root JSON array containing ' + data.length + ' entries.';
    }

    var downloadLabel = state.showEmpty ? 'Download .json' : 'Download Cleaned .json';

    var html = '<header class="hero">';
    html += '<div class="hero-meta-row">' + heroPills.join('') + '</div>';
    html += '<h1>' + esc(docTitle) + '</h1>';
    if (docLead) html += '<p class="lead">' + esc(docLead) + '</p>';
    html += '<div class="hero-actions">';
    html += '<button type="button" class="btn btn-primary" id="docImportBtn">Import Another File</button>';
    html += '<button type="button" class="btn btn-secondary" data-raw-id="' + rootRawId + '" data-raw-title="' + esc(state.fileName) + '">{ } View Full Raw JSON</button>';
    html += '<button type="button" class="btn btn-secondary" id="downloadDocBtn">';
    html += '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>';
    html += '<span>' + downloadLabel + '</span></button>';
    html += '</div></header>';

    // Reader Control Toolbar
    html += '<div class="reader-toolbar">';
    html += '<div class="toolbar-group">';
    html += '<button type="button" class="chip-toggle' + (state.humanKeys ? ' active' : '') + '" id="toggleKeyMode">' + (state.humanKeys ? 'Labels: Human Readable' : 'Labels: exact_json_keys') + '</button>';
    html += '<button type="button" class="chip-toggle' + (state.showEmpty ? ' active' : '') + '" id="toggleEmptyMode">' + (state.showEmpty ? 'Showing Empty / Null' : 'Hiding Empty / Null') + '</button>';
    html += '</div>';
    html += '<div class="toolbar-group">';
    html += '<button type="button" class="chip-toggle" id="expandAllBtn">Expand All Cards</button>';
    html += '<button type="button" class="chip-toggle" id="collapseAllBtn">Collapse All</button>';
    html += '</div></div>';

    // Sections
    var sectionsData = [];

    if (isPlainObject(data)) {
      var rootPrims = {};
      var rootComplex = [];
      Object.keys(data).forEach(function (k) {
        var v = data[k];
        if (!state.showEmpty && isEmptyValue(v)) return;
        if (isPrimitive(v)) {
          rootPrims[k] = v;
        } else {
          rootComplex.push({ key: k, val: v });
        }
      });

      if (Object.keys(rootPrims).length > 0) {
        sectionsData.push({
          id: 'sec-metadata',
          nav: 'Metadata',
          tag: '00 // Root Metadata',
          title: 'Document Metadata & Root Fields',
          val: rootPrims,
          path: '$',
          slug: 'metadata'
        });
      }

      rootComplex.forEach(function (entry, idx) {
        var num = String(idx + 1).padStart(2, '0');
        var countLabel = Array.isArray(entry.val) ? ' (' + entry.val.length + ')' : '';
        sectionsData.push({
          id: 'sec-' + entry.key.replace(/[^a-zA-Z0-9_-]/g, '_'),
          nav: formatKey(entry.key) + countLabel,
          tag: num + ' // ' + entry.key,
          title: formatKey(entry.key) + countLabel,
          val: entry.val,
          path: appendJsonPath('$', entry.key),
          slug: entry.key
        });
      });
    } else {
      sectionsData.push({
        id: 'sec-root',
        nav: 'Data',
        tag: '01 // Root Data',
        title: Array.isArray(data) ? 'Items (' + data.length + ')' : 'Value',
        val: data,
        path: '$',
        slug: 'data'
      });
    }

    sectionsData.forEach(function (sec, idx) {
      var secRawId = registerRaw(sec.val, sec.path, sec.slug);
      html += '<section id="' + esc(sec.id) + '" data-nav="' + esc(sec.nav) + '">';
      html += '<div class="sec-head"><div>';
      html += '<span class="sec-tag mono">' + esc(sec.tag) + '</span>';
      html += '<h2>' + esc(sec.title) + '</h2>';
      html += '</div>';
      html += '<button type="button" class="mini-btn mono" data-raw-id="' + secRawId + '" data-raw-title="' + esc(sec.title) + '">{ } Section JSON</button>';
      html += '</div>';
      html += renderNode(sec.val, sec.id.replace(/^sec-/, ''), 0, sec.path);
      html += '</section>';

      // Build Navbar Item
      var li = document.createElement('li');
      var a = document.createElement('a');
      a.href = '#' + sec.id;
      var numStr = String(idx + 1).padStart(2, '0');
      a.innerHTML = '<span class="nav-num">' + numStr + '</span><span>' + esc(sec.nav) + '</span>';
      li.appendChild(a);
      navList.appendChild(li);
    });

    docContainer.innerHTML = html;
    welcomeBox.hidden = true;
    docContainer.hidden = false;

    $('#brandSub').textContent = state.fileName;
    $('#footerLeft').textContent = 'Loaded: ' + state.fileName + ' (' + formatBytes(state.byteSize) + ')';
    $('#footerRight').textContent = sectionsData.length + ' section(s) · ' + stats.keys + ' total keys';

    wireDynamicInteractions();
    setupScrollSpy();
    if ($('#guide-search').value.trim()) filterAll();
  }

  /* ---------- Interactive Wiring for Rendered Content ---------- */
  function wireDynamicInteractions() {
    var docImport = $('#docImportBtn');
    if (docImport) docImport.addEventListener('click', function () { $('#fileInput').click(); });

    var dlDoc = $('#downloadDocBtn');
    if (dlDoc) {
      dlDoc.addEventListener('click', function () {
        var payload = getExportPayload(state.data);
        triggerJsonDownload(payload, buildDownloadName(state.fileName, ''));
      });
    }

    // Key mode toggle
    var keyToggle = $('#toggleKeyMode');
    if (keyToggle) {
      keyToggle.addEventListener('click', function () {
        state.humanKeys = !state.humanKeys;
        renderDocument(state.data, state.fileName, state.byteSize);
      });
    }

    // Empty mode toggle
    var emptyToggle = $('#toggleEmptyMode');
    if (emptyToggle) {
      emptyToggle.addEventListener('click', function () {
        state.showEmpty = !state.showEmpty;
        renderDocument(state.data, state.fileName, state.byteSize);
      });
    }

    // Expand / Collapse All
    var expBtn = $('#expandAllBtn'), colBtn = $('#collapseAllBtn');
    if (expBtn) expBtn.addEventListener('click', function () {
      $$('.item-card').forEach(function (c) {
        c.classList.add('open');
        var h = $('.item-header', c); if (h) h.setAttribute('aria-expanded', 'true');
      });
    });
    if (colBtn) colBtn.addEventListener('click', function () {
      $$('.item-card').forEach(function (c) {
        c.classList.remove('open');
        var h = $('.item-header', c); if (h) h.setAttribute('aria-expanded', 'false');
      });
    });

    // Item Card Accordion Toggle
    $$('.item-header').forEach(function (hdr) {
      function toggleCard(e) {
        if (e.target.closest('button')) return;
        var card = hdr.closest('.item-card');
        var next = !card.classList.contains('open');
        card.classList.toggle('open', next);
        hdr.setAttribute('aria-expanded', String(next));
      }
      hdr.addEventListener('click', toggleCard);
      hdr.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleCard(e); }
      });
    });

    // Filter bars
    $$('.filter-bar').forEach(function (bar) {
      var btns = $$('.filter-btn', bar);
      var groupId = bar.getAttribute('data-group');
      var container = document.getElementById(groupId);
      if (!container) return;
      var cards = $$('.item-card', container);
      btns.forEach(function (btn) {
        btn.addEventListener('click', function () {
          var f = btn.getAttribute('data-filter');
          btns.forEach(function (b) { b.classList.toggle('active', b === btn); });
          cards.forEach(function (c) {
            var match = f === 'all' || c.getAttribute('data-cat') === f;
            c.toggleAttribute('hidden', !match);
          });
        });
      });
    });

    // Copy buttons
    $$('[data-copy-text]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        var txt = btn.getAttribute('data-copy-text') || '';
        var orig = btn.textContent;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(txt).then(function () {
            btn.textContent = 'Copied!';
            setTimeout(function () { btn.textContent = orig; }, 1400);
          });
        }
      });
    });

    // Raw JSON modal triggers (with JSONPath breadcrumb & cleaned export support)
    $$('[data-raw-id]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        var id = btn.getAttribute('data-raw-id');
        var title = btn.getAttribute('data-raw-title') || 'Raw JSON';
        var entry = state.rawLookup[id];
        if (!entry) return;
        var exportObj = getExportPayload(entry.data);
        state.activeRawEntry = {
          payload: exportObj,
          path: entry.path,
          slug: entry.slug
        };
        $('#rawModalTitle').textContent = '{ } ' + title + (!state.showEmpty ? ' (Cleaned)' : '');
        $('#rawModalPath').textContent = entry.path;
        $('#rawModalContent').textContent = JSON.stringify(exportObj, null, 2);
        $('#downloadRawModalBtn').textContent = state.showEmpty ? 'Download .json' : 'Download Cleaned .json';
        $('#rawModal').classList.add('open');
      });
    });

    // Mobile nav close on click
    $$('#nav-list a').forEach(function (a) {
      a.addEventListener('click', function () { setNav(false); });
    });
  }

  /* ---------- File Loading, URL Fetching & Drag-and-Drop ---------- */
  function parseAndLoad(text, name) {
    var parsed = JSON.parse(text);
    renderDocument(parsed, name, new Blob([text]).size);
    if (text.length < 2500000) {
      store.set('last_json_name', name);
      store.set('last_json_text', text);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleFileObject(file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function (e) {
      try {
        parseAndLoad(e.target.result, file.name);
      } catch (err) {
        alert('Invalid JSON file: ' + err.message);
      }
    };
    reader.readAsText(file);
  }

  function loadFromUrl(url) {
    var clean = url.trim();
    if (!clean) return;
    var errBox = $('#modalError');
    errBox.classList.remove('show');
    fetch(clean)
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status + ' ' + res.statusText);
        return res.text();
      })
      .then(function (txt) {
        var name = clean.split('/').pop().split('?')[0] || 'linked.json';
        parseAndLoad(txt, name);
        $('#inputModal').classList.remove('open');
      })
      .catch(function (err) {
        errBox.textContent = 'Could not fetch "' + clean + '" (' + err.message + '). If opening locally via file://, browsers block fetch() due to CORS—please use "Import" or paste the JSON below.';
        errBox.classList.add('show');
      });
  }

  $('#fileInput').addEventListener('change', function (e) {
    if (e.target.files && e.target.files[0]) handleFileObject(e.target.files[0]);
    e.target.value = '';
  });
  $('#importBtn').addEventListener('click', function () { $('#fileInput').click(); });
  $('#heroImportBtn').addEventListener('click', function () { $('#fileInput').click(); });
  $('#footerImportBtn').addEventListener('click', function () { $('#fileInput').click(); });

  // Modal controls
  function openInputModal() {
    $('#modalError').classList.remove('show');
    $('#inputModal').classList.add('open');
    setTimeout(function () { $('#jsonUrlInput').focus(); }, 50);
  }
  $('#linkPasteBtn').addEventListener('click', openInputModal);
  $('#heroLinkBtn').addEventListener('click', openInputModal);
  $('#footerLinkPasteBtn').addEventListener('click', openInputModal);
  $('#closeInputModal').addEventListener('click', function () { $('#inputModal').classList.remove('open'); });
  $('#inputModal').addEventListener('click', function (e) { if (e.target === this) this.classList.remove('open'); });

  $('#fetchUrlBtn').addEventListener('click', function () { loadFromUrl($('#jsonUrlInput').value); });
  $('#jsonUrlInput').addEventListener('keydown', function (e) { if (e.key === 'Enter') loadFromUrl(this.value); });

  $('#parsePasteBtn').addEventListener('click', function () {
    var raw = $('#rawJsonTextarea').value.trim();
    var errBox = $('#modalError');
    if (!raw) { errBox.textContent = 'Please paste valid JSON first.'; errBox.classList.add('show'); return; }
    try {
      parseAndLoad(raw, 'pasted-data.json');
      $('#inputModal').classList.remove('open');
    } catch (err) {
      errBox.textContent = 'JSON Syntax Error: ' + err.message;
      errBox.classList.add('show');
    }
  });
  $('#clearPasteBtn').addEventListener('click', function () { $('#rawJsonTextarea').value = ''; $('#modalError').classList.remove('show'); });

  // Raw Modal controls
  $('#closeRawModal').addEventListener('click', function () { $('#rawModal').classList.remove('open'); });
  $('#rawModal').addEventListener('click', function (e) { if (e.target === this) this.classList.remove('open'); });
  $('#copyRawModalBtn').addEventListener('click', function () {
    var btn = this;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText($('#rawModalContent').textContent).then(function () {
        btn.textContent = 'Copied!';
        setTimeout(function () { btn.textContent = 'Copy JSON'; }, 1400);
      });
    }
  });
  $('#copyJsonPathBtn').addEventListener('click', function () {
    var btn = this;
    var pathStr = $('#rawModalPath').textContent || '$';
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(pathStr).then(function () {
        btn.textContent = 'Copied!';
        setTimeout(function () { btn.textContent = 'Copy Path'; }, 1400);
      });
    }
  });
  $('#downloadRawModalBtn').addEventListener('click', function () {
    if (!state.activeRawEntry) return;
    var fname = buildDownloadName(state.fileName, state.activeRawEntry.slug);
    triggerJsonDownload(state.activeRawEntry.payload, fname);
  });

  // Global Drag & Drop
  var dragDepth = 0;
  var dropOverlay = $('#dropOverlay');
  window.addEventListener('dragenter', function (e) {
    e.preventDefault();
    dragDepth++;
    dropOverlay.classList.add('active');
  });
  window.addEventListener('dragover', function (e) { e.preventDefault(); });
  window.addEventListener('dragleave', function (e) {
    e.preventDefault();
    dragDepth--;
    if (dragDepth <= 0) { dragDepth = 0; dropOverlay.classList.remove('active'); }
  });
  window.addEventListener('drop', function (e) {
    e.preventDefault();
    dragDepth = 0;
    dropOverlay.classList.remove('active');
    if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileObject(e.dataTransfer.files[0]);
    }
  });

  /* ---------- Search Across Sections, Cards & <mark> Highlighting ---------- */
  var searchBar = $('#searchBar'), searchToggle = $('#searchToggle');
  var search = $('#guide-search'), searchClear = $('#searchClear'), searchCount = $('#searchCount');

  function clearHighlights(container) {
    if (!container) return;
    var marks = $$('mark.search-hit', container);
    marks.forEach(function (mark) {
      var parent = mark.parentNode;
      if (!parent) return;
      parent.replaceChild(document.createTextNode(mark.textContent), mark);
      parent.normalize();
    });
  }

  function applyHighlights(container, query) {
    clearHighlights(container);
    if (!container || !query) return 0;

    var qLower = query.toLowerCase();
    var qLen = query.length;
    var matchCount = 0;
    var walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT, {
      acceptNode: function (node) {
        if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        var el = node.parentElement;
        if (!el) return NodeFilter.FILTER_REJECT;
        if (el.closest('button, script, style, .hero, .reader-toolbar')) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });

    var textNodes = [];
    var current;
    while ((current = walker.nextNode())) {
      if (current.nodeValue.toLowerCase().indexOf(qLower) > -1) {
        textNodes.push(current);
      }
    }

    textNodes.forEach(function (node) {
      var text = node.nodeValue;
      var lower = text.toLowerCase();
      var frag = document.createDocumentFragment();
      var startIdx = 0;
      var hitIdx;

      while ((hitIdx = lower.indexOf(qLower, startIdx)) > -1) {
        if (hitIdx > startIdx) {
          frag.appendChild(document.createTextNode(text.slice(startIdx, hitIdx)));
        }
        var mark = document.createElement('mark');
        mark.className = 'search-hit';
        mark.textContent = text.slice(hitIdx, hitIdx + qLen);
        frag.appendChild(mark);
        matchCount++;
        startIdx = hitIdx + qLen;
      }

      if (startIdx < text.length) {
        frag.appendChild(document.createTextNode(text.slice(startIdx)));
      }
      if (node.parentNode) {
        node.parentNode.replaceChild(frag, node);
      }
    });

    return matchCount;
  }

  function setSearchBar(open, focusInput) {
    searchBar.hidden = !open;
    searchToggle.setAttribute('aria-expanded', String(open));
    if (open) { setNav(false); if (focusInput) search.focus(); }
  }
  searchToggle.addEventListener('click', function () {
    var open = searchBar.hidden;
    setSearchBar(open, true);
    if (!open && search.value) { search.value = ''; filterAll(); }
  });

  function filterAll() {
    var rawQ = search.value.trim();
    var q = rawQ.toLowerCase();
    var docContainer = $('#docContainer');
    searchClear.hidden = !search.value.length;

    clearHighlights(docContainer);

    var sections = $$('#docContainer section[id]');
    var navLinks = $$('#nav-list a');
    var shown = 0, cardMatches = 0;

    sections.forEach(function (sec, i) {
      var cards = $$('.item-card', sec);
      if (cards.length > 0) {
        var anyCard = false;
        cards.forEach(function (c) {
          var hit = !q || c.textContent.toLowerCase().indexOf(q) > -1;
          c.toggleAttribute('hidden', !hit);
          if (hit) { anyCard = true; cardMatches++; }
        });
        sec.style.display = anyCard ? '' : 'none';
        if (navLinks[i]) navLinks[i].parentElement.style.display = anyCard ? '' : 'none';
        if (anyCard) shown++;
      } else {
        var match = !q || sec.textContent.toLowerCase().indexOf(q) > -1;
        sec.style.display = match ? '' : 'none';
        if (navLinks[i]) navLinks[i].parentElement.style.display = match ? '' : 'none';
        if (match) shown++;
      }
    });

    var hits = q ? applyHighlights(docContainer, rawQ) : 0;

    $('#no-results').style.display = (sections.length && !shown) ? 'block' : 'none';
    if (!q) {
      searchCount.textContent = '';
    } else {
      var summary = shown + ' section(s)';
      if (cardMatches) summary += ' · ' + cardMatches + ' item(s)';
      if (hits) summary += ' · ' + hits + ' match(es)';
      searchCount.textContent = summary;
    }
  }
  search.addEventListener('input', filterAll);
  searchClear.addEventListener('click', function () { search.value = ''; filterAll(); search.focus(); });

  /* ---------- Mobile Nav & Scroll Spy ---------- */
  var menuBtn = $('#menuBtn');
  function setNav(open) {
    document.body.classList.toggle('nav-open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
  }
  menuBtn.addEventListener('click', function () {
    var next = !document.body.classList.contains('nav-open');
    if (next) setSearchBar(false, false);
    setNav(next);
  });
  $('#scrim').addEventListener('click', function () { setNav(false); });

  var activeSpy = null;
  function setupScrollSpy() {
    if (activeSpy) activeSpy.disconnect();
    if (!('IntersectionObserver' in window)) return;
    var sections = $$('#docContainer section[id]');
    var navLinks = $$('#nav-list a');
    var navList = $('#nav-list');
    activeSpy = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          navLinks.forEach(function (a) {
            var active = a.getAttribute('href') === '#' + en.target.id;
            a.classList.toggle('active', active);
            if (active && innerWidth > 900 && navList.scrollWidth > navList.clientWidth) {
              var targetLeft = a.offsetLeft - (navList.clientWidth / 2) + (a.offsetWidth / 2);
              navList.scrollTo({ left: Math.max(0, targetLeft), behavior: 'smooth' });
            }
          });
        }
      });
    }, { rootMargin: '-18% 0px -70% 0px' });
    sections.forEach(function (s) { activeSpy.observe(s); });
  }

  /* ---------- Keyboard Shortcuts (/ and Esc) ---------- */
  document.addEventListener('keydown', function (e) {
    var tag = (e.target && e.target.tagName) || '';
    if (e.key === '/' && tag !== 'INPUT' && tag !== 'TEXTAREA' && !e.target.isContentEditable) {
      e.preventDefault();
      setSearchBar(true, true);
    } else if (e.key === 'Escape') {
      $('#inputModal').classList.remove('open');
      $('#rawModal').classList.remove('open');
      if (!searchBar.hidden) {
        if (search.value) { search.value = ''; filterAll(); }
        else { setSearchBar(false, false); search.blur(); }
      } else {
        setNav(false);
      }
    }
  });

  /* ---------- Progress Bar & Back to Top ---------- */
  var bar = $('#progress'), top = $('#toTop'), navbar = $('#navbar');
  function onScroll() {
    var h = root.scrollHeight - innerHeight;
    bar.style.width = (h > 0 ? (scrollY / h) * 100 : 0) + '%';
    top.classList.toggle('show', scrollY > 500);
    if (navbar) navbar.classList.toggle('scrolled', scrollY > 12);
  }
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  top.addEventListener('click', function () { scrollTo({ top: 0 }); });

  /* ---------- Built-in Sample JSON & URL Parameter Auto-Load ---------- */
  var SAMPLE_JSON = {
    schema_version: "2.1.0",
    last_synced: "2026-11-28",
    profile: {
      username: "asad-ali-sajjad",
      display_name: "Asad Ali Sajjad",
      bio: "Midnight commits, Python scripts & C++ architecture. Powered by cinema, dark mode & prompt engineering.",
      links: {
        github_url: "https://github.com/asad-ali-sajjad",
        portfolio_url: "https://asad-ali-sajjad.me",
        email: "imasad789@gmail.com"
      },
      stats: {
        total_github_repositories: 21,
        extracted_repositories_count: 17,
        profile_stars: 3,
        contributions_last_year: 100
      },
      roles: ["Full-Stack Web Developer", "AI & Machine Learning Builder", "C++ & Database Engineer"]
    },
    repositories: [
      {
        name: "json-reader",
        status: "active",
        is_pinned: true,
        category: "Developer Tools / Data Visualization",
        overview: {
          tagline: "Read any JSON file cleanly — zero-dependency, 100% client-side interactive document viewer.",
          problem_solved: "Adapts arbitrary JSON schemas into KPI stat cards, responsive tables, and filterable cards without server uploads."
        },
        tech_stack: {
          primary_language: "JavaScript",
          languages: ["HTML5", "CSS3", "Vanilla JavaScript"],
          langColor: "#3b5bdb"
        },
        key_features: [
          "Automatic KPI stat cards, uniform tables, and filterable object cards",
          "Offline FileReader drag-and-drop plus ?file= URL parameter loading",
          "Live full-text search (/) and WCAG-friendly Light/Dark mode"
        ]
      },
      {
        name: "reviseloop",
        status: "active",
        is_pinned: false,
        category: "EdTech / Web Application",
        overview: {
          tagline: "Study Smarter. Revise Faster. Interactive offline-friendly MCQ workspace.",
          problem_solved: "Eliminates backend and CORS friction in CS exam revision."
        },
        tech_stack: {
          primary_language: "JavaScript",
          languages: ["JavaScript", "HTML5", "CSS3"],
          langColor: "#e34c26"
        },
        key_features: [
          "Dynamic URL-driven multi-subject loading without CORS errors",
          "Isolated per-subject localStorage persistence",
          "Five study and exam modes including timed Mock Exams"
        ]
      },
      {
        name: "mediai-care",
        status: "active",
        is_pinned: true,
        category: "HealthTech / SaaS",
        overview: {
          tagline: "Enterprise Multi-Clinic & Telemedicine Platform with Human-in-the-Loop AI Screening.",
          problem_solved: "Digitizes medical center workflows with database-level double-booking prevention."
        },
        tech_stack: {
          primary_language: "TypeScript",
          languages: ["TypeScript", "SQL (PostgreSQL)", "Python"],
          langColor: "#3178c6"
        },
        key_features: [
          "Multi-tenant SaaS architecture with PostgreSQL Row-Level Security",
          "Hardened authentication with Edge middleware RBAC across 5 clinical roles"
        ]
      }
    ],
    sync_history: [
      { date: "2026-11-28", mode: "deep", auth: "GITHUB_TOKEN", tracked_repos: 17, total_stars: 3 },
      { date: "2026-11-27", mode: "standard", auth: "offline", tracked_repos: 17, total_stars: 3 }
    ]
  };

  $('#loadSampleBtn').addEventListener('click', function () {
    renderDocument(SAMPLE_JSON, 'sample.json', JSON.stringify(SAMPLE_JSON).length);
  });

  // Check for ?file=... or ?url=... in URL
  var params = new URLSearchParams(window.location.search);
  var linkedFile = params.get('file') || params.get('url');
  if (linkedFile) {
    $('#jsonUrlInput').value = linkedFile;
    loadFromUrl(linkedFile);
  } else {
    var lastName = store.get('last_json_name');
    var lastText = store.get('last_json_text');
    if (lastName && lastText) {
      $('#restoreSlot').innerHTML = '<div class="restore-banner"><span>Previous file cached: <strong class="mono">' + esc(lastName) + '</strong></span><button type="button" id="restoreLastBtn">Restore now</button></div>';
      $('#restoreLastBtn').addEventListener('click', function () {
        try { parseAndLoad(lastText, lastName); } catch (e) { }
      });
    }
  }
})();