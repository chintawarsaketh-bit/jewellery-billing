/* ============================================================
   Modal, toast, confirm, and the small form builders the
   views share.
   ============================================================ */
var UI = (function () {
  'use strict';

  var back  = document.getElementById('modalBack');
  var box   = document.getElementById('modal');
  var title = document.getElementById('modalTitle');
  var body  = document.getElementById('modalBody');
  var foot  = document.getElementById('modalFoot');
  var closeBtn = document.getElementById('modalClose');
  var stack = [];

  /* ---------------- modal ---------------- */

  /**
   * open({title, html, size, buttons:[{label,cls,act,close}], onOpen})
   * `act` receives the modal body element; return false to keep it open.
   */
  function open(opts) {
    stack.push(opts);
    title.textContent = opts.title || '';
    body.innerHTML = opts.html || '';
    box.className = 'modal' + (opts.size ? ' ' + opts.size : '');
    foot.innerHTML = '';
    (opts.buttons || []).forEach(function (b, i) {
      var el = document.createElement('button');
      el.className = 'btn ' + (b.cls || '');
      el.textContent = b.label;
      el.onclick = function () {
        var r = b.act ? b.act(body, el) : true;
        if (r && typeof r.then === 'function') {
          el.disabled = true;
          r.then(function (ok) { el.disabled = false; if (ok !== false && b.close !== false) close(); },
                 function (e) { el.disabled = false; toast(e && e.message || 'Failed', 'bad'); });
        } else if (r !== false && b.close !== false) {
          close();
        }
      };
      foot.appendChild(el);
    });
    back.classList.remove('hidden');
    if (opts.onOpen) opts.onOpen(body);
    var first = body.querySelector('[data-focus]') || body.querySelector('input,select,textarea');
    if (first && window.innerWidth > 700) setTimeout(function () { first.focus(); if (first.select) first.select(); }, 40);
    return body;
  }

  function close() {
    stack.pop();
    back.classList.add('hidden');
    body.innerHTML = '';
    foot.innerHTML = '';
  }
  function isOpen() { return !back.classList.contains('hidden'); }

  closeBtn.onclick = close;
  back.addEventListener('mousedown', function (e) { if (e.target === back) close(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && isOpen()) close(); });

  function confirm(msg, opts) {
    opts = opts || {};
    return new Promise(function (resolve) {
      open({
        title: opts.title || 'Please confirm',
        size: 'narrow',
        html: '<p style="margin:0;font-size:14.5px;line-height:1.5">' + msg + '</p>',
        buttons: [
          { label: opts.cancel || 'Cancel', act: function () { resolve(false); return true; } },
          { label: opts.ok || 'Confirm', cls: opts.danger ? 'danger' : 'primary', act: function () { resolve(true); return true; } }
        ]
      });
    });
  }

  function prompt(label, value, opts) {
    opts = opts || {};
    return new Promise(function (resolve) {
      open({
        title: opts.title || label, size: 'narrow',
        html: '<label class="f">' + U.esc(label) + '</label>' +
              '<input id="pmpVal" data-focus value="' + U.esc(value == null ? '' : value) + '"' +
              (opts.type ? ' type="' + opts.type + '"' : '') + '>' +
              (opts.hint ? '<div class="hint">' + U.esc(opts.hint) + '</div>' : ''),
        buttons: [
          { label: 'Cancel', act: function () { resolve(null); return true; } },
          { label: 'OK', cls: 'primary', act: function (b) { resolve(b.querySelector('#pmpVal').value); return true; } }
        ],
        onOpen: function (b) {
          b.querySelector('#pmpVal').addEventListener('keydown', function (e) {
            if (e.key === 'Enter') { resolve(this.value); close(); }
          });
        }
      });
    });
  }

  /* ---------------- toast ---------------- */

  var tw = document.getElementById('toastWrap');
  function toast(msg, kind, ms) {
    var el = document.createElement('div');
    el.className = 'toast ' + (kind || '');
    el.textContent = msg;
    tw.appendChild(el);
    setTimeout(function () {
      el.style.transition = 'opacity .25s'; el.style.opacity = '0';
      setTimeout(function () { el.remove(); }, 260);
    }, ms || 2200);
  }

  /* ---------------- form builders ---------------- */

  function field(label, inner, hint) {
    return '<div class="field"><label class="f">' + U.esc(label) + '</label>' + inner +
           (hint ? '<div class="hint">' + U.esc(hint) + '</div>' : '') + '</div>';
  }
  function input(name, value, opts) {
    opts = opts || {};
    var a = ['id="' + name + '"', 'name="' + name + '"'];
    if (opts.type) a.push('type="' + opts.type + '"');
    if (opts.step) a.push('step="' + opts.step + '"');
    if (opts.min != null) a.push('min="' + opts.min + '"');
    if (opts.placeholder) a.push('placeholder="' + U.esc(opts.placeholder) + '"');
    if (opts.focus) a.push('data-focus');
    if (opts.readonly) a.push('readonly');
    if (opts.cls) a.push('class="' + opts.cls + '"');
    if (opts.attr) a.push(opts.attr);
    return '<input ' + a.join(' ') + ' value="' + U.esc(value == null ? '' : value) + '">';
  }
  function numInput(name, value, opts) {
    opts = opts || {};
    opts.type = 'number';
    opts.step = opts.step || 'any';
    opts.attr = (opts.attr || '') + ' inputmode="decimal"';
    return input(name, value, opts);
  }
  function select(name, value, options, opts) {
    opts = opts || {};
    var h = '<select id="' + name + '" name="' + name + '"' + (opts.attr ? ' ' + opts.attr : '') + '>';
    options.forEach(function (o) {
      var v = o.value != null ? o.value : o[0];
      var l = o.label != null ? o.label : o[1];
      h += '<option value="' + U.esc(v) + '"' + (String(v) === String(value) ? ' selected' : '') + '>' + U.esc(l) + '</option>';
    });
    return h + '</select>';
  }
  function textarea(name, value, opts) {
    opts = opts || {};
    return '<textarea id="' + name + '" name="' + name + '"' +
           (opts.rows ? ' rows="' + opts.rows + '"' : '') +
           (opts.placeholder ? ' placeholder="' + U.esc(opts.placeholder) + '"' : '') + '>' +
           U.esc(value == null ? '' : value) + '</textarea>';
  }
  function check(name, checked, label) {
    return '<label class="switch"><input type="checkbox" id="' + name + '" name="' + name + '"' +
           (checked ? ' checked' : '') + '> <span>' + U.esc(label) + '</span></label>';
  }
  function catOptions(metal, includeAll) {
    var out = includeAll ? [{ value: '', label: 'All categories' }] : [];
    Store.activeCats(metal).forEach(function (c) {
      out.push({ value: c.id, label: c.name + (c.purity && c.purity !== '—' ? ' (' + c.purity + ')' : '') });
    });
    return out;
  }

  /** read every named control inside a container into a plain object */
  function readForm(root) {
    var o = {};
    U.$$('input,select,textarea', root).forEach(function (el) {
      if (!el.name) return;
      if (el.type === 'checkbox') o[el.name] = el.checked;
      else if (el.type === 'number') o[el.name] = el.value === '' ? '' : U.num(el.value);
      else o[el.name] = el.value;
    });
    return o;
  }

  /**
   * Image picker. Wire it with UI.bindImagePicker(container, {multiple, max, onChange}).
   * Stores results as data-URL strings on `state.images` / `state.image`.
   */
  function imagePickerHtml(id, label) {
    return '<input type="file" accept="image/*" id="' + id + '_file" class="hidden"' +
           (label && label.multiple ? ' multiple' : '') + '>' +
           '<div class="imgpick" id="' + id + '_drop">📷 ' +
           U.esc((label && label.text) || 'Tap to add photo') + '</div>' +
           '<div class="imgrow" id="' + id + '_row"></div>';
  }

  function bindImagePicker(root, id, opts) {
    opts = opts || {};
    var file = U.$('#' + id + '_file', root);
    var drop = U.$('#' + id + '_drop', root);
    var row  = U.$('#' + id + '_row', root);
    var list = opts.initial ? (Array.isArray(opts.initial) ? opts.initial.slice() : [opts.initial]) : [];
    list = list.filter(Boolean);

    function render() {
      row.innerHTML = list.map(function (src, i) {
        return '<div class="ib"><img class="thumb lg" src="' + src + '" alt="">' +
               '<button type="button" data-rm="' + i + '" title="Remove">✕</button></div>';
      }).join('');
      if (opts.onChange) opts.onChange(list);
    }
    row.addEventListener('click', function (e) {
      var b = e.target.closest('[data-rm]');
      if (!b) return;
      list.splice(+b.dataset.rm, 1);
      render();
    });
    drop.onclick = function () { file.click(); };
    file.onchange = function () {
      var files = Array.prototype.slice.call(file.files || []);
      if (!files.length) return;
      var max = opts.max || 1;
      Promise.all(files.slice(0, max).map(function (f) {
        return U.readImage(f, opts.size || 640, opts.quality || 0.72).catch(function () { return null; });
      })).then(function (res) {
        res.filter(Boolean).forEach(function (d) {
          if (list.length >= max) list.shift();
          list.push(d);
        });
        file.value = '';
        render();
      });
    };
    render();
    return { get: function () { return list; }, set: function (v) { list = (v || []).filter(Boolean); render(); } };
  }

  return {
    open: open, close: close, isOpen: isOpen, confirm: confirm, prompt: prompt, toast: toast,
    field: field, input: input, numInput: numInput, select: select, textarea: textarea,
    check: check, catOptions: catOptions, readForm: readForm,
    imagePickerHtml: imagePickerHtml, bindImagePicker: bindImagePicker
  };
})();
